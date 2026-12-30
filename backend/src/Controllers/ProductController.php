<?php

declare(strict_types=1);

namespace App\Controllers;

use App\Config\Config;
use App\Core\Http\HttpException;
use App\Core\Http\ValidationException;
use App\Core\Request;
use App\Core\Response;
use App\Support\JsonStore;
use App\Support\Paginator;
use App\Support\Seeds;
use App\Support\Validator;

/**
 * CRUD for the sample "products" collection (seeded with 10 products).
 *
 * GET    /api/products?page=1&limit=10&search=   paginated list + meta
 * POST   /api/products                            201
 * GET    /api/products/{id}                       404 when missing
 * PUT    /api/products/{id}                       full replace
 * PATCH  /api/products/{id}                       partial update
 * DELETE /api/products/{id}                       200 { data: { deleted: true, id } }
 *
 * Fields: title, price (number >= 0), description, category, stock (integer >= 0), rating (0-5).
 */
final class ProductController
{
    private const COLLECTION = 'products';

    private const RULES = [
        'title' => 'required|string|min:2|max:200',
        'price' => 'required|numeric|min:0|max:999999999',
        'description' => 'nullable|string|max:5000',
        'category' => 'required|string|min:2|max:100',
        'stock' => 'required|integer|min:0|max:2147483647',
        'rating' => 'nullable|numeric|between:0,5',
    ];

    private const SEARCHABLE = ['title', 'description', 'category'];

    private JsonStore $storage;

    public function __construct(?JsonStore $storage = null)
    {
        $this->storage = $storage ?? new JsonStore((string) Config::get('storage.data_path'), Seeds::all());
    }

    public function index(Request $request): Response
    {
        return Paginator::respond($request, $this->storage->all(self::COLLECTION), static function (array $product, string $search): bool {
            foreach (self::SEARCHABLE as $field) {
                if (is_string($product[$field] ?? null) && stripos($product[$field], $search) !== false) {
                    return true;
                }
            }

            return false;
        });
    }

    public function show(Request $request, string $id): Response
    {
        return Response::json($this->find($id));
    }

    public function store(Request $request): Response
    {
        $now = gmdate('Y-m-d\TH:i:s\Z');

        return Response::json($this->storage->create(self::COLLECTION, self::normalize(Validator::make($request->body(), self::RULES)->validate()) + [
            'description' => null,
            'rating' => null,
            'createdAt' => $now,
            'updatedAt' => $now,
        ]), 201);
    }

    public function update(Request $request, string $id): Response
    {
        $existing = $this->find($id);
        $data = self::normalize(Validator::make($request->body(), self::RULES)->validate());

        return $this->respondFound($this->storage->replace(self::COLLECTION, $id, $data + [
            'description' => null,
            'rating' => null,
            'createdAt' => $existing['createdAt'] ?? null,
            'updatedAt' => gmdate('Y-m-d\TH:i:s\Z'),
        ]));
    }

    public function patch(Request $request, string $id): Response
    {
        $this->find($id);
        $data = self::normalize(Validator::make($request->body(), self::partialRules())->validate());

        if ($data === []) {
            throw new ValidationException([], 'At least one field must be provided.');
        }

        $data['updatedAt'] = gmdate('Y-m-d\TH:i:s\Z');

        return $this->respondFound($this->storage->update(self::COLLECTION, $id, $data));
    }

    public function destroy(Request $request, string $id): Response
    {
        $existing = $this->find($id);
        $this->storage->delete(self::COLLECTION, $id);

        return Response::json(['deleted' => true, 'id' => $existing['id']]);
    }

    /** @return array<string, mixed> */
    private function find(string $id): array
    {
        $product = $this->storage->find(self::COLLECTION, $id);

        if ($product === null) {
            throw HttpException::notFound('Product not found');
        }

        return $product;
    }

    /** @param array<string, mixed>|null $product */
    private function respondFound(?array $product): Response
    {
        if ($product === null) {
            throw HttpException::notFound('Product not found');
        }

        return Response::json($product);
    }

    /** Casts the validated numeric fields ("12" -> 12.0, "3" -> 3). */
    private static function normalize(array $data): array
    {
        if (isset($data['price'])) {
            $data['price'] = round((float) $data['price'], 2);
        }

        if (isset($data['rating'])) {
            $data['rating'] = round((float) $data['rating'], 2);
        }

        if (isset($data['stock'])) {
            $data['stock'] = (int) $data['stock'];
        }

        return $data;
    }

    /** @return array<string, string> Rules for partial updates: nothing is required, but present fields are validated. */
    private static function partialRules(): array
    {
        $rules = [];

        foreach (self::RULES as $field => $rule) {
            $rules[$field] = preg_replace('/^required\|/', 'sometimes|', $rule) ?? $rule;
        }

        return $rules;
    }
}
