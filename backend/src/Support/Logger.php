<?php

declare(strict_types=1);

namespace App\Support;

use App\Config\Config;

/**
 * Minimal file logger (storage/logs/app.log).
 *
 *   Logger::error('Payment failed', ['payment_id' => $id]);
 *
 * Sensitive context keys (authorization, cookie, password, token, *-key, ...) are
 * replaced with "[redacted]" before anything touches disk, so callers may pass a
 * request's metadata without worrying about leaking credentials. Never pass raw
 * request bodies or full URLs with query strings: they can carry secrets in
 * arbitrary keys that no key-based filter can recognize.
 */
final class Logger
{
    private const SENSITIVE_KEYS = [
        'authorization', 'proxy_authorization', 'cookie', 'cookies', 'set_cookie', 'password', 'passwd',
        'secret', 'token', 'access_token', 'refresh_token', 'id_token', 'app_key', 'api_key', 'apikey',
        'x_api_key', 'credentials',
    ];

    private const SENSITIVE_SUFFIXES = ['_password', '_passwd', '_token', '_secret', '_key', '_cookie'];

    public static function info(string $message, array $context = []): void
    {
        self::write('INFO', $message, $context);
    }

    public static function warning(string $message, array $context = []): void
    {
        self::write('WARNING', $message, $context);
    }

    public static function error(string $message, array $context = []): void
    {
        self::write('ERROR', $message, $context);
    }

    private static function write(string $level, string $message, array $context): void
    {
        $directory = rtrim((string) Config::get('storage.logs_path', dirname(__DIR__, 2) . '/storage/logs'), '/\\');
        $line = sprintf('[%s] %s: %s', gmdate('Y-m-d\TH:i:s\Z'), $level, self::singleLine($message));

        if ($context !== []) {
            $encoded = json_encode(self::redact($context), JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE);
            $line .= ' ' . (is_string($encoded) ? $encoded : '[unserializable context]');
        }

        if (!is_dir($directory)) {
            @mkdir($directory, 0775, true);
        }

        // Logging must never break a request: failures to write are deliberately ignored.
        @file_put_contents($directory . '/app.log', $line . PHP_EOL, FILE_APPEND | LOCK_EX);
    }

    /** @param array<mixed, mixed> $context @return array<mixed, mixed> */
    private static function redact(array $context): array
    {
        $result = [];

        foreach ($context as $key => $value) {
            $keyString = is_string($key) || is_int($key) ? (string) $key : '';
            $normalized = strtolower(str_replace(['-', ' '], '_', $keyString));
            $sensitive = in_array($normalized, self::SENSITIVE_KEYS, true);

            foreach (self::SENSITIVE_SUFFIXES as $suffix) {
                if (str_ends_with($normalized, $suffix)) {
                    $sensitive = true;

                    break;
                }
            }

            if ($sensitive) {
                $result[$key] = '[redacted]';
            } elseif (is_array($value)) {
                $result[$key] = self::redact($value);
            } elseif (is_scalar($value) || $value === null) {
                $result[$key] = $value;
            } else {
                $result[$key] = '[unsupported ' . get_debug_type($value) . ']';
            }
        }

        return $result;
    }

    private static function singleLine(string $message): string
    {
        return preg_replace('/[\r\n]+/', ' ', $message) ?? $message;
    }
}
