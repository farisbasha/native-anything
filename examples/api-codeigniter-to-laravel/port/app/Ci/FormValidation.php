<?php

namespace App\Ci;

/**
 * CI_Form_validation as the original's models use it: rules from validation_rules() (an entry without "rules" is not a
 * rule), set only on a POST; callbacks run on the model, first, and even on an empty field; "required" next; the other
 * rules (PHP functions such as trim, or valid_email) skip an empty field; a rule that returns a value replaces the field,
 * and the replaced values go back into $_POST after a successful run. Messages come from the language lines
 * (form_validation_<rule>, "{field}" replaced by the label), the first error of each field only, in rule order.
 */
final class FormValidation
{
    private array $fieldData = [];

    private array $errorArray = [];

    private array $errorMessages = [];

    private string $errorPrefix = '<p>';

    private string $errorSuffix = '</p>';

    private object $callbacks;

    public static function instance(object $callbacks): self
    {
        $ci = Ci::get();
        $ci->validation ??= new self;
        $ci->validation->callbacks = $callbacks;

        return $ci->validation;
    }

    public function set_rules(array $rules): self
    {
        if (strtolower($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'post') {
            return $this;
        }
        foreach ($rules as $row) {
            if (! isset($row['field'], $row['rules'])) {
                continue;
            }
            $label = $row['label'] ?? $row['field'];
            $this->fieldData[$row['field']] = [
                'field' => $row['field'],
                'label' => $label === '' ? $row['field'] : $label,
                'rules' => preg_split('/\|(?![^\[]*\])/', $row['rules']),
                'postdata' => null,
            ];
        }

        return $this;
    }

    public function set_message(string $rule, string $message): void
    {
        $this->errorMessages[$rule] = $message;
    }

    public function run(): bool
    {
        if (count($this->fieldData) === 0) {
            return false;
        }
        foreach ($this->fieldData as $field => $row) {
            if (isset($_POST[$field])) {
                $this->fieldData[$field]['postdata'] = $_POST[$field];
            }
        }
        foreach ($this->fieldData as $field => $row) {
            if (! empty($row['rules'])) {
                $this->execute($field, $this->fieldData[$field]['rules'], $this->fieldData[$field]['postdata']);
            }
        }
        if (! empty($this->errorArray)) {
            return false;
        }
        foreach ($this->fieldData as $field => $row) {
            if ($row['postdata'] !== null && isset($_POST[$field])) {
                $_POST[$field] = is_array($row['postdata']) ? null : $row['postdata'];
            }
        }

        return true;
    }

    private function execute(string $field, array $rules, $postdata): void
    {
        foreach ($this->prepareRules($rules) as $rule) {
            $postdata = is_array($this->fieldData[$field]['postdata']) ? null : $this->fieldData[$field]['postdata'];
            $callback = false;
            if (str_starts_with($rule, 'callback_')) {
                $rule = substr($rule, 9);
                $callback = true;
            }
            $param = false;
            if (preg_match('/(.*?)\[(.*)\]/', $rule, $match)) {
                $rule = $match[1];
                $param = $match[2];
            }
            if (($postdata === null || $postdata === '') && ! $callback && ! in_array($rule, ['required', 'isset', 'matches'], true)) {
                continue;
            }
            if ($callback) {
                $result = method_exists($this->callbacks, $rule) ? $this->callbacks->{$rule}($postdata, $param) : false;
                $this->fieldData[$field]['postdata'] = is_bool($result) ? $postdata : $result;
            } elseif (method_exists($this, 'rule_'.$rule)) {
                $result = $this->{'rule_'.$rule}($postdata, $param);
                $this->fieldData[$field]['postdata'] = is_bool($result) ? $postdata : $result;
            } elseif (function_exists($rule)) {
                $result = $param !== false ? $rule($postdata, $param) : $rule($postdata);
                $this->fieldData[$field]['postdata'] = is_bool($result) ? $postdata : $result;
            } else {
                $result = false;
            }
            if ($result === false) {
                $line = $this->errorMessages[$rule] ?? Ci::get()->line('form_validation_'.$rule);
                if ($line === false) {
                    $line = Ci::get()->line('form_validation_error_message_not_set').'('.$rule.')';
                }
                $label = $this->fieldData[$field]['label'];
                $message = str_contains($line, '%s')
                    ? sprintf($line, $label, $param)
                    : str_replace(['{field}', '{param}'], [$label, $param], $line);
                if (! isset($this->errorArray[$field])) {
                    $this->errorArray[$field] = $message;
                }

                return;
            }
        }
    }

    private function prepareRules(array $rules): array
    {
        $new = [];
        $callbacks = [];
        foreach ($rules as $rule) {
            if ($rule === 'required') {
                array_unshift($new, 'required');
            } elseif ($rule === 'isset' && (empty($new) || $new[0] !== 'required')) {
                array_unshift($new, 'isset');
            } elseif (str_starts_with($rule, 'callback_')) {
                $callbacks[] = $rule;
            } else {
                $new[] = $rule;
            }
        }

        return array_merge($callbacks, $new);
    }

    private function rule_required($str): bool
    {
        return is_array($str) ? ! empty($str) : trim((string) $str) !== '';
    }

    private function rule_valid_email($str): bool
    {
        if (function_exists('idn_to_ascii') && preg_match('#\A([^@]+)@(.+)\z#', $str, $matches)) {
            $domain = idn_to_ascii($matches[2], 0, INTL_IDNA_VARIANT_UTS46);
            if ($domain !== false) {
                $str = $matches[1].'@'.$domain;
            }
        }

        return (bool) filter_var($str, FILTER_VALIDATE_EMAIL);
    }

    public function error_string($prefix = '', $suffix = ''): string
    {
        if (count($this->errorArray) === 0) {
            return '';
        }
        $prefix = $prefix === '' ? $this->errorPrefix : $prefix;
        $suffix = $suffix === '' ? $this->errorSuffix : $suffix;
        $str = '';
        foreach ($this->errorArray as $val) {
            if ($val !== '') {
                $str .= $prefix.$val.$suffix."\n";
            }
        }

        return $str;
    }

    public function error($field, $prefix = '', $suffix = ''): string
    {
        if (empty($this->errorArray[$field])) {
            return '';
        }
        $prefix = $prefix === '' ? $this->errorPrefix : $prefix;
        $suffix = $suffix === '' ? $this->errorSuffix : $suffix;

        return $prefix.$this->errorArray[$field].$suffix;
    }
}
