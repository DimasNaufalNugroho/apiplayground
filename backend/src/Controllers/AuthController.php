<?php

declare(strict_types=1);

namespace App\Controllers;

use App\Config\Config;
use App\Core\Http\HttpException;
use App\Core\Http\ValidationException;
use App\Core\Request;
use App\Core\Response;
use App\Support\JsonStore;
use App\Support\Jwt;
use App\Support\Seeds;
use App\Support\Validator;

/**
 * Demo authentication with HMAC-signed bearer tokens.
 *
 * POST /api/auth/register {name, email, password}  -> 201 {token, token_type, expires_in, user}
 * POST /api/auth/login    {email, password}        -> 200 {token, token_type, expires_in, user}
 * GET  /api/auth/me       (Authorization: Bearer)  -> 200 user
 *
 * Passwords are stored with password_hash(); invalid credentials yield 401 "Invalid credentials".
 * Demo accounts: admin@api-playground.dev / password123 and tester@api-playground.dev / password123.
 */
final class AuthController
{
    private const ACCOUNTS = 'accounts';

    private JsonStore $storage;

    public function __construct(?JsonStore $storage = null)
    {
        $this->storage = $storage ?? new JsonStore((string) Config::get('storage.data_path'), Seeds::all());
    }

    public function register(Request $request): Response
    {
        $data = Validator::make($request->body(), [
            'name' => 'required|string|min:2|max:100',
            'email' => 'required|email|max:255',
            'password' => 'required|string|min:8|max:72',
        ])->validate();

        $email = strtolower(trim($data['email']));

        if ($this->findByEmail($email) !== null) {
            throw new ValidationException(['email' => ['The email field has already been taken.']]);
        }

        $account = $this->storage->create(self::ACCOUNTS, [
            'name' => trim($data['name']),
            'email' => $email,
            'username' => self::usernameFromEmail($email),
            'password' => password_hash($data['password'], PASSWORD_DEFAULT),
            'role' => 'user',
            'createdAt' => gmdate('Y-m-d\TH:i:s\Z'),
        ]);

        return $this->tokenResponse($account, 201);
    }

    public function login(Request $request): Response
    {
        $data = Validator::make($request->body(), [
            'email' => 'required|email',
            'password' => 'required|string',
        ])->validate();

        $account = $this->findByEmail(strtolower(trim($data['email'])));

        if ($account === null || !password_verify($data['password'], (string) ($account['password'] ?? ''))) {
            throw HttpException::unauthorized('Invalid credentials');
        }

        return $this->tokenResponse($account, 200);
    }

    public function me(Request $request): Response
    {
        return Response::json(self::publicUser($this->account($request)));
    }

    /** The account behind the request's Bearer token; 401 otherwise. */
    private function account(Request $request): array
    {
        $token = $request->bearerToken();

        if ($token === null) {
            throw HttpException::unauthorized('Unauthenticated: a Bearer token is required.');
        }

        $claims = Jwt::verify($token);

        if ($claims === null || !isset($claims['sub']) || !is_scalar($claims['sub'])) {
            throw HttpException::unauthorized('Invalid or expired token.');
        }

        $account = $this->storage->find(self::ACCOUNTS, (string) $claims['sub']);

        if ($account === null) {
            throw HttpException::unauthorized('Invalid or expired token.');
        }

        return $account;
    }

    private function tokenResponse(array $account, int $status): Response
    {
        $ttl = max(60, (int) Config::get('app.token_ttl', 3600));

        return Response::json([
            'token' => Jwt::issue([
                'sub' => $account['id'],
                'email' => $account['email'] ?? null,
                'role' => $account['role'] ?? 'user',
            ], $ttl),
            'token_type' => 'Bearer',
            'expires_in' => $ttl,
            'user' => self::publicUser($account),
        ], $status);
    }

    private function findByEmail(string $email): ?array
    {
        $matches = $this->storage->where(self::ACCOUNTS, static function (array $account) use ($email): bool {
            return is_string($account['email'] ?? null) && strcasecmp($account['email'], $email) === 0;
        });

        return $matches[0] ?? null;
    }

    /** Everything except the password hash. */
    private static function publicUser(array $account): array
    {
        return [
            'id' => $account['id'] ?? null,
            'name' => $account['name'] ?? null,
            'email' => $account['email'] ?? null,
            'username' => $account['username'] ?? null,
            'role' => $account['role'] ?? 'user',
            'createdAt' => $account['createdAt'] ?? null,
        ];
    }

    private static function usernameFromEmail(string $email): string
    {
        $localPart = strtolower(strtok($email, '@') ?: 'user');
        $username = preg_replace('/[^a-z0-9_.-]+/', '_', $localPart) ?? 'user';

        return $username !== '' ? $username : 'user';
    }
}
