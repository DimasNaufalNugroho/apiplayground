<?php

declare(strict_types=1);

namespace App\Controllers;

use App\Config\Config;
use App\Core\Request;
use App\Core\Response;

/**
 * GET /api/health - liveness probe.
 * { "data": { "status": "ok", "time": "...", "php_version": "...", "version": "..." } }
 */
final class HealthController
{
    public function index(Request $request): Response
    {
        return Response::json([
            'status' => 'ok',
            'time' => gmdate('Y-m-d\TH:i:s\Z'),
            'timestamp' => time(),
            'php_version' => PHP_VERSION,
            'version' => (string) Config::get('app.version', '1.0.0'),
        ]);
    }
}
