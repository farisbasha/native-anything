---
when: phase=scaffold, mode=app
---
# App mode: scaffold

## app.scaffold.01 Add a route hook to the port
- level: must
- check: G10

The port opens any screen from a launch argument or deep link, the way the original does. Copy the route helper from the pack's `snippets/`.
Do: a router that reads the route at launch and shows that screen with no animation.
Don't: navigate to a screen by tapping through the UI in the capture step.
Why: direct opening makes every capture start from the same state.

## app.scaffold.02 Seed both apps from one script
- level: must
- check: G9

Set `seed` in `rewrite-anything.config.json`. The script writes the same records, with fixed ids and dates relative to today, into both apps' storage. Run `rwa seed`.
Do: write the original's SQLite file and the port's store from one fixture.
Don't: drive the original's UI by hand to create data.
Why: K7; hand-made data differs between runs.

## app.scaffold.03 Port the theme before any screen
- level: should
- check: review

Port colours, spacing, radii and the type scale with the original's constant names. Every screen reads them.

## app.scaffold.04 Capture references and the noise floor
- level: must
- check: G5

Run `rwa capture` for every screen, then `rwa parity --noise-floor --all`.
Do: recapture with `rwa capture --refresh <screen>` when a reference shows a splash screen.
Don't: keep a reference that is not the screen it is named after.
Why: a wrong reference fails every port of that screen.
