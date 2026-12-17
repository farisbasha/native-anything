---
when: phase=port|fix, area=templates
level: must
check: G16
evidence: examples/symfony-demo/PORT-LOG.md
---
# Twig to Blade when the HTML must stay the same

The proof compares pages as text, whitespace included. Blade and Twig differ in what they keep; these rows are what it took to
write the original's HTML byte for byte (Symfony Demo, Twig 3.22 to Laravel 13.48, **calibrated** on that pair).

| id | Twig | Blade | Why |
|---|---|---|---|
| twig.01 | an included template keeps its leading indentation | bind a Blade engine that does not `ltrim` the output (`app/View/KeepWhitespaceEngine.php`), trimming only before a page's doctype | Laravel's PhpEngine left-trims every rendered view: every partial lost 4 to 8 spaces (log 4). |
| twig.02 | an overridden block of the layout never runs | render the layout's default only when the child did not define the section: `@if (array_key_exists('header', $__env->getSections()))@yield('header')@else ... @endif` | Blade executes the default body and throws it away; the homepage read the security token and would have consumed the flash messages (log 5). |
| twig.03 | `{% if x is defined %}`-style "has the child defined it" | `array_key_exists($name, $__env->getSections())`, never `@hasSection` | `@hasSection` means "defined and not empty" (log 5). |
| twig.04 | `{{ parent() }}` followed by a newline keeps it | write one more newline after `@parent` | `@parent` drops the newline after it (log 6). |
| twig.05 | `{# ... #}` and `{% ... %}` drop the newline after them, not the spaces before them | delete a comment together with its newline and keep the spaces in front of it | Inside a loop the leftover indentation adds up: flash messages were 16 spaces short (log 11). |
| twig.06 | `{{ include('x') }}` keeps the newline after it | `{!! view('x', [...])->render() !!}`, not `@include` | `@include` is a directive and drops the newline; an echo keeps it. |
| twig.07 | `{% block title 'X' %}` inline | `@yield('title', 'X')` | Blade ignores a directive glued to a word (`application@show`) (log 3). |
| twig.08 | `<twig:ux:icon name="tabler:home"/>` | an `icon()` helper that reads the same SVG file and writes attributes in the original's order: the file's own, the configured defaults, then the call's; `aria-hidden="true"` unless labelled; children re-serialised as HTML (`<path></path>`) | Each icon is inline markup on every page (`../../../examples/api-symfony-to-laravel/port/app/Support/Icons.php`). |
| twig.09 | `importmap('app')` | write the block from the compiled `public/assets/importmap.json` and `entrypoint.*.json`, in Symfony's order (entrypoints and their eager imports first) | The front end is not ported; its compiled files are (`../../../examples/api-symfony-to-laravel/port/app/Support/ImportMap.php`). |
| twig.10 | a Live Component (`<div {{ attributes }}>`) | keep its wire format: props JSON with an HMAC-SHA256 `@checksum` (application secret, keys sorted), re-render by POST with `data`, and the component id Symfony derived | Its JavaScript and the page HTML depend on all three (`../../../examples/api-symfony-to-laravel/port/app/Http/Controllers/LiveComponentController.php`). |
| twig.11 | `{{ x }}` escaping | `{{ $x }}` (Blade's `e()` escapes the same characters) | Checked on every page of the proof; no difference found. |
