<?php

declare(strict_types=1);

namespace App\Middleware;

use App\Config\Config;
use App\Core\Request;
use App\Core\Response;

/**
 * Cross-Origin Resource Sharing middleware.
 *
 * CORS_ALLOWED_ORIGINS (comma separated, default "*") decides who may read responses:
 *  - "*"                             -> Access-Control-Allow-Origin: * (never combined with credentials)
 *  - explicit list                   -> the request origin is echoed back verbatim when it is listed,
 *                                      otherwise the allow header is omitted and the browser blocks the response.
 *                                      Entries such as https://*.example.com match every sub-domain.
 *
 * Every response (including errors) also gets Access-Control-Expose-Headers so the
 * frontend can read all headers of the sample API. OPTIONS requests are answered
 * directly with 204 + the preflight headers and never reach the router.
 */
final class CorsMiddleware
{
    private const ALLOW_METHODS = 'GET, POST, PUT, PATCH, DELETE, OPTIONS';
    private const BASE_ALLOW_HEADERS = ['Content-Type', 'Authorization', 'X-Requested-With', 'X-API-Key'];
    private const HEADER_NAME_PATTERN = '/^[A-Za-z0-9!#$%&\'*+.^_`|~-]+$/';
    private const ORIGIN_PATTERN = '~^https?://[A-Za-z0-9.\-\[\]:]+$~';

    /** The preflight (204) response for an OPTIONS request. */
    public function preflight(Request $request): Response
    {
        $headers = $this->headers($request);
        $headers['Access-Control-Allow-Methods'] = self::ALLOW_METHODS;
        $headers['Access-Control-Max-Age'] = (string) (int) Config::get('cors.max_age', 86400);
        $headers['Access-Control-Allow-Headers'] = implode(', ', array_values(array_unique(array_merge(
            self::BASE_ALLOW_HEADERS,
            $this->requestedHeaders((string) $request->header('Access-Control-Request-Headers', ''))
        ))));

        return (new Response('', 204))->withHeaders($headers);
    }

    /**
     * CORS headers that must be attached to every response.
     *
     * @return array<string, string>
     */
    public function headers(Request $request): array
    {
        $origins = $this->allowedOrigins();
        $wildcard = in_array('*', $origins, true);
        $origin = $request->origin();
        $headers = ['Access-Control-Expose-Headers' => '*'];

        if ($wildcard) {
            // Browsers reject "*" together with credentials, so the credentials header is never sent here.
            $headers['Access-Control-Allow-Origin'] = '*';

            return $headers;
        }

        // The response depends on the request origin: tell caches to vary on it.
        $headers['Vary'] = 'Origin';

        if ($origin !== null && $this->isWellFormedOrigin($origin) && $this->originAllowed($origin, $origins)) {
            $headers['Access-Control-Allow-Origin'] = $origin;

            if (filter_var(Config::get('cors.allow_credentials', false), FILTER_VALIDATE_BOOLEAN)) {
                $headers['Access-Control-Allow-Credentials'] = 'true';
            }
        }

        return $headers;
    }

    /** @return list<string> */
    private function allowedOrigins(): array
    {
        $configured = Config::get('cors.allowed_origins', ['*']);
        $origins = is_array($configured) ? $configured : explode(',', (string) $configured);
        $origins = array_map(static fn (mixed $origin): string => trim((string) $origin), $origins);

        return array_values(array_filter($origins, static fn (string $origin): bool => $origin !== '')) ?: ['*'];
    }

    private function isWellFormedOrigin(string $origin): bool
    {
        return preg_match(self::ORIGIN_PATTERN, $origin) === 1;
    }

    /** @param list<string> $allowed */
    private function originAllowed(string $origin, array $allowed): bool
    {
        $origin = rtrim(strtolower(trim($origin)), '/');
        $parts = parse_url($origin);

        if (!is_array($parts)) {
            return false;
        }

        $scheme = (string) ($parts['scheme'] ?? '');
        $host = strtolower((string) ($parts['host'] ?? ''));

        foreach ($allowed as $candidate) {
            $candidate = strtolower(trim($candidate));

            // Wildcard sub-domain: https://*.example.com matches https://app.example.com but not https://example.com.
            if (str_contains($candidate, '://*.')) {
                [$wildcardScheme, $domain] = explode('://*.', $candidate, 2);

                if ($scheme === $wildcardScheme && str_ends_with($host, '.' . rtrim($domain, '.'))) {
                    return true;
                }

                continue;
            }

            if (rtrim($candidate, '/') === $origin) {
                return true;
            }
        }

        return false;
    }

    /**
     * Echoes the browser's Access-Control-Request-Headers safely: only well-formed
     * header names (RFC 9110 token characters) are allowed through.
     *
     * @return list<string>
     */
    private function requestedHeaders(string $list): array
    {
        $names = [];

        foreach (explode(',', $list) as $name) {
            $name = trim($name);

            if ($name !== '' && preg_match(self::HEADER_NAME_PATTERN, $name) === 1) {
                $names[strtolower($name)] = $name;
            }
        }

        return array_values($names);
    }
}
