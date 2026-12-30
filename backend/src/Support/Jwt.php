<?php

declare(strict_types=1);

namespace App\Support;

use App\Config\Config;

/**
 * Minimal HMAC-SHA256 signed token (JWT compatible, alg "HS256").
 *
 *   $token   = Jwt::issue(['sub' => 1, 'email' => '...'], 3600);
 *   $claims  = Jwt::verify($token);        // claims array, or null when invalid/expired
 *
 * The signing secret comes from the APP_KEY environment variable. When APP_KEY
 * is empty, a random 256-bit secret is generated once and stored in
 * storage/data/.app_key, so tokens keep working across requests without any setup.
 *
 * Only symmetric HS256 is implemented; tokens announcing any other algorithm are
 * rejected, which closes the classic "alg: none" attack.
 */
final class Jwt
{
    private const ALGORITHM = 'HS256';

    private static ?string $secret = null;

    /** @param array<string, mixed> $claims Custom claims; iat, exp and jti are added. */
    public static function issue(array $claims, int $ttl = 3600): string
    {
        $now = time();
        $payload = array_merge($claims, [
            'iat' => $now,
            'exp' => $now + $ttl,
            'jti' => bin2hex(random_bytes(8)),
        ]);

        $signingInput = self::encode(['typ' => 'JWT', 'alg' => self::ALGORITHM]) . '.' . self::encode($payload);

        return $signingInput . '.' . self::base64url(hash_hmac('sha256', $signingInput, self::secret(), true));
    }

    /** @return array<string, mixed>|null The claims, or null when the token is malformed, tampered with or expired. */
    public static function verify(string $token): ?array
    {
        $parts = explode('.', $token);

        if (count($parts) !== 3) {
            return null;
        }

        [$headerB64, $payloadB64, $signatureB64] = $parts;

        $headerJson = self::base64urlDecode($headerB64);
        $header = is_string($headerJson) ? json_decode($headerJson, true) : null;

        if (!is_array($header) || ($header['alg'] ?? '') !== self::ALGORITHM) {
            return null;
        }

        $signature = self::base64urlDecode($signatureB64);

        if (!is_string($signature)) {
            return null;
        }

        $expected = hash_hmac('sha256', $headerB64 . '.' . $payloadB64, self::secret(), true);

        if (!hash_equals($expected, $signature)) {
            return null;
        }

        $payloadJson = self::base64urlDecode($payloadB64);
        $payload = is_string($payloadJson) ? json_decode($payloadJson, true) : null;

        if (!is_array($payload)) {
            return null;
        }

        if (isset($payload['exp']) && (!is_numeric($payload['exp']) || (int) $payload['exp'] < time())) {
            return null;
        }

        return $payload;
    }

    private static function secret(): string
    {
        if (self::$secret === null) {
            $configured = Config::get('app.key');
            $configured = is_string($configured) ? trim($configured) : '';

            self::$secret = $configured !== '' ? $configured : self::generatedSecret();
        }

        return self::$secret;
    }

    /** Per-installation secret, created once under storage/data/.app_key (guarded by an exclusive lock). */
    private static function generatedSecret(): string
    {
        $file = rtrim((string) Config::get('storage.data_path'), '/\\') . '/.app_key';
        $directory = dirname($file);

        if (!is_dir($directory) && !@mkdir($directory, 0775, true) && !is_dir($directory)) {
            throw new \RuntimeException('Unable to create the storage/data directory for the application key.');
        }

        $handle = fopen($file, 'c+');

        if ($handle === false) {
            throw new \RuntimeException('Unable to open the application key file.');
        }

        try {
            if (!flock($handle, LOCK_EX)) {
                throw new \RuntimeException('Unable to lock the application key file.');
            }

            $existing = trim((string) stream_get_contents($handle));

            if ($existing !== '') {
                return $existing;
            }

            $key = bin2hex(random_bytes(32));

            ftruncate($handle, 0);
            rewind($handle);
            fwrite($handle, $key);
            fflush($handle);

            return $key;
        } finally {
            flock($handle, LOCK_UN);
            fclose($handle);
        }
    }

    /** @param array<string, mixed> $value */
    private static function encode(array $value): string
    {
        return self::base64url((string) json_encode($value, JSON_UNESCAPED_SLASHES));
    }

    private static function base64url(string $binary): string
    {
        return rtrim(strtr(base64_encode($binary), '+/', '-_'), '=');
    }

    private static function base64urlDecode(string $text): ?string
    {
        if ($text === '' || preg_match('/^[A-Za-z0-9_-]*$/', $text) !== 1) {
            return null;
        }

        $decoded = base64_decode(strtr($text, '-_', '+/') . str_repeat('=', (4 - strlen($text) % 4) % 4), true);

        return $decoded === false ? null : $decoded;
    }
}
