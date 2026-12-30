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
 * CRUD for the sample "users" collection (seeded with 8 users).
 *
 * GET    /api/users?page=1&limit=10&search=   paginated list + meta
 * POST   /api/users                            201
 * GET    /api/users/{id}                       404 when missing
 * PUT    /api/users/{id}                       full replace (all required fields)
 * PATCH  /api/users/{id}                       partial update (only the fields sent)
 * DELETE /api/users/{id}                       200 { data: { deleted: true, id } }
 *
 * Fields: name, email, username, phone, website (and optional address/company objects).
 * Email and username must be unique (422 with per-field messages otherwise).
 */
final class UserController
{
    private const COLLECTION = 'users';

    private const RULES = [
        'name' => 'required|string|min:2|max:100',
        'email' => 'required|email|max:255',
        'username' => 'required|string|alpha_dash|min:3|max:30',
        'phone' => 'nullable|string|max:30',
        'website' => 'nullable|string|url|max:255',
        'address' => 'nullable|array',
        'company' => 'nullable|array',
    ];

    private const UNIQUE_FIELDS = ['email', 'username'];
    private const SEARCHABLE = ['name', 'email', 'username'];

    private JsonStore $storage;

    public function __construct(?JsonStore $storage = null)
    {
        $this->storage = $storage ?? new JsonStore((string) Config::get('storage.data_path'), Seeds::all());
    }

    public function index(Request $request): Response
    {
        return Paginator::respond($request, $this->storage->all(self::COLLECTION), static function (array $user, string $search): bool {
            foreach (self::SEARCHABLE as $field) {
                if (is_string($user[$field] ?? null) && stripos($user[$field], $search) !== false) {
                    return true;
                }
            }

            return false;
        });
    }

    public function show(Request $request, string $id): Response
    {
        $user = $this->storage->find(self::COLLECTION, $id);

        if ($user === null) {
            throw HttpException::notFound('User not found');
        }

        return Response::json($user);
    }

    public function store(Request $request): Response
    {
        $data = $this->validate($request, self::RULES);
        $this->assertUnique($data);

        $now = gmdate('Y-m-d\TH:i:s\Z');

        return Response::json($this->storage->create(self::COLLECTION, $data + [
            'address' => null,
            'company' => null,
            'createdAt' => $now,
            'updatedAt' => $now,
        ]), 201);
    }

    public function update(Request $request, string $id): Response
    {
        $existing = $this->find($id);
        $data = $this->validate($request, self::RULES);
        $this->assertUnique($data, (string) $existing['id']);

        $user = $this->storage->replace(self::COLLECTION, $id, $data + [
            'address' => null,
            'company' => null,
            'createdAt' => $existing['createdAt'] ?? null,
            'updatedAt' => gmdate('Y-m-d\TH:i:s\Z'),
        ]);

        return $this->respondFound($user);
    }

    public function patch(Request $request, string $id): Response
    {
        $existing = $this->find($id);
        $data = $this->validate($request, self::partialRules());

        if ($data === []) {
            throw new ValidationException([], 'At least one field must be provided.');
        }

        $this->assertUnique($data, (string) $existing['id']);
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
    private function validate(Request $request, array $rules): array
    {
        return Validator::make($request->body(), $rules)->validate();
    }

    /** @return array<string, mixed> */
    private function find(string $id): array
    {
        $user = $this->storage->find(self::COLLECTION, $id);

        if ($user === null) {
            throw HttpException::notFound('User not found');
        }

        return $user;
    }

    /** @param array<string, mixed> $data @param array<string, mixed>|null $user */
    private function respondFound(?array $user): Response
    {
        if ($user === null) {
            throw HttpException::notFound('User not found');
        }

        return Response::json($user);
    }

    /** @param array<string, mixed> $data @param string|null $exceptId Id to ignore (the record being updated). */
    private function assertUnique(array $data, ?string $exceptId = null): void
    {
        $errors = [];

        foreach (self::UNIQUE_FIELDS as $field) {
            if (!is_string($data[$field] ?? null)) {
                continue;
            }

            $value = strtolower($data[$field]);

            foreach ($this->storage->all(self::COLLECTION) as $user) {
                $isOtherRecord = $exceptId === null || !isset($user['id']) || (string) $user['id'] !== $exceptId;

                if ($isOtherRecord && is_string($user[$field] ?? null) && strtolower($user[$field]) === $value) {
                    $errors[$field] = ['The ' . $field . ' field has already been taken.'];

                    break;
                }
            }
        }

        if ($errors !== []) {
            throw new ValidationException($errors);
        }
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
