<?php

declare(strict_types=1);

namespace App\Core\Http;

/**
 * Validation failure -> HTTP 422.
 *
 * Response body:
 * { "error": { "message": "Validation failed", "details": { "field": ["message", ...] } } }
 */
final class ValidationException extends HttpException
{
    public const MESSAGE = 'Validation failed';

    /**
     * @param array<string, list<string>> $errors Field name => list of error messages for that field.
     * @param string $message Optional override of the top-level message.
     */
    public function __construct(array $errors, string $message = self::MESSAGE)
    {
        parent::__construct(422, $message, $errors);
    }
}
