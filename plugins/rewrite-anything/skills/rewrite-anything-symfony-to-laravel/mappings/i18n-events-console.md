---
when: phase=port|fix, area=i18n
level: must
check: G16
evidence: examples/symfony-demo/PORT-LOG.md
---
# Translations, events and mail, console commands

| id | Symfony | Laravel | Why |
|---|---|---|---|
| i18n.01 | XLIFF with ICU messages (`messages+intl-icu.*.xlf`) | keep the files; format them with `symfony/translation` (already a Laravel dependency) behind a `t()` helper (`../../../examples/api-symfony-to-laravel/port/app/Support/Translations.php`) | Laravel reads PHP/JSON files and has no ICU MessageFormat; 30 languages use plurals. |
| i18n.02 | the validator, form and security catalogues of the Symfony components | copy them from the original's build next to the application's | Validation and sign-in errors are printed from them. |
| i18n.03 | `Locales::getName(code, code)` | `\Locale::getDisplayName(code, code)` | Same names for all 30 locales (checked locally: PHP intl with ICU 77 against the original's symfony/intl data, 0 of 30 differ). |
| i18n.04 | `format_datetime` (twig/intl-extra) | `IntlDateFormatter::create(locale, date, time, 'UTC', GREGORIAN, pattern)` in the same PHP image | ICU versions differ in spaces (U+202F before AM/PM): run both sides on one ICU. |
| events.01 | an event and its subscriber (`CommentCreatedEvent`) | a Laravel event and listener; the mail with `Mail::html()` | Same recipient, subject and body; the proof's SMTP sink reads them. |
| events.02 | one subscriber per event | register listeners in one place and turn off discovery: \`->withEvents(discover: false)\` | Discovery of \`app/Listeners\` plus \`Event::listen()\` sent every mail twice (log 15). |
| console.01 | `#[AsCommand]` with `SymfonyStyle` output | an artisan command writing through a plain `SymfonyStyle` (`../../../examples/api-symfony-to-laravel/port/app/Console/Commands/SymfonyOutput.php`) | Laravel's `OutputStyle` wraps `[OK]` blocks differently (log 14). |
| console.02 | a failed command: the error block on STDERR, then its usage | render with `Application::renderThrowable()` on the error output, then the synopsis | artisan prints exceptions on STDOUT (log 14). |
