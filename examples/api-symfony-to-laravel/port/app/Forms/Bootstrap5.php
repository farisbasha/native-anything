<?php

namespace App\Forms;

/**
 * What Symfony's form theme `bootstrap_5_layout.html.twig` (plus the original's templates/form/fields.html.twig) writes, as
 * strings: the attribute order, the 13 spaces the theme leaves before `id` on an invalid field, the help and error elements and
 * the ARIA attributes that only `form_row` adds. Checked against the original's HTML, field type by field type.
 */
final class Bootstrap5
{
    public static function row(Form $form, string $key): string
    {
        $f = $form->f($key);
        $describedBy = array_merge($f->help ? [$f->id.'_help'] : [], array_map(fn ($i) => $f->id.'_error'.($i + 1), array_keys($f->errors)));
        $aria = [];
        if ($describedBy) {
            $aria['aria-describedby'] = implode(' ', $describedBy);
        }
        if ($f->errors) {
            $aria['aria-invalid'] = 'true';
        }
        $label = self::label($f);
        $help = self::help($f);
        $errors = self::errors($f);

        return match ($f->type) {
            'datetime' => '<div class="mb-3">'.$label.'    <div class="input-group flatpickr">'."\n        ".self::input($f, $aria)."\n"
                .'        <button class="btn btn-outline-secondary" data-toggle type="button">'.icon('tabler:calendar-month').'</button>'."\n"
                .'        <button class="btn btn-outline-danger" data-clear type="button">'.icon('tabler:trash').'</button>'."\n"
                ."    </div>\n".$help.$errors.'</div>',
            'tags' => '<div class="mb-3">'.$label.'    <div class="input-group">'."\n        ".self::input($f, $aria, self::tagsAttr())."\n"
                .'        <span class="input-group-text">'.icon('tabler:tags').'</span>'."\n"
                ."    </div>\n".$help.$errors.'</div>',
            default => '<div class="mb-3">'.$label.self::widget($f, $aria).$help.$errors.'</div>',
        };
    }

    /** `form_widget(form)`: every row, then the CSRF field, in one element. */
    public static function widgetAll(Form $form): string
    {
        $out = '<div id="'.$form->name.'">';
        foreach (array_keys($form->fields) as $key) {
            $out .= self::row($form, $key);
        }

        return $out.$form->token().'</div>';
    }

    /** `form_widget(field, {attr})` on its own (no ARIA attributes, as in the original's comment form). */
    public static function widget(Field $f, array $aria = [], array $extra = []): string
    {
        if ('textarea' === $f->type) {
            return '<textarea'.self::attrs($f, $aria, $extra).'>'.h($f->value ?? '').'</textarea>';
        }

        return self::input($f, $aria, $extra);
    }

    public static function label(Field $f, ?string $text = null, ?string $class = null): string
    {
        $cls = trim(($class ? $class.' ' : '').'form-label'.($f->required ? ' required' : ''));
        $text = h(t($text ?? $f->label));

        return null !== $class
            ? '<label class="'.$cls.'" for="'.$f->id.'">'.$text.'</label>'
            : '<label for="'.$f->id.'" class="'.$cls.'">'.$text.'</label>';
    }

    public static function help(Field $f): string
    {
        return $f->help ? '<div id="'.$f->id.'_help" class="form-text mb-0 help-text">'.h(t($f->help)).'</div>' : '';
    }

    public static function errors(Field $f): string
    {
        $out = '';
        foreach ($f->errors as $i => $e) {
            $out .= '<div class="invalid-feedback d-block" id="'.$f->id.'_error'.($i + 1).'">'.h($e).'</div>';
        }

        return $out;
    }

    /** `form_errors(form)`: the errors that belong to the whole form (CSRF, a constraint on the object). */
    public static function formErrors(Form $form): string
    {
        $out = '';
        foreach ($form->errors as $i => $e) {
            $out .= '<div class="alert alert-danger d-block" id="'.$form->name.'_error'.($i + 1).'">'.h($e).'</div>';
        }

        return $out;
    }

    private static function input(Field $f, array $aria = [], array $extra = []): string
    {
        $type = match ($f->type) {
            'email' => 'email', 'password' => 'password', default => 'text',
        };

        return '<input type="'.$type.'"'.self::attrs($f, $aria, $extra, 'password' !== $f->type).' />';
    }

    private static function attrs(Field $f, array $aria, array $extra, bool $withValue = false): string
    {
        $a = ['id' => $f->id, 'name' => $f->fullName];
        if ($f->disabled) {
            $a['disabled'] = 'disabled';
        }
        if ($f->required) {
            $a['required'] = 'required';
        }
        foreach ($f->attr as $k => $v) {
            $a[$k] = true === $v ? $k : (string) $v;
        }
        $a += $aria;
        foreach ($extra as $k => $v) {
            $a[$k] = $v;
        }
        $a['class'] = 'form-control'.($f->errors ? ' is-invalid' : '');
        if ($withValue && 'textarea' !== $f->type && null !== $f->value && '' !== $f->value) {
            $a['value'] = $f->value;
        }
        $out = $f->errors ? '             ' : ' ';
        $parts = [];
        foreach ($a as $k => $v) {
            $parts[] = $k.'="'.h($v).'"';
        }

        return $out.implode(' ', $parts);
    }

    private static function tagsAttr(): array
    {
        $names = \App\Models\Tag::query()->orderBy('id')->pluck('name')->all();

        return ['data-toggle' => 'tagsinput', 'data-tags' => json_encode($names)];
    }
}
