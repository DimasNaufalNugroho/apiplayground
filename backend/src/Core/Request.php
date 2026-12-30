<?php

declare(strict_types=1);

namespace App\Core;

use App\Config\Config;

/**
 * Value object describing the current HTTP request.
 *
 * All accessors are lazy and cached. Header lookups are case-insensitive and
 * header names are normalized to "Title-Case-With-Dashes" (e.g. "Content-Type").
 */
final class Request
{
    /** @var array<string, mixed> */
    private array $server;

    /** @var array<string, mixed> */
    private array $get;

    /** @var array<string, mixed> */
    private array $post;

    private ?string $rawBody = null;

    /** @var array<string, mixed>|null */
    private ?array $parsedBody = null;

    /** @var array<string, string>|null */
    private ?array $headers = null;

    /**
     * @param array<string, mixed> $server Typically $_SERVER.
     * @param array<string, mixed> $get    Typically $_GET.
     * @param array<string, mixed> $post   Typically $_POST.
     */
    public function __construct(array $server, array $get = [], array $post = [])
    {
        $this->server = $server;
        $this->get = $get;
        $this->post = $post;
    }

    public static function fromGlobals(): self
    {
        return new self($_SERVER, $_GET, $_POST);
    }

    /** HTTP method, uppercased (GET, POST, PUT, PATCH, DELETE, HEAD, OPTIONS). */
    public function method(): string
    {
        return strtoupper(trim((string) ($this->server['REQUEST_METHOD'] ?? 'GET')));
    }

    /** Request path without the query string; a trailing slash is normalized away. */
    public function path(): string
    {
        $uri = (string) ($this->server['REQUEST_URI'] ?? '/');
        $path = parse_url($uri, PHP_URL_PATH);

        if (!is_string($path) || $path === '') {
            $path = '/';
        }

        if (strlen($path) > 1 && str_ends_with($path, '/')) {
            $path = rtrim($path, '/');
        }

        return $path === '' ? '/' : $path;
    }

    /** Raw query string (without the leading "?"); may be empty. */
    public function queryString(): string
    {
        $uri = (string) ($this->server['REQUEST_URI'] ?? '');
        $query = parse_url($uri, PHP_URL_QUERY);

        return is_string($query) ? $query : '';
    }

    /**
     * Query parameters: the whole array when $key is null, otherwise one value.
     * A value that is present but null is returned as-is (use has() to test presence).
     */
    public function query(?string $key = null, mixed $default = null): mixed
    {
        if ($key === null) {
            return $this->get;
        }

        return array_key_exists($key, $this->get) ? $this->get[$key] : $default;
    }

    /** The unmodified request body as a string ("" when there is none). */
    public function rawBody(): string
    {
        if ($this->rawBody === null) {
            $this->rawBody = (string) file_get_contents('php://input');
        }

        return $this->rawBody;
    }

    /**
     * Parsed request body as an associative array.
     *
     * JSON bodies are decoded; url-encoded and multipart bodies follow PHP's form
     * parsing. Returns [] when the body is empty or cannot be parsed.
     *
     * @return array<string, mixed>
     */
    public function body(): array
    {
        if ($this->parsedBody !== null) {
            return $this->parsedBody;
        }

        $type = $this->contentType();
        $raw = $this->rawBody();

        if (str_contains($type, 'multipart/form-data')) {
            return $this->parsedBody = $this->post;
        }

        if (str_contains($type, 'application/x-www-form-urlencoded')) {
            if ($this->method() === 'POST') {
                return $this->parsedBody = $this->post;
            }

            parse_str($raw, $parsed);

            return $this->parsedBody = $parsed;
        }

        $decoded = $raw === '' ? null : json_decode($raw, true);

        return $this->parsedBody = is_array($decoded) ? $decoded : [];
    }

    /** Decoded JSON body, or null when the body is not a valid JSON object/array. */
    public function json(): ?array
    {
        $raw = $this->rawBody();

        if ($raw === '') {
            return null;
        }

        $decoded = json_decode($raw, true);

        return is_array($decoded) ? $decoded : null;
    }

    /** Body field, falling back to a query parameter of the same name. */
    public function input(string $key, mixed $default = null): mixed
    {
        $body = $this->body();

        if (array_key_exists($key, $body)) {
            return $body[$key];
        }

        return $this->query($key, $default);
    }

    /** Whether the key exists in the body or in the query string. */
    public function has(string $key): bool
    {
        return array_key_exists($key, $this->body()) || array_key_exists($key, $this->get);
    }

    /**
     * All request headers, name => value, with normalized names.
     * Only the first value is kept when a header is repeated.
     *
     * @return array<string, string>
     */
    public function headers(): array
    {
        if ($this->headers !== null) {
            return $this->headers;
        }

        $headers = [];

        foreach ($this->server as $key => $value) {
            if (!is_string($key) || !is_string($value)) {
                continue;
            }

            if (str_starts_with($key, 'HTTP_')) {
                $name = substr($key, 5);
            } elseif (in_array($key, ['CONTENT_TYPE', 'CONTENT_LENGTH', 'CONTENT_MD5'], true)) {
                $name = $key;
            } else {
                continue;
            }

            $headers[self::normalizeName($name)] = trim($value);
        }

        // Some FastCGI setups rename the Authorization header.
        $authorization = self::normalizeName('AUTHORIZATION');

        if (!isset($headers[$authorization])) {
            foreach (['HTTP_AUTHORIZATION', 'REDIRECT_HTTP_AUTHORIZATION'] as $candidate) {
                if (isset($this->server[$candidate]) && is_string($this->server[$candidate])) {
                    $headers[$authorization] = trim($this->server[$candidate]);
                    break;
                }
            }
        }

        return $this->headers = $headers;
    }

    /** Case-insensitive header lookup. */
    public function header(string $name, ?string $default = null): ?string
    {
        $headers = $this->headers();

        return $headers[self::normalizeName($name)] ?? $default;
    }

    /** Lowercased Content-Type header ("" when absent). */
    public function contentType(): string
    {
        return strtolower($this->header('Content-Type', ''));
    }

    /** Bearer token taken from "Authorization: Bearer <token>", or null. */
    public function bearerToken(): ?string
    {
        $authorization = $this->header('Authorization');

        if ($authorization === null) {
            return null;
        }

        if (preg_match('/^Bearer\s+(\S+)$/i', $authorization, $match) === 1) {
            return $match[1];
        }

        return null;
    }

    /** Origin header sent by browsers for CORS requests, or null when absent. */
    public function origin(): ?string
    {
        return $this->header('Origin');
    }

    /**
     * Client IP address. X-Forwarded-For is only honored when the
     * security.trust_proxy setting is enabled (i.e. behind a trusted reverse proxy).
     */
    public function ip(): string
    {
        $ip = (string) ($this->server['REMOTE_ADDR'] ?? '');
        $trustProxy = filter_var(Config::get('security.trust_proxy', false), FILTER_VALIDATE_BOOLEAN);

        if ($trustProxy) {
            $forwarded = (string) $this->header('X-Forwarded-For', '');
            $first = trim(explode(',', $forwarded)[0] ?? '');

            if ($first !== '' && filter_var($first, FILTER_VALIDATE_IP) !== false) {
                $ip = $first;
            }
        }

        return $ip;
    }

    private static function normalizeName(string $name): string
    {
        return ucwords(str_replace('_', '-', strtolower($name)), '-');
    }
}
