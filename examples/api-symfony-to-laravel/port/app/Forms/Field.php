<?php

namespace App\Forms;

/** One form field: what Symfony's form view variables held (id, full name, label, help, attributes, value, errors). */
final class Field
{
    /** @var list<string> */
    public array $errors = [];

    /**
     * @param array<string, string|int|bool> $attr attributes from the form type's options, in the original's order
     */
    public function __construct(
        public string $id,
        public string $fullName,
        public string $type = 'text',
        public ?string $label = null,
        public bool $required = true,
        public bool $disabled = false,
        public array $attr = [],
        public ?string $help = null,
        public ?string $value = null,
    ) {
    }
}
