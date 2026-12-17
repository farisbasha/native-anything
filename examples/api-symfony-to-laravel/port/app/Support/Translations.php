<?php

namespace App\Support;

use Symfony\Component\Translation\Loader\ArrayLoader;
use Symfony\Component\Translation\Translator;

/**
 * The original's translations, unchanged: its XLIFF files with ICU messages (translations/*+intl-icu.*.xlf) and the message
 * catalogues of the Symfony components it uses for validation and security texts (copied from the pinned build into
 * resources/translations at build time). Laravel's own translator reads PHP and JSON files and has no ICU formatter, so the
 * port keeps the catalogues and formats them with symfony/translation, a library Laravel already depends on (same fallbacks:
 * the locale, its parent, then English; same ICU and plural rules).
 */
final class Translations
{
    private static ?Translator $translator = null;

    public static function translator(): Translator
    {
        if (self::$translator) {
            return self::$translator;
        }
        $t = new Translator(config('app.locale', 'en'));
        $t->setFallbackLocales([config('app.fallback_locale', 'en')]);
        $t->addLoader('array', new ArrayLoader());
        foreach (glob(resource_path('translations/*.xlf')) ?: [] as $file) {
            // messages+intl-icu.fr.xlf -> domain "messages+intl-icu", locale "fr"; validators.fr.xlf -> "validators", "fr"
            if (! preg_match('/^([^.~]+)(?:~[^.]*)?\.([A-Za-z_]+)\.xlf$/', basename($file), $m)) {
                continue;
            }
            $t->addResource('array', self::read($file), $m[2], $m[1]);
        }

        return self::$translator = $t;
    }

    public static function trans(string $id, array $parameters = [], string $domain = 'messages', ?string $locale = null): string
    {
        return self::translator()->trans($id, $parameters, $domain, $locale ?? app()->getLocale());
    }

    /** @return array<string, string> source => target (or resname => target), as Symfony's XLIFF 1.2 loader reads them */
    private static function read(string $file): array
    {
        $doc = new \DOMDocument();
        $doc->loadXML((string) file_get_contents($file), LIBXML_NONET);
        $xp = new \DOMXPath($doc);
        $xp->registerNamespace('x', $doc->documentElement->namespaceURI ?? 'urn:oasis:names:tc:xliff:document:1.2');
        $out = [];
        foreach ($xp->query('//x:trans-unit') as $unit) {
            /** @var \DOMElement $unit */
            $source = $xp->query('x:source', $unit)->item(0);
            $target = $xp->query('x:target', $unit)->item(0);
            $key = $unit->getAttribute('resname') ?: ($source?->textContent ?? '');
            if ('' === $key) {
                continue;
            }
            // an untranslated unit (state="needs-translation", target equal to the source) falls back, as in Symfony's loader
            if ($target && 'needs-translation' === $target->getAttribute('state')
                && in_array($target->textContent, [$key, $source?->textContent], true)) {
                continue;
            }
            $out[$key] = $target?->textContent ?? $source?->textContent ?? '';
        }

        return $out;
    }
}
