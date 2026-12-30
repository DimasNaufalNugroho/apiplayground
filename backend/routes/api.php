<?php

declare(strict_types=1);

/**
 * Route table: [METHOD, PATH_PATTERN, [Controller::class, 'method']].
 *
 * METHOD is an HTTP verb or "ANY". `{param}` segments become named arguments of the
 * controller method, so "/api/users/{id}" calls show(Request $request, string $id).
 * Literal paths are matched before parameterized ones (see App\Core\Router), so
 * "/api/payments/methods" never collides with "/api/payments/{id}".
 *
 * OPTIONS (CORS preflight) requests are answered by the middleware and never routed.
 */

use App\Controllers\AuthController;
use App\Controllers\EchoController;
use App\Controllers\HealthController;
use App\Controllers\PaymentController;
use App\Controllers\ProductController;
use App\Controllers\ProxyController;
use App\Controllers\UserController;

return [
    // Health
    ['GET', '/api/health', [HealthController::class, 'index']],

    // Request inspection helpers
    ['ANY', '/api/echo', [EchoController::class, 'index']],
    ['GET', '/api/headers', [EchoController::class, 'headers']],
    ['GET', '/api/status/{code}', [EchoController::class, 'status']],
    ['GET', '/api/delay/{seconds}', [EchoController::class, 'delay']],

    // Authentication
    ['POST', '/api/auth/register', [AuthController::class, 'register']],
    ['POST', '/api/auth/login', [AuthController::class, 'login']],
    ['GET', '/api/auth/me', [AuthController::class, 'me']],

    // Users
    ['GET', '/api/users', [UserController::class, 'index']],
    ['POST', '/api/users', [UserController::class, 'store']],
    ['GET', '/api/users/{id}', [UserController::class, 'show']],
    ['PUT', '/api/users/{id}', [UserController::class, 'update']],
    ['PATCH', '/api/users/{id}', [UserController::class, 'patch']],
    ['DELETE', '/api/users/{id}', [UserController::class, 'destroy']],

    // Products
    ['GET', '/api/products', [ProductController::class, 'index']],
    ['POST', '/api/products', [ProductController::class, 'store']],
    ['GET', '/api/products/{id}', [ProductController::class, 'show']],
    ['PUT', '/api/products/{id}', [ProductController::class, 'update']],
    ['PATCH', '/api/products/{id}', [ProductController::class, 'patch']],
    ['DELETE', '/api/products/{id}', [ProductController::class, 'destroy']],

    // Payments
    ['GET', '/api/payments/methods', [PaymentController::class, 'methods']],
    ['GET', '/api/payments', [PaymentController::class, 'index']],
    ['POST', '/api/payments', [PaymentController::class, 'store']],
    ['GET', '/api/payments/{id}', [PaymentController::class, 'show']],

    // CORS proxy
    ['POST', '/api/proxy', [ProxyController::class, 'handle']],
];
