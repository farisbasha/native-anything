# Colours under a blurring backdrop, and corners: does the original vary?

17 Dec 2026, for the judge change in [expo-run-frames.md](expo-run-frames.md). A comparison may compare less only where the original itself varies.

## Colours under a blurring backdrop

The seventh registration stopped comparing colours sampled from the screenshot under a `backdrop-filter` (the blur alone moved them by up to
dE 21 against the same page without it). That measured blur against no blur, not the original against itself. Measured now: the original's two
captures of the seventh sample's run (50015560229, web-a and web-b, headless Chrome on the hosted runner), every item sampled from its screenshot
as the check does (`sampleStyles`), text and background colour.

```
node scripts/trust/expo-blur-noise.mjs dist <artifact of run 50015560229>
analytics: sampled colours 132, max dE web-a vs web-b 0.00; under a blurring backdrop 0
dashboard-scrolled: sampled colours 196, max dE web-a vs web-b 0.00; under a blurring backdrop 4
dashboard: sampled colours 196, max dE web-a vs web-b 0.00; under a blurring backdrop 0
menu: sampled colours 236, max dE web-a vs web-b 0.00; under a blurring backdrop 0
project-created: sampled colours 200, max dE web-a vs web-b 0.00; under a blurring backdrop 0
project-detail: sampled colours 224, max dE web-a vs web-b 0.00; under a blurring backdrop 0
project-form-invalid: sampled colours 232, max dE web-a vs web-b 0.00; under a blurring backdrop 104
projects-no-match: sampled colours 56, max dE web-a vs web-b 0.00; under a blurring backdrop 0
projects: sampled colours 176, max dE web-a vs web-b 0.00; under a blurring backdrop 0
reset-confirm: sampled colours 78, max dE web-a vs web-b 0.00; under a blurring backdrop 56
settings: sampled colours 60, max dE web-a vs web-b 0.00; under a blurring backdrop 0
task-form-invalid: sampled colours 338, max dE web-a vs web-b 0.00; under a blurring backdrop 88
tasks-scrolled: sampled colours 290, max dE web-a vs web-b 0.00; under a blurring backdrop 6
tasks: sampled colours 290, max dE web-a vs web-b 0.00; under a blurring backdrop 0
under a blurring backdrop: 258 colours, max dE 0.00, above 2.3: 0
```

The original draws them the same every time. A port that does not blur, or puts another scrim there, looks different, and a person sees it.
The skip is reverted. On the seventh sample's recording this adds a `background` finding in three dialog states (expo-run-frames.md): two are
the port's missing blur (dE 18), one is a covered button sampled 23 dp away from where the web's is (the web window, change 4 there).

## Corners

The seventh registration compares corner radii as drawn, `min(radius, half the shorter side)` (Tailwind's `rounded-full` is 33554400 px, a port
writes 9999). The original does not vary here either; the question is whether the comparison loses a difference a person can see.

```
CI=1 node scripts/trust/chrome-radius.mjs dist     (Linux, headless Chromium 158)
radius 12px on a 60 x 24 box: 0 bytes differ from 12px (= half the height)
radius 9999px on a 60 x 24 box: 0 bytes differ from 12px (= half the height)
radius 33554400px on a 60 x 24 box: 0 bytes differ from 12px (= half the height)
radius calc(infinity * 1px) on a 60 x 24 box: 0 bytes differ from 12px (= half the height)
radius 10px on a 60 x 24 box: 392 bytes differ from 12px (= half the height)
```

Every radius above half the shorter side draws the same picture; a smaller one is still compared to 2 dp. Kept.
