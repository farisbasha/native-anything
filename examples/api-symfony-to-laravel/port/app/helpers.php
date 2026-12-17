<?php

/*
 * The Twig functions and filters the original's templates use, as PHP functions for the Blade views (one per Twig name, so a
 * template can be translated line by line). Each says which Twig/Symfony feature it replaces.
 */

use App\Security\Csrf;
use App\Security\Security;
use App\Support\Context;
use App\Support\Icons;
use App\Support\ImportMap;
use App\Support\Routes;
use App\Support\Translations;

/** `{{ 'id'|trans(params, domain) }}` */
function t(string $id, array $params = [], string $domain = 'messages', ?string $locale = null): string
{
    return Translations::trans($id, $params, $domain, $locale);
}

/** `path(name, params)`: the URL path the original generates for a route name (extra parameters become the query string). */
function path(string $name, array $params = []): string
{
    return Routes::generate($name, $params);
}

/** `url(name, params)`: the absolute URL, from the request's scheme and host. */
function url_abs(string $name, array $params = []): string
{
    return request()->getSchemeAndHttpHost().Routes::generate($name, $params);
}

/** `<twig:ux:icon name="..." .../>` */
function icon(string $name, array $attributes = []): string
{
    return Icons::render($name, $attributes);
}

/** `importmap(entrypoints)` */
function importmap(array|string $entryPoints): string
{
    return ImportMap::render((array) $entryPoints);
}

/** `|format_datetime(dateFormat, timeFormat, pattern, timezone)` of twig/intl-extra, in the request's locale. */
function format_datetime(\DateTimeInterface|string $date, string $dateFormat = 'medium', string $timeFormat = 'medium', string $pattern = '', string $timezone = 'UTC'): string
{
    $formats = ['none' => \IntlDateFormatter::NONE, 'short' => \IntlDateFormatter::SHORT, 'medium' => \IntlDateFormatter::MEDIUM, 'long' => \IntlDateFormatter::LONG, 'full' => \IntlDateFormatter::FULL];
    $date = is_string($date) ? new \DateTimeImmutable($date, new \DateTimeZone($timezone)) : $date;
    $f = \IntlDateFormatter::create(app()->getLocale(), $formats[$dateFormat], $formats[$timeFormat], $timezone, \IntlDateFormatter::GREGORIAN, $pattern);

    return (string) $f->format($date->setTimezone(new \DateTimeZone($timezone)));
}

/** `|markdown_to_html|sanitize_html`: CommonMark with the default options, then the "default" HTML sanitizer (safe elements). */
function markdown_html(?string $body): string
{
    $body = (string) $body;
    // twig/markdown-extra removes the leading indentation of the first line from every line first
    if ($white = substr($body, 0, strspn($body, " \t\r\n\0\x0B"))) {
        $body = preg_replace("{^{$white}}m", '', $body);
    }
    static $converter = null;
    static $sanitizer = null;
    $converter ??= new \League\CommonMark\CommonMarkConverter();
    $sanitizer ??= new \Symfony\Component\HtmlSanitizer\HtmlSanitizer(
        (new \Symfony\Component\HtmlSanitizer\HtmlSanitizerConfig())->allowSafeElements()
    );

    return $sanitizer->sanitize((string) $converter->convert($body));
}

/** `is_granted(attribute, subject)` in a template (reads the security token: the response becomes private). */
function is_granted(string $attribute, mixed $subject = null): bool
{
    return Security::isGranted($attribute, $subject);
}

/** `app.user` in a template. */
function app_user(): ?\App\Models\User
{
    return Security::user();
}

/** `csrf_token(id)` */
function csrf_token_for(string $id): string
{
    return Csrf::token($id);
}

/** `app.flashes`: all flash messages by type, removed once read. Only looked at when the request came with a session cookie. */
function app_flashes(): array
{
    if (! request()->hasSession()) {
        return []; // a routing error: the session middleware did not run
    }
    $session = request()->session();
    Context::get()->sessionUsed = true;
    $all = $session->get('_flashes', []);
    if ($all) {
        $session->forget('_flashes');
    }

    return $all;
}

/** `$this->addFlash(type, message)` */
function add_flash(string $type, string $message): void
{
    $flashes = request()->session()->get('_flashes', []);
    $flashes[$type][] = $message;
    request()->session()->put('_flashes', $flashes);
    Context::get()->sessionUsed = true;
}

/** `locales()` of src/Twig/AppExtension.php: code and native name of every enabled locale. */
function locales(): array
{
    return array_map(fn (string $c) => ['code' => $c, 'name' => \Locale::getDisplayName($c, $c)], config('demo.locales'));
}

/** `is_rtl(locale)` of src/Twig/AppExtension.php; without an argument it checks the DEFAULT locale (as the original does). */
function is_rtl(?string $locale = null): bool
{
    return in_array($locale ?? 'en', ['ar', 'fa', 'he', 'ur', 'ps', 'sd'], true);
}

/** Twig's `|capitalize`: first character upper case, the rest lower case (multibyte). */
function capitalize(string $s): string
{
    return mb_strtoupper(mb_substr($s, 0, 1)).mb_strtolower(mb_substr($s, 1));
}

/** `{{ x }}`: Twig's HTML escaping (htmlspecialchars with ENT_QUOTES | ENT_SUBSTITUTE). */
function h(mixed $v): string
{
    return htmlspecialchars((string) $v, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}

/**
 * `show_source_code(_self)` of src/Twig/SourceCodeExtension.php: the "Show code" panel with the source of the controller
 * method and of the template that rendered the page. The port shows ITS source (the Laravel controller and the Blade view);
 * this is the one declared difference of the proof (PREREG.md), masked on both sides by normalisers/source-code.mjs.
 */
function show_source_code(): string
{
    $ctx = Context::get();
    $controller = null;
    $action = request()->route()?->getActionName();
    if ($ctx->controllerRan && $action && str_contains($action, '@')) {
        [$class, $method] = explode('@', $action);
        $m = new \ReflectionMethod($class, $method);
        $lines = array_slice(file($m->getFileName()), $m->getStartLine() - 1, $m->getEndLine() - $m->getStartLine() + 1);
        $controller = ['link' => source_link($m->getFileName(), $m->getStartLine()), 'source_code' => source_unindent(implode('', $lines))];
    }
    $file = $ctx->view ? view()->getFinder()->find($ctx->view) : null;
    $template = ['link' => $file ? source_link($file, 1) : '', 'source_code' => $file ? (string) file_get_contents($file) : ''];

    return view('debug.source_code', ['controller' => $controller, 'template' => $template])->render();
}

function source_link(string $file, int $line): string
{
    $rel = ltrim(str_replace(base_path(), '', $file), '/');

    return '<a href="file://'.h($file).'#L'.$line.'" title="Click to open this file" class="file_link">'.h($rel).'</a> at line '.$line;
}

function source_unindent(string $code): string
{
    $lines = explode("\n", $code);
    $indent = min(array_map(fn ($l) => strlen($l) - strlen(ltrim($l)), array_filter($lines, fn ($l) => '' !== trim($l))) ?: [0]);

    return implode("\n", array_map(fn ($l) => substr($l, $indent), $lines));
}
