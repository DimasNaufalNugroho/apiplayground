<?php

declare(strict_types=1);

namespace App\Core\Http;

/**
 * An exception that maps 1:1 to a JSON error response.
 *
 * Throw it from anywhere in the request lifecycle; public/index.php renders it as
 * { "error": { "message": "...", "details"?: ... } } with the given HTTP status.
 * All messages are safe to show to the client, so never include secrets in them.
 */
class HttpException extends \RuntimeException
{
    /**
     * @param int $status HTTP status code (4xx or 5xx).
     * @param array<string, mixed> $details Optional machine-readable details.
     */
    public function __construct(
        private readonly int $status,
        string $message,
        private readonly array $details = [],
    ) {
        parent::__construct($message);
    }

    public function getStatus(): int
    {
        return $this->status;
    }

    /** @return array<string, mixed> */
    public function getDetails(): array
    {
        return $this->details;
    }

    public static function badRequest(string $message, array $details = []): self
    {
        return new self(400, $message, $details);
    }

    public static function unauthorized(string $message = 'Unauthenticated'): self
    {
        return new self(401, $message);
    }

    public static function forbidden(string $message = 'Forbidden'): self
    {
        return new self(403, $message);
    }

    public static function notFound(string $message = 'Resource not found'): self
    {
        return new self(404, $message);
    }

    public static function conflict(string $message = 'Conflict', array $details = []): self
    {
        return new self(409, $message, $details);
    }
}
