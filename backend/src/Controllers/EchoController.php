<?php

declare(strict_types=1);

namespace App\Controllers;

use App\Core\Http\ValidationException;
use App\Core\Request;
use App\Core\Response;
use App\Support\StatusCodes;

/**
 * Request-inspection helpers for testing a client: echo, headers, status codes and delay.
 *
 * Cookie header values are always redacted ("[redacted]") - they are never echoed back.
 */
final class EchoController
{
    private const REDACTED = '[redacted]';

    /**
     * ANY /api/echo
     * { "data": { "method", "path", "query", "headers", "body", "ip" } }
     * body is the parsed JSON/form body when possible, otherwise the raw string (null when empty).
     */
    public function index(Request $request): Response
    {
        return Response::json([
            'method' => $request->method(),
            'path' => $request->path(),
            'query' => $request->query(),
            'headers' => $this->redactedHeaders($request),
            'body' => $this->body($request),
            'ip' => $request->ip(),
        ]);
    }

    /** GET /api/headers -> { "data": { "headers": { ... } } } */
    public function headers(Request $request): Response
    {
        return Response::json(['headers' => $this->redactedHeaders($request)]);
    }

    /**
     * GET /api/status/{code} - responds with the requested status code (100-599).
     * The body is { "code": 200, "message": "OK" }.
     */
    public function status(Request $request, string $code): Response
    {
        $code = self::integerParam($code, 'code', 100, 599);

        return Response::json(['code' => $code, 'message' => StatusCodes::message($code)], $code);
    }

    /**
     * GET /api/delay/{seconds} - sleeps for 0-5 seconds (decimals allowed) before responding.
     * The response is { "delayed": 1.5 }.
     */
    public function delay(Request $request, string $seconds): Response
    {
        if (preg_match('/^\d{1,2}(?:\.\d{1,3})?$/', $seconds) !== 1) {
            throw self::invalidParam('seconds', 'must be a number between 0 and 5 (decimals such as 1.5 are allowed)');
        }

        $seconds = (float) $seconds;

        if ($seconds > 5.0) {
            throw self::invalidParam('seconds', 'must be a number between 0 and 5 (decimals such as 1.5 are allowed)');
        }

        // PHP's built-in server handles one request at a time unless PHP_CLI_SERVER_WORKERS is set (see README).
        usleep((int) round($seconds * 1_000_000));

        return Response::json(['delayed' => $seconds]);
    }

    /** @return array<string, string> */
    private function redactedHeaders(Request $request): array
    {
        $headers = $request->headers();

        foreach ($headers as $name => $value) {
            if (strcasecmp($name, 'Cookie') === 0) {
                $headers[$name] = self::REDACTED;
            }
        }

        return $headers;
    }

    /** Parsed JSON/form body, the raw body string, or null when there is no body. */
    private function body(Request $request): mixed
    {
        $raw = $request->rawBody();

        if ($raw === '') {
            return null;
        }

        $type = $request->contentType();

        if (str_contains($type, 'application/x-www-form-urlencoded') || str_contains($type, 'multipart/form-data')) {
            return $request->body();
        }

        $decoded = json_decode($raw, true);

        if (json_last_error() === JSON_ERROR_NONE) {
            return $decoded;
        }

        return $raw;
    }

    private static function integerParam(string $value, string $field, int $min, int $max): int
    {
        if (preg_match('/^-?\d{1,4}$/', $value) !== 1) {
            throw self::invalidParam($field, 'must be an integer between ' . $min . ' and ' . $max);
        }

        $integer = (int) $value;

        if ($integer < $min || $integer > $max) {
            throw self::invalidParam($field, 'must be an integer between ' . $min . ' and ' . $max);
        }

        return $integer;
    }

    private static function invalidParam(string $field, string $expectation): ValidationException
    {
        return new ValidationException([$field => ['The ' . $field . ' path parameter ' . $expectation . '.']]);
    }
}
