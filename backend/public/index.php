<?php

declare(strict_types=1);

/**
 * Front controller - API Playground backend.
 *
 * Every request passes through here: autoloading, configuration, CORS,
 * routing and a catch-all that turns any exception into a JSON error response.
 * The web server's document root must point to this `public/` folder.
 */

use App\Config\Config;
use App\Core\Http\HttpException;
use App\Core\Request;
use App\Core\Response;
use App\Core\Router;
use App\Middleware\CorsMiddleware;
use App\Support\Logger;

$rootDir = dirname(__DIR__);

// --- 1. Autoloading -----------------------------------------------------------------------
// Composer's autoloader is used when present (composer dump-autoload). The project has
// no dependencies, so without vendor/ we fall back to the bundled PSR-4 autoloader.
$composerAutoload = $rootDir . '/vendor/autoload.php';

if (is_file($composerAutoload)) {
    require_once $composerAutoload;
} else {
    require_once $rootDir . '/src/Core/Autoloader.php';
    \App\Core\Autoloader::register($rootDir . '/src', 'App\\');
}

// --- 2. Environment -----------------------------------------------------------------------
ini_set('display_errors', '0');
error_reporting(E_ALL);

Config::load($rootDir);

$request = Request::fromGlobals();
$cors = new CorsMiddleware();

// --- 3. Error handling: every failure becomes JSON, never a stack trace ------------------
set_error_handler(static function (int $errno, string $errstr, string $errfile, int $errline): bool {
    if ((error_reporting() & $errno) === 0) {
        return false; // @-suppressed or below the reporting level: let PHP handle it silently
    }

    if ($errno === E_DEPRECATED || $errno === E_USER_DEPRECATED) {
        Logger::warning('Deprecated: ' . $errstr, ['file' => basename($errfile), 'line' => $errline]);

        return true;
    }

    throw new ErrorException($errstr, 0, $errno, $errfile, $errline);
});

/** @var callable(Throwable): Response $renderError */
$renderError = static function (Throwable $e) use ($request): Response {
    if ($e instanceof HttpException) {
        return Response::error($e->getMessage(), $e->getStatus(), $e->getDetails());
    }

    // Unexpected failures are logged (without argument values) and answered generically.
    $debug = filter_var(Config::get('app.debug', false), FILTER_VALIDATE_BOOLEAN);
    $trace = array_map(static fn (array $frame): string => sprintf(
        '%s%s%s() at %s:%d',
        $frame['class'] ?? '',
        $frame['type'] ?? '',
        $frame['function'],
        basename((string) ($frame['file'] ?? '-')),
        (int) ($frame['line'] ?? 0)
    ), $e->getTrace());

    Logger::error('Uncaught ' . get_class($e) . ': ' . $e->getMessage(), [
        'file' => basename($e->getFile()) . ':' . $e->getLine(),
        'trace' => $trace,
        'method' => $request->method(),
        'path' => $request->path(),
    ]);

    return Response::error($debug ? $e->getMessage() : 'Internal server error', 500);
};

// Safety net for exceptions thrown outside the try block below.
set_exception_handler(static function (Throwable $e) use ($renderError, $cors, $request): void {
    $renderError($e)->withHeaders($cors->headers($request))->send();
});

// Last resort for fatal errors (out of memory, ...): emit JSON if nothing was sent yet.
register_shutdown_function(static function (): void {
    $error = error_get_last();

    if ($error === null || headers_sent() || !in_array($error['type'], [E_ERROR, E_PARSE, E_CORE_ERROR, E_COMPILE_ERROR], true)) {
        return;
    }

    http_response_code(500);
    header('Content-Type: application/json; charset=utf-8');
    header('X-Content-Type-Options: nosniff');
    echo '{"error":{"message":"Internal server error"}}';
});

// --- 4. CORS preflight: answered before routing, always 204 --------------------------------
if ($request->method() === 'OPTIONS') {
    $cors->preflight($request)->send();

    return;
}

// --- 5. Routing ----------------------------------------------------------------------------
$router = new Router();
$router->load(require $rootDir . '/routes/api.php');

try {
    $response = $router->dispatch($request);
} catch (Throwable $e) {
    $response = $renderError($e);
}

$response->withHeaders($cors->headers($request))->send();
