<?php

declare(strict_types=1);

namespace App\Config;

/**
 * Application configuration loaded from the environment.
 *
 * Config::load($rootDir) reads .env (optional) and evaluates config.php once;
 * afterwards values are read with dot notation:
 *
 *   Config::get('cors.allowed_origins')
 *   Config::get('proxy.max_body_bytes', 5242880)
 *
 * Calling get() before load() also works; it simply skips the .env file.
 */
final class Config
{
    /** @var array<string, mixed>|null */
    private static ?array $items = null;

    /**
     * Loads .env from the project root, then evaluates src/Config/config.php.
     * Safe to call more than once; only the first call has an effect.
     */
    public static function load(string $rootDir): void
    {
        if (self::$items !== null) {
            return;
        }

        Env::loadDotenv(rtrim($rootDir, '/\\') . '/.env');
        self::$items = require __DIR__ . '/config.php';
    }

    /** Dot-notation lookup; returns $default when the key does not exist. */
    public static function get(string $key, mixed $default = null): mixed
    {
        $value = self::all();

        foreach (explode('.', $key) as $segment) {
            if (!is_array($value) || !array_key_exists($segment, $value)) {
                return $default;
            }

            $value = $value[$segment];
        }

        return $value;
    }

    /** @return array<string, mixed> The whole configuration tree. */
    public static function all(): array
    {
        if (self::$items === null) {
            self::$items = require __DIR__ . '/config.php';
        }

        return self::$items;
    }
}
