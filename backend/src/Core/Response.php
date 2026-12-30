<?php

declare(strict_types=1);

namespace App\Core;

use App\Support\StatusCodes;

/**
 * JSON response value object with static factory helpers.
 *
 * Every response uses one of two envelopes:
 *
 *   success: { "data": ..., "meta": { ... } }        (meta is optional, used by paginated lists)
 *   error:   { "error": { "message": "...", "details": { ... } } }   (details is optional)
 *
 * Controllers return a Response; public/index.php adds the CORS headers and
 * calls send() exactly once.
 */
final class Response
{
    private const JSON_FLAGS = JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE;

    /**
     * @param string $body    Already-encoded JSON ("" for bodyless responses such as 204).
     * @param int    $status  HTTP status code.
     * @param array<string, string> $headers Extra headers, name => value.
     */
    public function __construct(
        private readonly string $body,
        private readonly int $status = 200,
        private array $headers = [],
    ) {
    }

    /** Success envelope: { "data": ..., "meta"?: ... }. */
    public static function json(mixed $data, int $status = 200, ?array $meta = null): self
    {
        $payload = ['data' => $data];

        if ($meta !== null) {
            $payload['meta'] = $meta;
        }

        return new self(self::encode($payload), $status);
    }

    /** Error envelope: { "error": { "message": "...", "details"?: ... } }. */
    public static function error(string $message, int $status = 400, array $details = []): self
    {
        $error = ['message' => $message];

        if ($details !== []) {
            $error['details'] = $details;
        }

        return new self(self::encode(['error' => $error]), $status);
    }

    public function getStatus(): int
    {
        return $this->status;
    }

    public function getBody(): string
    {
        return $this->body;
    }

    /** @return array<string, string> */
    public function getHeaders(): array
    {
        return $this->headers;
    }

    public function withHeader(string $name, string $value): self
    {
        $this->headers[$name] = $value;

        return $this;
    }

    /** @param array<string, string> $headers */
    public function withHeaders(array $headers): self
    {
        foreach ($headers as $name => $value) {
            $this->headers[(string) $name] = (string) $value;
        }

        return $this;
    }

    /** Emits the status line, the headers and the body. */
    public function send(): void
    {
        if (!headers_sent()) {
            $this->sendHeaders();
        }

        // 204 and 304 must not carry a body (e.g. GET /api/status/204).
        if ($this->body !== '' && !$this->isBodyless()) {
            echo $this->body;
        }
    }

    private function sendHeaders(): void
    {
        http_response_code($this->status);

        // PHP only knows the standard reason phrases of some SAPIs; set the status line explicitly when we do.
        $reason = StatusCodes::message($this->status);

        if ($reason !== '') {
            header('HTTP/1.1 ' . $this->status . ' ' . $reason);
        }

        if (!$this->isBodyless()) {
            header('Content-Type: application/json; charset=utf-8');
        }

        header('X-Content-Type-Options: nosniff');

        foreach ($this->headers as $name => $value) {
            header($name . ': ' . $value);
        }
    }

    private function isBodyless(): bool
    {
        return in_array($this->status, [204, 304], true);
    }

    private static function encode(mixed $value): string
    {
        $json = json_encode($value, self::JSON_FLAGS);

        if ($json === false) {
            // Unreachable in practice thanks to JSON_INVALID_UTF8_SUBSTITUTE; surfaced as a 500 by index.php.
            throw new \RuntimeException('Unable to encode response as JSON: ' . json_last_error_msg());
        }

        return $json;
    }
}
