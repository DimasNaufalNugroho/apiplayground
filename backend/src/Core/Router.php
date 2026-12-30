<?php

declare(strict_types=1);

namespace App\Core;

/**
 * Minimal regex router.
 *
 * Routes are declared as [METHOD, PATH_PATTERN, [Controller::class, 'method']]:
 *  - METHOD is an HTTP verb or "ANY" (matches every method; HEAD also matches GET routes).
 *  - `{param}` segments in PATH_PATTERN match one path segment each and are passed to
 *    the controller method as named arguments, so `GET /api/users/{id}` calls
 *    `show(Request $request, string $id)`.
 *  - Literal routes always win over parameterized ones, so `/api/payments/methods`
 *    is matched before `/api/payments/{id}` regardless of declaration order.
 *
 * Unknown paths yield a 404 JSON response; a known path with an unsupported method
 * yields 405 plus an `Allow` header.
 */
final class Router
{
    private const PARAM_PATTERN = '/\{([A-Za-z_][A-Za-z0-9_]*)\}/';

    /** @var list<array{method: string, regex: string, params: list<string>, parameterized: bool, handler: array{0: class-string, 1: string}}> */
    private array $routes = [];

    /** @var array<class-string, object> */
    private array $controllers = [];

    /**
     * Registers every route of a route table (see routes/api.php).
     *
     * @param list<array{0: string, 1: string, 2: array{0: class-string, 1: string}}> $routes
     */
    public function load(array $routes): void
    {
        foreach ($routes as $route) {
            $this->add($route[0], $route[1], $route[2]);
        }
    }

    /**
     * @param array{0: class-string, 1: string} $handler [Controller::class, 'method']
     */
    public function add(string $method, string $pattern, array $handler): void
    {
        $pattern = '/' . trim($pattern, '/');
        $parts = preg_split(self::PARAM_PATTERN, $pattern, -1, PREG_SPLIT_DELIM_CAPTURE);

        if ($parts === false) {
            throw new \InvalidArgumentException("Invalid route pattern [$pattern].");
        }

        $regex = '';
        $params = [];

        // With PREG_SPLIT_DELIM_CAPTURE the result alternates: literal, param name, literal, param name, ...
        foreach ($parts as $index => $part) {
            if ($index % 2 === 0) {
                $regex .= preg_quote($part, '~');
            } else {
                $params[] = $part;
                $regex .= '(?P<' . $part . '>[^/]+)';
            }
        }

        $this->routes[] = [
            'method' => strtoupper($method),
            'regex' => '~^' . $regex . '$~',
            'params' => $params,
            'parameterized' => $params !== [],
            'handler' => $handler,
        ];
    }

    /** Matches the request and returns the controller's response, or a 404/405 error response. */
    public function dispatch(Request $request): Response
    {
        $path = $request->path();
        $method = $request->method();
        $allowed = [];

        // Pass 1 matches literal routes, pass 2 the parameterized ones.
        foreach ([false, true] as $parameterized) {
            foreach ($this->routes as $route) {
                if ($route['parameterized'] !== $parameterized || preg_match($route['regex'], $path, $matches) !== 1) {
                    continue;
                }

                if (!$this->acceptsMethod($route['method'], $method)) {
                    $allowed[] = $route['method'];
                    continue;
                }

                $params = [];

                foreach ($route['params'] as $name) {
                    $params[$name] = rawurldecode($matches[$name]);
                }

                return $this->invoke($route['handler'], $request, $params);
            }
        }

        if ($allowed !== []) {
            $allowed = array_values(array_unique($allowed));

            return Response::error('Method not allowed', 405, ['allowed' => $allowed])
                ->withHeader('Allow', implode(', ', array_merge($allowed, ['OPTIONS'])));
        }

        return Response::error('Route not found: ' . $method . ' ' . $path, 404);
    }

    private function acceptsMethod(string $routeMethod, string $requestMethod): bool
    {
        if ($routeMethod === 'ANY' || $routeMethod === $requestMethod) {
            return true;
        }

        // HEAD is a GET without a body.
        return $routeMethod === 'GET' && $requestMethod === 'HEAD';
    }

    /**
     * @param array{0: class-string, 1: string} $handler
     * @param array<string, string> $params Path parameters, passed as named arguments.
     */
    private function invoke(array $handler, Request $request, array $params): Response
    {
        [$class, $method] = $handler;

        $controller = $this->controllers[$class] ??= new $class();
        $result = $controller->{$method}($request, ...$params);

        return $result instanceof Response ? $result : Response::json($result);
    }
}
