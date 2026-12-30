<?php

declare(strict_types=1);

namespace App\Config;

/**
 * Environment variable access plus a tiny dependency-free ".env" parser.
 *
 * Resolution order for Env::get(): $_ENV, then $_SERVER, then the process
 * environment (getenv). Values that already exist in the real environment are
 * never overwritten by a .env file, which keeps container/CI overrides in charge.
 */
final class Env
{
    /** Reads a variable; returns $default when it is not defined anywhere. */
    public static function get(string $key, mixed $default = null): mixed
    {
        if (array_key_exists($key, $_ENV)) {
            return $_ENV[$key];
        }

        if (array_key_exists($key, $_SERVER)) {
            return $_SERVER[$key];
        }

        $value = getenv($key);

        return $value === false ? $default : $value;
    }

    /**
     * Loads KEY=VALUE pairs from a .env file into the process environment.
     * A missing or unreadable file is a no-op (real environment variables suffice).
     *
     * Supported syntax per line: blank lines, "#..." or ";..." comments, an optional
     * "export " prefix, unquoted values, "double quoted" values (with \n, \t, \r,
     * \" and \\ escapes) and 'single quoted' literal values. An unquoted value may be
     * followed by an inline comment introduced by " #".
     */
    public static function loadDotenv(string $file): void
    {
        if (!is_file($file) || !is_readable($file)) {
            return;
        }

        $lines = file($file, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES);

        if ($lines === false) {
            return;
        }

        foreach ($lines as $line) {
            $line = trim($line);

            if ($line === '' || str_starts_with($line, '#') || str_starts_with($line, ';')) {
                continue;
            }

            if (str_starts_with($line, 'export ')) {
                $line = trim(substr($line, 7));
            }

            $separator = strpos($line, '=');

            if ($separator === false) {
                continue;
            }

            $key = trim(substr($line, 0, $separator));

            if (preg_match('/^[A-Za-z_][A-Za-z0-9_]*$/', $key) !== 1) {
                continue;
            }

            if (getenv($key) !== false || array_key_exists($key, $_ENV) || array_key_exists($key, $_SERVER)) {
                continue; // The real environment wins over .env.
            }

            $value = self::parseValue(trim(substr($line, $separator + 1)));

            putenv($key . '=' . $value);
            $_ENV[$key] = $value;
            $_SERVER[$key] = $value;
        }
    }

    private static function parseValue(string $value): string
    {
        if (strlen($value) >= 2) {
            $first = $value[0];
            $last = $value[strlen($value) - 1];

            if ($first === '"' && $last === '"') {
                return str_replace(['\\"', '\\\\', '\n', '\t', '\r'], ['"', '\\', "\n", "\t", "\r"], substr($value, 1, -1));
            }

            if ($first === "'" && $last === "'") {
                return str_replace("\\'", "'", substr($value, 1, -1));
            }
        }

        // Unquoted value: drop an inline comment that follows whitespace ("value # comment").
        $comment = strpos($value, ' #');

        if ($comment !== false) {
            $value = trim(substr($value, 0, $comment));
        }

        return $value;
    }
}
