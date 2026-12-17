<?php

namespace App\Models;

/** The form values of a model whose rows the page does not read (Mdl_client_custom::prep_form() with no custom field) */
final class FormValues
{
    public array $form_values = [];

    public function form_value($key, $escape = false)
    {
        $value = $this->form_values[$key] ?? '';

        return $escape ? htmlspecialchars($value) : $value;
    }
}
