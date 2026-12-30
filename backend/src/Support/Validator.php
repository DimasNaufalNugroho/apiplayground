<?php

declare(strict_types=1);

namespace App\Support;

use App\Core\Http\ValidationException;

/**
 * Tiny declarative validator.
 *
 *   $data = Validator::make($input, [
 *       'email'  => 'required|email',
 *       'amount' => 'required|numeric|min:0.01',
 *       'role'   => 'nullable|in:admin,user',
 *   ])->validate();   // validated fields, or ValidationException (422)
 *
 * Rules are pipe-separated and parameters follow a colon: min:2, between:1,60, in:a,b,c
 *
 * Available rules:
 *   required | nullable | sometimes | string | email | url | numeric | integer | boolean
 *   array | json | alpha_dash | alpha_num | min:N | max:N | between:N,M | in:a,b,c
 *
 * Behaviour:
 *  - Fields without rules are ignored; validated() only returns fields that have rules and are present.
 *  - Absent fields are skipped unless they are "required".
 *  - null is accepted only for "nullable" (or "required" + absent) fields.
 *  - min/max compare numbers numerically, strings by length and arrays by count.
 *  - Each field reports at most one message (the first failing rule).
 */
final class Validator
{
    /**
     * @param array<string, mixed> $data  Input to validate (e.g. the request body).
     * @param array<string, string> $rules Field name => rule string.
     */
    public function __construct(
        private readonly array $data,
        private readonly array $rules,
    ) {
    }

    /** @param array<string, mixed> $data @param array<string, string> $rules */
    public static function make(array $data, array $rules): self
    {
        return new self($data, $rules);
    }

    /**
     * Returns the validated fields or throws ValidationException (422).
     *
     * @return array<string, mixed>
     * @throws ValidationException
     */
    public function validate(): array
    {
        $errors = $this->errors();

        if ($errors !== []) {
            throw new ValidationException($errors);
        }

        return $this->validated();
    }

    public function fails(): bool
    {
        return $this->errors() !== [];
    }

    /**
     * Field name => list of error messages (one per failing field).
     *
     * @return array<string, list<string>>
     */
    public function errors(): array
    {
        $errors = [];

        foreach ($this->rules as $field => $ruleString) {
            $rules = self::parseRules($ruleString);
            $label = self::label($field);

            if (!array_key_exists($field, $this->data)) {
                if (isset($rules['required'])) {
                    $errors[$field][] = 'The ' . $label . ' field is required.';
                }

                continue;
            }

            $value = $this->data[$field];

            if ($value === null) {
                if (isset($rules['required'])) {
                    $errors[$field][] = 'The ' . $label . ' field is required.';
                } elseif (!isset($rules['nullable'])) {
                    $errors[$field][] = 'The ' . $label . ' field must not be null.';
                }

                continue;
            }

            if (isset($rules['required']) && self::isEmpty($value)) {
                $errors[$field][] = 'The ' . $label . ' field is required.';

                continue;
            }

            foreach ($rules as $rule => $params) {
                if (in_array($rule, ['required', 'nullable', 'sometimes'], true)) {
                    continue;
                }

                $result = self::check($rule, $params, $value, $label);

                if ($result !== true) {
                    $errors[$field][] = $result;

                    break;
                }
            }
        }

        return $errors;
    }

    /**
     * The fields that have rules and are present in the input (not necessarily valid).
     *
     * @return array<string, mixed>
     */
    public function validated(): array
    {
        $validated = [];

        foreach (array_keys($this->rules) as $field) {
            if (array_key_exists($field, $this->data)) {
                $validated[$field] = $this->data[$field];
            }
        }

        return $validated;
    }

    /** @return array<string, list<string>> rule name => parameters */
    private static function parseRules(string $ruleString): array
    {
        $rules = [];

        foreach (explode('|', $ruleString) as $segment) {
            $segment = trim($segment);

            if ($segment === '') {
                continue;
            }

            $params = [];
            $name = $segment;

            if (strpos($segment, ':') !== false) {
                [$name, $paramString] = explode(':', $segment, 2);
                $params = explode(',', $paramString);
            }

            $rules[$name] = $params;
        }

        return $rules;
    }

