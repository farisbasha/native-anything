# FitPulse: port launch

The porter's launch step (`contrib.pack-app.05`, `port-launch.yml`): the port only, built from commit `93e089c7`, every route
of `flow.json` opened and every state tried as `flow.json` reaches it, on the hosted emulator. No original, no comparison.

**Run `50208670207`** (the last launch; the first, `50191753729` on `a01fd0e5`, gave the same table).

| Route | Opens | Screenshot |
|---|---|---|
| `/` | yes | root.png |
| `/register` | yes | register.png |
| `/exercises` | yes | exercises.png |
| `/session` | yes | session.png |
| `/history` | yes | history.png |
| `/body` | yes | body.png |
| `/challenges` | yes | challenges.png |
| `/settings` | yes | settings.png |

| State | Reached | Screenshot |
|---|---|---|
| login | yes | state-login.png |
| register | yes | state-register.png |
| register-mismatch | no: nothing with "Password"; candidates: Your name | you@example.com | state-register-mismatch.png |
| today | yes | state-today.png |
| menu | yes | state-menu.png |
| exercises | yes | state-exercises.png |
| exercises-chest | yes | state-exercises-chest.png |
| session | yes | state-session.png |
| session-add | yes | state-session-add.png |
| history | yes | state-history.png |
| body | yes | state-body.png |
| challenges | yes | state-challenges.png |
| settings | yes | state-settings.png |

`register-mismatch` is not reached. The launch types only into a field that is on screen; unlike a tap, typing does not
scroll the field into view first (`snippets/capture-android.mjs`, `typeInto`). In the original too, the Password field
is below the first viewport (384 x 808 dp), and the web driver reaches it by its selector. The port keeps the original's
layout. Its keyboard handling (`src/components/KeyboardScroll.tsx`) would bring the next field into view when a soft
keyboard is shown, but the emulator showed none: the page moved only far enough to show the focused Email field. Not
fixed in the port. Fixing it needs a change to the launch and capture harness (scroll before typing, as before tapping),
which only a maintainer can make. See `examples/fitpulse-expo/PORT-LOG.md`, "Where the pack had no rule", point 1.
