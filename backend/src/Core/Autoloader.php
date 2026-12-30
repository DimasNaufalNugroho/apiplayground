<?php

declare(strict_types=1);

namespace App\Core;

/**
 * Minimal PSR-4 autoloader used when Composer's vendor/autoload.php is absent.
 *
 * The project has no dependencies, so running Composer is optional: when
 * vendor/autoload.php does not exist, public/index.php falls back to this class.
 * It maps "App\Foo\Bar" to src/Foo/Bar.php.
 */
final class Autoloader
{
    /**
     * @param string $srcDir Absolute path of the directory that maps to the namespace prefix.
     * @param string $prefix  Namespace prefix ending with a backslash, e.g. "App\\".
     */
    public static function register(string $srcDir, string $prefix = 'App\\'): void
    {
        $srcDir = rtrim($srcDir, '/\\');
        $prefixLength = strlen($prefix);

        spl_autoload_register(static function (string $class) use ($srcDir, $prefix, $prefixLength): void {
            if (!str_starts_with($class, $prefix)) {
                return;
            }

            $file = $srcDir . '/' . str_replace('\\', '/', substr($class, $prefixLength)) . '.php';

            if (is_file($file)) {
                require $file;
            }
        });
    }
}
