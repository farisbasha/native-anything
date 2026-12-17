<?php

namespace App\Support;

/**
 * The part of Zod 3 the original's actions use, with Zod's own messages. `validatedAction` answers
 * `{ error: result.error.errors[0].message }`: only the FIRST issue, fields in schema order, checks in the order written.
 * Laravel's validator words and orders its messages differently, so it is not used for these forms.
 *
 * A schema is [field => [check, ...]], a check one of:
 *   ['string'] ['number'] ['optional'] ['email', ?msg] ['min', n, ?msg] ['max', n, ?msg] ['enum', [values]]
 */
final class Zod
{
    /** @return array{0: ?string, 1: array} [first error message or null, parsed data] */
    public static function parse(array $schema, array $input): array
    {
        $data = [];
        foreach ($schema as $field => $checks) {
            $present = array_key_exists($field, $input);
            $value = $present ? $input[$field] : null;
            $optional = in_array(['optional'], $checks, true);
            if (! $present) {
                if ($optional) {
                    continue;
                }

                return ['Required', $data];
            }
            $issues = [];
            foreach ($checks as $c) {
                switch ($c[0]) {
                    case 'string':
                        if (! is_string($value)) {
                            return ['Expected string, received '.self::type($value), $data];
                        }
                        break;
                    case 'number':
                        if (! is_int($value) && ! is_float($value)) {
                            return ['Expected number, received '.self::type($value), $data];
                        }
                        break;
                    case 'enum':
                        if (! in_array($value, $c[1], true)) {
                            $expected = implode(' | ', array_map(fn ($v) => "'$v'", $c[1]));

                            return ["Invalid enum value. Expected $expected, received '".$value."'", $data];
                        }
                        break;
                    case 'email':
                        if (! self::isEmail((string) $value)) {
                            $issues[] = $c[1] ?? 'Invalid email';
                        }
                        break;
                    case 'min':
                        if (mb_strlen((string) $value) < $c[1]) {
                            $issues[] = $c[2] ?? "String must contain at least {$c[1]} character(s)";
                        }
                        break;
                    case 'max':
                        if (mb_strlen((string) $value) > $c[1]) {
                            $issues[] = $c[2] ?? "String must contain at most {$c[1]} character(s)";
                        }
                        break;
                }
            }
            if ($issues) {
                return [$issues[0], $data];
            }
            $data[$field] = $value;
        }

        return [null, $data];
    }

    private static function type(mixed $v): string
    {
        return match (true) {
            is_string($v) => 'string',
            is_int($v), is_float($v) => 'number',
            is_null($v) => 'null',
            is_array($v) => 'array',
            default => 'object',
        };
    }

    /** Zod 3.24's email pattern (`emailRegex`). */
    private static function isEmail(string $s): bool
    {
        return (bool) preg_match("/^(?!\\.)(?!.*\\.\\.)([A-Z0-9_'+\\-\\.]*)[A-Z0-9_+\\-]@([A-Z0-9][A-Z0-9\\-]*\\.)+[A-Z]{2,}$/i", $s);
    }
}
