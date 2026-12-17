---
when: phase=port|fix, area=forms
level: must
check: G16
evidence: examples/symfony-demo/PORT-LOG.md
---
# Forms and validation

| id | Symfony | Laravel | Why |
|---|---|---|---|
| forms.01 | `bootstrap_5_layout` markup | a renderer that writes the same strings (`../../../examples/api-symfony-to-laravel/port/app/Forms/Bootstrap5.php`): attribute order id, name, disabled, required, type options, ARIA, render options, class, value; 13 spaces before `id` on an invalid field; `aria-describedby`/`aria-invalid` only from `form_row` | The whole page is compared as text. |
| forms.02 | text input is trimmed (except passwords); an empty value becomes null | trim with `[\pZ\p{Cc}\p{Cf}]`, then `'' => null` | NotBlank then fires on spaces as in the original; Length skips null. |
| forms.03 | an invalid CSRF token is a form error, the form answers 422 | add it to the form's errors, before validation | Rendered by `form_errors(form)` where a template calls it, invisible elsewhere. |
| forms.04 | a value that cannot be transformed (a date) is a field error and that field's constraints are skipped | the same | "Please enter a valid date and time." alone. |
| forms.05 | the submitted values are written into the object before validation | assign first, save only when valid | The page header shows the signed-in user's unsaved name on an invalid profile form (log 13). |
| forms.06 | a null into a non-nullable setter during submission is a 500 | throw the same `TypeError` and answer the 500 page | The original answers 500 to a post without a date; do not repair it. |
| forms.07 | invalid submission: the page again with 422 | `response()->view(..., 422)` | Laravel's `validate()` would redirect back with 302. |
| forms.08 | constraint messages come from the validators catalogues | take the original's catalogues and its message ids (`post.too_short_content` with `{ limit }`) | Laravel's `lang/validation.php` texts differ. |
| forms.09 | `RepeatedType`: a mismatch is reported on the first field | the same | "The values do not match." under "New password". |
| forms.10 | `AsciiSlugger` for slugs | `Symfony\Component\String\Slugger\AsciiSlugger` (already in Laravel's vendor) | `Str::slug()` differs on apostrophes and non-ASCII titles. |
| forms.11 | the Email constraint's default (html5) | its pattern (at least one dot in the domain) | `jane@example` is refused; PHP's `FILTER_VALIDATE_EMAIL` accepts it. |