    /** @param list<string> $params */
    private static function check(string $rule, array $params, mixed $value, string $label): bool|string
    {
        $field = 'The ' . $label . ' field';

        switch ($rule) {
            case 'string':
                return is_string($value) ? true : $field . ' must be a string.';

            case 'email':
                return is_string($value) && filter_var($value, FILTER_VALIDATE_EMAIL) !== false
                    ? true
                    : $field . ' must be a valid email address.';

            case 'url':
                return is_string($value) && self::isHttpUrl($value) ? true : $field . ' must be a valid http(s) URL.';

            case 'numeric':
                return is_int($value) || is_float($value) || (is_string($value) && is_numeric($value))
                    ? true
                    : $field . ' must be a number.';

            case 'integer':
                return is_int($value) || (is_string($value) && preg_match('/^-?\d+$/', $value) === 1)
                    ? true
                    : $field . ' must be an integer.';

            case 'boolean':
                return is_bool($value) || in_array($value, [0, 1, '0', '1', 'true', 'false'], true)
                    ? true
                    : $field . ' must be a boolean.';

            case 'array':
                return is_array($value) ? true : $field . ' must be an array.';

            case 'json':
                if (!is_string($value) || $value === '') {
                    return $field . ' must be a JSON string.';
                }

                json_decode($value);

                return json_last_error() === JSON_ERROR_NONE ? true : $field . ' must be valid JSON.';

            case 'alpha_dash':
                return is_string($value) && preg_match('/^[A-Za-z0-9_-]+$/', $value) === 1
                    ? true
                    : $field . ' may only contain letters, numbers, dashes and underscores.';

            case 'alpha_num':
                return is_string($value) && preg_match('/^[A-Za-z0-9]+$/', $value) === 1
                    ? true
                    : $field . ' may only contain letters and numbers.';

            case 'min':
                return self::compare($value, (float) ($params[0] ?? '0'), 'min', $field, $params[0] ?? '0');

            case 'max':
                return self::compare($value, (float) ($params[0] ?? '0'), 'max', $field, $params[0] ?? '0');

            case 'between':
                $lower = self::compare($value, (float) ($params[0] ?? '0'), 'min', $field, $params[0] ?? '0');

                if ($lower !== true) {
                    return $lower;
                }

                return self::compare($value, (float) ($params[1] ?? '0'), 'max', $field, $params[1] ?? '0');

            case 'in':
                $allowed = array_map('strval', $params);

                return is_scalar($value) && in_array((string) $value, $allowed, true)
                    ? true
                    : $field . ' must be one of: ' . implode(', ', $allowed) . '.';

            default:
                throw new \InvalidArgumentException('Unknown validation rule [' . $rule . '].');
        }
    }

    /**
     * min/max comparison: numbers numerically, strings by length, arrays by count.
     *
     * @param string $bound "min" or "max"
     * @param string $limit Original limit text, used in messages.
     */
    private static function compare(mixed $value, float $limit, string $bound, string $field, string $limitText): bool|string
    {
        $isMin = $bound === 'min';

        if (is_int($value) || is_float($value) || (is_string($value) && is_numeric($value))) {
            $ok = $isMin ? (float) $value >= $limit : (float) $value <= $limit;

            return $ok ? true : $field . ($isMin ? ' must be at least ' : ' must be at most ') . $limitText . '.';
        }

        if (is_string($value)) {
            $ok = $isMin ? strlen($value) >= $limit : strlen($value) <= $limit;

            return $ok ? true : $field . ($isMin ? ' must be at least ' : ' must not exceed ') . (int) $limit . ' characters.';
        }

        if (is_array($value)) {
            $ok = $isMin ? count($value) >= $limit : count($value) <= $limit;

            return $ok ? true : $field . ($isMin ? ' must have at least ' : ' must not have more than ') . (int) $limit . ' items.';
        }

        return $field . ' has an invalid type.';
    }

    private static function isEmpty(mixed $value): bool
    {
        if (is_string($value)) {
            return trim($value) === '';
        }

        return is_array($value) && $value === [];
    }

    private static function isHttpUrl(string $value): bool
    {
        if ($value === '' || preg_match('/[\x00-\x20\x7f]/', $value) === 1) {
            return false;
        }

        $parts = parse_url($value);

        if (!is_array($parts)) {
            return false;
        }

        $scheme = strtolower((string) ($parts['scheme'] ?? ''));

        return in_array($scheme, ['http', 'https'], true) && (string) ($parts['host'] ?? '') !== '';
    }

    /** Human readable field label: "email" -> "email", "api_key" -> "api key". */
    private static function label(string $field): string
    {
        return str_replace('_', ' ', $field);
    }
}
