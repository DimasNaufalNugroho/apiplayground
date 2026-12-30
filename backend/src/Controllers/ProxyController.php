<?php

declare(strict_types=1);

namespace App\Controllers;

use App\Config\Config;
use App\Core\Http\HttpException;
use App\Core\Http\ValidationException;
use App\Core\Request;
use App\Core\Response;
use App\Support\Logger;
use App\Support\SsrfGuard;
use App\Support\StatusCodes;
use App\Support\Validator;

/**
 * CORS proxy: POST /api/proxy
 *
 * Request body:
 *   { "method": "GET", "url": "https://api.github.com/users/octocat",
 *     "headers": {"X-Example": "value"}, "body": "raw string or null", "timeout": 30 }
 *
 * Response (HTTP 200 whenever the upstream answered, whatever its status code):
 *   { "data": { "status": 200, "statusText": "OK", "httpVersion": "2",
 *               "headers": [{"name": "Content-Type", "value": "application/json"}],
 *               "body": "...", "bodyEncoding": "utf8", "truncated": false, "time": 123, "size": 456 } }
 *
 * Security contract (never an open proxy):
 *  - The host must be on the PROXY_ALLOWED_HOSTS allowlist and must resolve exclusively
 *    to public IPs (SsrfGuard); only ports 80/443 are reachable.
 *  - Redirects are never followed; the 3xx answer is returned as-is.
 *  - TLS verification stays enabled; hop-by-hop headers are stripped; the User-Agent is fixed.
 *  - Response bodies are capped (default 5 MB, truncated + flagged).
 *  - Only method, host, status and timing are logged - never headers, query strings or bodies.
 *
 * Transport: ext-curl when available (pins the validated IP via CURLOPT_RESOLVE), otherwise a
 * PHP stream context. Upstream connection failures become 502, timeouts 504.
 */
final class ProxyController
{
    private const HEADER_NAME_PATTERN = '/^[A-Za-z0-9!#$%&\'*+.^_`|~-]+$/';
    private const MAX_URL_LENGTH = 2048;

    /** Content types that are returned as UTF-8 text; everything else is returned base64-encoded. */
    private const TEXTUAL_TYPES = ['json', 'xml', 'text', 'javascript', 'ecmascript', 'form', 'csv', 'html', 'yaml'];

    /**
     * Request headers that are never forwarded: hop-by-hop headers plus the ones
     * the transport has to own itself (length, compression, identity).
     */
    private const BLOCKED_REQUEST_HEADERS = [
        'host', 'connection', 'keep-alive', 'proxy-authenticate', 'proxy-authorization', 'te', 'trailer',
        'transfer-encoding', 'upgrade', 'content-length', 'expect', 'accept-encoding', 'user-agent',
    ];

    public function handle(Request $request): Response
    {
        $input = $this->parseInput($request);

        // Throws 403 for non-allowlisted hosts, non-standard ports and private/reserved addresses.
        $target = SsrfGuard::guard($input['url'], (array) Config::get('proxy.allowed_hosts', []));

        $transport = function_exists('curl_init') ? 'curl' : 'stream';
        $startedAt = hrtime(true);
        $result = $transport === 'curl' ? $this->sendWithCurl($input, $target) : $this->sendWithStreams($input, $target);
        $elapsedMs = (int) round((hrtime(true) - $startedAt) / 1e6);

        Logger::info('proxy request', [
            'transport' => $transport,
            'method' => $input['method'],
            'host' => $target['host'],
            'status' => $result['status'],
            'time_ms' => $elapsedMs,
            'truncated' => $result['truncated'],
        ]);

        $textual = self::isTextual($result['contentType'], $result['body']);

        return Response::json([
            'status' => $result['status'],
            'statusText' => $result['statusText'] !== '' ? $result['statusText'] : StatusCodes::message($result['status']),
            'httpVersion' => $result['httpVersion'],
            'headers' => $result['headers'],
            'body' => $textual ? $result['body'] : base64_encode($result['body']),
            'bodyEncoding' => $textual ? 'utf8' : 'base64',
            'truncated' => $result['truncated'],
            'time' => $elapsedMs,
            'size' => strlen($result['body']),
        ]);
    }

