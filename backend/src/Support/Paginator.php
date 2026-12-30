<?php

declare(strict_types=1);

namespace App\Support;

use App\Config\Config;
use App\Core\Request;
use App\Core\Response;

/**
 * Pagination for list endpoints.
 *
 * Query parameters (all optional, validated -> 422 on invalid values):
 *   page    positive integer, default 1
 *   limit   integer 1..100, default 10
 *   search  case-insensitive substring matched through the $matcher callback
 *
 * The response is { "data": [ ...records of the current page... ], "meta": { page, limit, total, total_pages } }.
 */
final class Paginator
{
    /**
     * @param list<array<string, mixed>> $items Full, already ordered list of records.
     * @param null|callable(array<string, mixed>, string): bool $matcher Receives a record and the lowercased search term.
     */
    public static function respond(Request $request, array $items, ?callable $matcher = null): Response
    {
        $maxLimit = max(1, (int) Config::get('pagination.max_limit', 100));
        $params = Validator::make($request->query(), [
            'page' => 'sometimes|integer|min:1',
            'limit' => 'sometimes|integer|between:1,' . $maxLimit,
            'search' => 'sometimes|string|max:100',
        ])->validate();

        $page = isset($params['page']) ? max(1, (int) $params['page']) : 1;
        $limit = isset($params['limit']) ? max(1, (int) $params['limit']) : max(1, (int) Config::get('pagination.default_limit', 10));
        $search = isset($params['search']) ? strtolower(trim((string) $params['search'])) : '';

        if ($search !== '' && $matcher !== null) {
            $items = array_values(array_filter($items, static fn (array $item): bool => (bool) $matcher($item, $search)));
        }

        $total = count($items);

        return Response::json(array_slice($items, ($page - 1) * $limit, $limit), 200, [
            'page' => $page,
            'limit' => $limit,
            'total' => $total,
            'total_pages' => (int) ceil($total / $limit),
        ]);
    }
}
