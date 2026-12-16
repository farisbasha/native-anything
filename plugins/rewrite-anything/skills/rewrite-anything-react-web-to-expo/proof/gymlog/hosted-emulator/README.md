# Gymlog on the hosted emulator (first run)

Workflow run `Expo dev-bundle proof (hosted emulator)`, commit of this folder's parent PR: web original captured in headless Chrome
(Roboto, like Android), the unchanged gymlog port as a debug build on an API 34 emulator (1080x2408 at 450 dpi, 384 dp, no cutout),
Metro on the runner, in-app tree source, two captures per side, the frozen checker with default tolerances.

Result: home, workouts, records and lessons pass; workout-detail fails. The failure is the known port fault (the exercise name and its
muscle tag sit on one line where the web wraps them, so the card below is 21 dp too high) and nothing else. No checker change was
needed for this run beyond the ones listed in the PR (see `docs/web-to-expo.md`, "Hosted emulator").

Two environment faults were found and fixed by this run before it counted: the Pixel 6 profile has a camera cutout (top inset 45 dp
instead of 24), and a Linux runner draws the web in DejaVu/Noto (10-20% wider than Roboto). Their effect is in the PR history.