    /**
     * Validates the proxy request body (422 on invalid fields, 400 when it is not JSON).
     *
     * @return array{method: string, url: string, headers: array<string, string>, body: ?string, timeout: int}
     */
    private function parseInput(Request $request): array
    {
        $payload = $request->json();

        if ($payload === null) {
            throw HttpException::badRequest(
                'Request body must be a JSON object such as {"method":"GET","url":"https://example.com","headers":{},"body":null,"timeout":30}.',
                ['expected' => ['method', 'url', 'headers', 'body', 'timeout']]
            );
        }

        if (isset($payload['method']) && is_string($payload['method'])) {
            $payload['method'] = strtoupper($payload['method']);
        }

        $allowedMethods = (array) Config::get('proxy.allowed_methods', ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS']);
        $maxTimeout = max(1, (int) Config::get('proxy.max_timeout', 60));

        $data = Validator::make($payload, [
            'method' => 'required|in:' . implode(',', $allowedMethods),
            'url' => 'required|string|url|max:' . self::MAX_URL_LENGTH,
            'headers' => 'sometimes|array',
            'body' => 'nullable|string',
            'timeout' => 'sometimes|integer|between:1,' . $maxTimeout,
        ])->validate();

        $url = trim($data['url']);

        $maxBytes = (int) Config::get('proxy.max_body_bytes', 5242880);
        $body = $data['body'] ?? null;

        if ($body !== null && strlen($body) > $maxBytes) {
            throw new ValidationException(['body' => ['The body field must not exceed ' . $maxBytes . ' bytes.']]);
        }

        return [
            'method' => $data['method'],
            'url' => $url,
            'headers' => $this->parseHeaders((array) ($data['headers'] ?? [])),
            'body' => $body,
            'timeout' => isset($data['timeout']) ? (int) $data['timeout'] : (int) Config::get('proxy.default_timeout', 30),
        ];
    }

    /**
     * Headers must be an object of valid header name => string value; line breaks are
     * rejected (they would allow header injection).
     *
     * @return array<string, string>
     */
    private function parseHeaders(array $headers): array
    {
        $result = [];

        foreach ($headers as $name => $value) {
            if (!is_string($name) || preg_match(self::HEADER_NAME_PATTERN, $name) !== 1) {
                throw new ValidationException(['headers' => ['Header names must be strings made of valid HTTP token characters.']]);
            }

            if (!is_string($value) || preg_match('/[\r\n\0]/', $value) === 1) {
                throw new ValidationException(['headers' => ['The value of header "' . $name . '" must be a string without line breaks.']]);
            }

            $result[$name] = $value;
        }

        return $result;
    }

    /**
     * Builds the upstream request headers.
     *
     * @param array<string, string> $clientHeaders
     * @return list<string> "Name: value" lines
     */
    private function headerLines(array $clientHeaders, ?string $body, bool $forCurl): array
    {
        $lines = [];
        $seen = [];
        $hasBody = $body !== null && $body !== '';

        foreach ($clientHeaders as $name => $value) {
            $lower = strtolower($name);

            if (in_array($lower, self::BLOCKED_REQUEST_HEADERS, true) || str_starts_with($lower, 'proxy-')) {
                continue;
            }

            // Content-Type is only meaningful together with a body.
            if ($lower === 'content-type' && !$hasBody) {
                continue;
            }

            $seen[$lower] = true;
            $lines[] = $name . ': ' . $value;
        }

        $lines[] = 'User-Agent: ' . (string) Config::get('proxy.user_agent', 'API-Playground-Proxy/1.0');

        if (!isset($seen['accept'])) {
            $lines[] = 'Accept: */*';
        }

        if ($hasBody && !isset($seen['content-type'])) {
            $lines[] = 'Content-Type: ' . ($this->looksLikeJson((string) $body) ? 'application/json' : 'text/plain; charset=utf-8');
        }

        if ($forCurl) {
            // An empty Expect header stops cURL from waiting for "100 Continue" on larger bodies.
            $lines[] = 'Expect:';
        }

        return $lines;
    }

    /**
     * Preferred transport. The connection is pinned to the IP that SsrfGuard verified
     * (CURLOPT_RESOLVE), which closes the DNS-rebinding window.
     *
     * @param array{method: string, url: string, headers: array<string, string>, body: ?string, timeout: int} $input
     * @param array{url: string, scheme: string, host: string, port: int, ip: string} $target
     * @return array{status: int, statusText: string, httpVersion: string, headers: list<array{name: string, value: string}>, contentType: ?string, body: string, truncated: bool}
     */
    private function sendWithCurl(array $input, array $target): array
    {
        $maxBytes = (int) Config::get('proxy.max_body_bytes', 5242880);
        $connectTimeout = min((int) Config::get('proxy.connect_timeout', 10), $input['timeout']);

        $body = '';
        $truncated = false;
        $rawHeaders = [];

        $handle = curl_init($target['url']);

        if ($handle === false) {
            throw new \RuntimeException('Unable to initialize cURL.');
        }

        $options = [
            CURLOPT_CUSTOMREQUEST => $input['method'],
            CURLOPT_FOLLOWLOCATION => false,     // 3xx responses are returned as-is
            CURLOPT_MAXREDIRS => 0,
            CURLOPT_HEADER => false,
            CURLOPT_RETURNTRANSFER => false,
            CURLOPT_CONNECTTIMEOUT => $connectTimeout,
            CURLOPT_TIMEOUT => $input['timeout'],
            CURLOPT_SSL_VERIFYPEER => true,      // TLS verification is never disabled
            CURLOPT_SSL_VERIFYHOST => 2,
            CURLOPT_ENCODING => '',              // negotiate compression; cURL decodes transparently
            CURLOPT_HTTPHEADER => $this->headerLines($input['headers'], $input['body'], true),
            CURLOPT_RESOLVE => [$target['host'] . ':' . $target['port'] . ':' . $target['ip']],
            CURLOPT_WRITEFUNCTION => static function ($handle, string $chunk) use (&$body, &$truncated, $maxBytes): int {
                self::appendChunk($body, $truncated, $chunk, $maxBytes);

                // Returning 0 aborts the transfer; the truncated flag tells us that is expected.
                return $truncated ? 0 : strlen($chunk);
            },
            CURLOPT_HEADERFUNCTION => static function ($handle, string $line) use (&$rawHeaders): int {
                $rawHeaders[] = $line;

                return strlen($line);
            },
        ];

        if (defined('CURLOPT_PROTOCOLS_STR')) {
            $options[CURLOPT_PROTOCOLS_STR] = 'http,https'; // PHP 8.3+
        } else {
            $options[CURLOPT_PROTOCOLS] = CURLPROTO_HTTP | CURLPROTO_HTTPS;
        }

        if (defined('CURL_HTTP_VERSION_2TLS')) {
            $options[CURLOPT_HTTP_VERSION] = CURL_HTTP_VERSION_2TLS; // HTTP/2 when offered, HTTP/1.1 otherwise
        }

        if ($input['body'] !== null) {
            $options[CURLOPT_POSTFIELDS] = $input['body'];
        }

        curl_setopt_array($handle, $options);

        $ok = curl_exec($handle);
        $errno = curl_errno($handle);
        $error = curl_error($handle);
        curl_close($handle);

        if ($ok === false && !($errno === CURLE_WRITE_ERROR && $truncated)) {
            $this->raiseUpstreamError($errno === CURLE_OPERATION_TIMEDOUT, $error, $input['timeout']);
        }

        $result = self::parseHeaderLines($rawHeaders);
        $result['body'] = $body;
        $result['truncated'] = $truncated;

        return $result;
    }

    /**
     * Fallback transport for installations without ext-curl (stream context + fopen).
     * TLS verification stays on; PHP's HTTP wrapper does not follow redirects here
     * (follow_location = 0). It cannot pin the resolved IP like cURL does.
     *
     * @param array{method: string, url: string, headers: array<string, string>, body: ?string, timeout: int} $input
     * @param array{url: string, scheme: string, host: string, port: int, ip: string} $target
     * @return array{status: int, statusText: string, httpVersion: string, headers: list<array{name: string, value: string}>, contentType: ?string, body: string, truncated: bool}
     */
    private function sendWithStreams(array $input, array $target): array
    {
        $maxBytes = (int) Config::get('proxy.max_body_bytes', 5242880);
        $context = stream_context_create([
            'http' => [
                'method' => $input['method'],
                'header' => implode("\r\n", $this->headerLines($input['headers'], $input['body'], false)),
                'content' => $input['body'] ?? '',
                'ignore_errors' => true,
                'follow_location' => 0,
                'max_redirects' => 0,
                'timeout' => (float) $input['timeout'],
                'protocol_version' => 1.1,
            ],
            'ssl' => [
                'verify_peer' => true,
                'verify_peer_name' => true,
                'allow_self_signed' => false,
            ],
        ]);

        $warning = null;
        $http_response_header = [];
        $stream = false;
        $body = '';
        $truncated = false;

        // Capture PHP's warnings ourselves: they carry the failure reason and would otherwise hit the global handler.
        set_error_handler(static function (int $errno, string $errstr) use (&$warning): bool {
            $warning = $errstr;

            return true;
        }, E_WARNING | E_NOTICE);

        try {
            $stream = fopen($target['url'], 'r', false, $context);

            if ($stream !== false) {
                try {
                    while (!feof($stream)) {
                        $chunk = fread($stream, 65536);

                        if ($chunk === false || $chunk === '') {
                            break;
                        }

                        self::appendChunk($body, $truncated, $chunk, $maxBytes);

                        if ($truncated) {
                            break;
                        }
                    }
                } finally {
                    fclose($stream);
                }
            }
        } finally {
            restore_error_handler();
        }

        if ($stream === false || self::mentionsTimeout($warning)) {
            $this->raiseUpstreamError(self::mentionsTimeout($warning), self::cleanWarning($warning, $target['url']), $input['timeout']);
        }

        $result = self::parseHeaderLines(is_array($http_response_header) ? $http_response_header : []);
        $result['body'] = $body;
        $result['truncated'] = $truncated;

        return $result;
    }

    private function raiseUpstreamError(bool $timedOut, string $reason, int $timeout): void
    {
        if ($timedOut) {
            throw new HttpException(504, 'Upstream request timed out after ' . $timeout . ' seconds.');
        }

        $reason = trim($reason);

        throw new HttpException(502, 'Upstream request failed: ' . ($reason !== '' ? $reason : 'the connection could not be established'));
    }

    /**
     * Parses raw header lines (status line(s) followed by "Name: value" lines).
     * Interim 1xx responses and their headers are discarded; the last status line wins.
     *
     * @param list<string> $lines
     * @return array{status: int, statusText: string, httpVersion: string, headers: list<array{name: string, value: string}>, contentType: ?string}
     */
    private static function parseHeaderLines(array $lines): array
    {
        $status = 0;
        $statusText = '';
        $httpVersion = '';
        $headers = [];

        foreach ($lines as $line) {
            if (preg_match('~^HTTP/(\d(?:\.\d)?)\s+(\d{3})(?:\s+(.*?))?\s*$~', $line, $match) === 1) {
                $httpVersion = $match[1] === '2.0' ? '2' : $match[1];
                $status = (int) $match[2];
                $statusText = trim($match[3] ?? '');
                $headers = [];

                continue;
            }

            $separator = strpos($line, ':');

            if ($separator === false) {
                continue;
            }

            $name = trim(substr($line, 0, $separator));

            if ($name === '') {
                continue;
            }

            $headers[] = ['name' => $name, 'value' => trim(substr($line, $separator + 1))];
        }

        $contentType = null;

        foreach ($headers as $header) {
            if (strcasecmp($header['name'], 'Content-Type') === 0) {
                $contentType = $header['value'];

                break;
            }
        }

        return [
            'status' => $status,
            'statusText' => $statusText,
            'httpVersion' => $httpVersion,
            'headers' => $headers,
            'contentType' => $contentType,
        ];
    }

    /** Appends a chunk while enforcing the size limit; flags truncation instead of growing further. */
    private static function appendChunk(string &$body, bool &$truncated, string $chunk, int $maxBytes): void
    {
        if ($truncated) {
            return;
        }

        $remaining = $maxBytes - strlen($body);

        if (strlen($chunk) > $remaining) {
            $body .= substr($chunk, 0, max(0, $remaining));
            $truncated = true;

            return;
        }

        $body .= $chunk;
    }

    /** Decides whether the upstream body is returned as UTF-8 text or base64. */
    private static function isTextual(?string $contentType, string $body): bool
    {
        if ($contentType === null || trim($contentType) === '') {
            // Unknown type: treat an empty body or valid UTF-8 as text.
            return $body === '' || preg_match('//u', $body) === 1;
        }

        $type = strtolower(trim((string) (explode(';', $contentType)[0] ?? '')));

        foreach (self::TEXTUAL_TYPES as $needle) {
            if (str_contains($type, $needle)) {
                return true;
            }
        }

        return false;
    }

    private function looksLikeJson(string $body): bool
    {
        $trimmed = ltrim($body);

        return $trimmed !== '' && ($trimmed[0] === '{' || $trimmed[0] === '[');
    }

    private static function mentionsTimeout(?string $warning): bool
    {
        if ($warning === null) {
            return false;
        }

        return stripos($warning, 'timed out') !== false || stripos($warning, 'timeout') !== false;
    }

    /** Strips the URL from PHP's stream warnings ("fopen(<url>): ..."), since query strings may carry secrets. */
    private static function cleanWarning(?string $warning, string $url): string
    {
        if ($warning === null) {
            return '';
        }

        $cleaned = (string) preg_replace('/^(?:fopen|file_get_contents)\([^)]*\): /', '', $warning);

        return trim(str_replace($url, '[url]', $cleaned));
    }
}
