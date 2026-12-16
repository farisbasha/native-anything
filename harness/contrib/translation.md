# Card: translation

Translate a docs page. Paths and checks: type `translation` in `harness/contrib/types.yaml`. Then read
`harness/contrib/pull-request.md`.

## contrib.translation.01 Read the translation guide
- when: type=translation, step=understand
- level: must
- check: review

Read `docs/i18n/README.md`. English is the source; a translation is a copy in `docs/i18n/<lang>/`.
Do:    name the source commit at the top of the page.
Don't: translate a page that is not in English first.
Why:   readers must see how old the translation is.

## contrib.translation.02 One language per pull request
- when: type=translation, step=implement
- level: must
- check: rwa pr ready

Touch only `docs/i18n/<lang>/` of one language.
Do:    one pull request per language.
Don't: fix the English page in the same pull request.
Why:   the English fix is a `docs` change with its own review.

## contrib.translation.03 Keep commands, paths and numbers unchanged
- when: type=translation, step=implement
- level: must
- check: review

Translate prose. Leave commands, file paths, flags, ids and numbers exactly as in the source.
Do:    translate the sentence around `rwa docs check`.
Don't: translate a flag name or a file name.
Why:   readers copy commands; a translated one does not run.

## contrib.translation.04 Run the checks
- when: type=translation, step=submit
- level: must
- check: rwa pr ready

Run `rwa docs check`, then `rwa pr ready`.
Do:    fix every link it reports.
Don't: link a page that exists only in English without saying so.
Why:   a broken link in a translation is still broken.
