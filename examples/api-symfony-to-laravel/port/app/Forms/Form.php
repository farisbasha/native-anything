<?php

namespace App\Forms;

use App\Security\Csrf;

/**
 * A submitted or empty form, the part of Symfony's Form component the views and controllers of the original use: named fields,
 * the CSRF field `<name>[_token]` (stateless token id "submit"), global errors and field errors.
 */
final class Form
{
    /** @var array<string, Field> */
    public array $fields = [];
    /** @var list<string> */
    public array $errors = [];
    public bool $submitted = false;

    public function __construct(public string $name)
    {
    }

    public function add(string $key, Field $field): self
    {
        $this->fields[$key] = $field;

        return $this;
    }

    public function f(string $key): Field
    {
        return $this->fields[$key];
    }

    /** Was this form submitted (its name is in the POST body)? Checks the CSRF token, as Symfony does before validation. */
    public function handle(\Illuminate\Http\Request $request): bool
    {
        if (! $request->isMethod('POST') || ! $request->request->has($this->name)) {
            return false;
        }
        $this->submitted = true;
        $data = (array) $request->request->all($this->name);
        if (! Csrf::isValid('submit', isset($data['_token']) ? (string) $data['_token'] : null, $request)) {
            $this->errors[] = t('The CSRF token is invalid. Please try to resubmit the form.', [], 'validators');
        }

        return true;
    }

    /** @param string $key "title" or "newPassword.first" */
    public function input(\Illuminate\Http\Request $request, string $key): ?string
    {
        $v = $request->request->all($this->name);
        foreach (explode('.', $key) as $k) {
            $v = is_array($v) ? ($v[$k] ?? null) : null;
        }

        if (! is_scalar($v)) {
            return null;
        }
        // Symfony trims text input (except passwords) and turns an empty value into null
        $v = (string) $v;
        if (! str_starts_with($key, 'currentPassword') && ! str_starts_with($key, 'newPassword')) {
            $v = (string) preg_replace('/^[\pZ\p{Cc}\p{Cf}]+|[\pZ\p{Cc}\p{Cf}]+$/u', '', $v);
        }

        return '' === $v ? null : $v;
    }

    public function isValid(): bool
    {
        if (! $this->submitted || $this->errors) {
            return false;
        }
        foreach ($this->fields as $f) {
            if ($f->errors) {
                return false;
            }
        }

        return true;
    }

    public function token(): string
    {
        return '<input type="hidden" id="'.$this->name.'__token" name="'.$this->name.'[_token]" data-controller="csrf-protection" value="'.Csrf::token('submit').'" />';
    }
}
