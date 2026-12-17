# The proof loop

```
rwa doctor --platform android   # adb and a device
rwa prove <screen> --no-build  # install the downloaded CI APK, capture, diff (frames when pixels pass)
rwa prove <screen> --frames    # always read element frames
rwa prove --all                # every screen, one build
rwa capture --refresh           # recapture the original screens
rwa report                      # HTML board + proof.gif
rwa shutdown                    # restore night mode, font scale, demo mode
```

Every run is kept in `.rewrite-anything/runs/<screen>/<n>/`: `original.png`, `native.png`, `diff.png`
(red = counted, yellow = anti-aliasing, not counted), `result.json`, `native-elements.json`
and `frames.txt` when frames were read. Look at the diff image when the numbers are not enough.

`rwa` prepares the device before the first capture: light or dark mode (`cmd uimode night`), font
scale 1.0, and status-bar demo mode (clock 9:41, full signal, full battery, no notification icons). The
values it found are saved in `.rewrite-anything/device-state.json`; `rwa shutdown` restores them. If a run
crashes, run `rwa shutdown` before you use the device for anything else.

## What a capture does

1. `am force-stop` both apps, then a cold start: the original through `am start -a VIEW -d <scheme>://<route> <package>`,
   the Flutter app through `am start -n <launcher activity> --es RwaRoute <route>` (`MainActivity.getInitialRoute` in `snippets/MainActivity.kt` hands it to the Navigator).
2. `adb exec-out screencap -p` until three consecutive frames are identical and not blank
   (a black launch frame, a one-colour splash or a lock screen never count).
3. `adb exec-out uiautomator dump`: elements with a label (content description, else text), converted to dp.

## Common failures and fixes

| Symptom | Likely cause |
|---|---|
| Whole screen red, ink near 0 | The reference is a splash or a different screen. `rwa capture --refresh <screen>`. |
| "screen did not settle" | A looping animation, or the device shows its lock screen. Dismiss the lock screen; mask or switch off the animation in both apps. |
| `adb: no online device` | USB debugging off, RSA prompt not accepted, or the device went offline: `adb kill-server`, replug. |
| Seed fails with `run-as: package not debuggable` | Build the Release APK debuggable (`fixtures.md`). |
| Every Flutter element is `MISS` | The accessibility tree is off: call `SemanticsBinding.instance.ensureSemantics()` in `main()`. |
| The route opens the home screen | `getInitialRoute` is not overridden, or `onGenerateInitialRoutes` builds the whole prefix stack (Flutter splits `/a/b` into `/`, `/a`, `/a/b` by default). |
| `prove` runs `./build.sh` and takes minutes | `build.sh` skips the build when the APK exists; download the CI artifact to `build/app/outputs/flutter-apk/` or use `--no-build`. |
| uiautomator dump fails ("could not get idle state") | A running animation: wait, or stop it for the capture. |
| `MISS` on a card, row or field | RN exposes one element per Pressable, labelled with its child texts joined by ", ". Wrap the tappable in `Semantics(container: true, label: <same text>)` and do NOT exclude its children: RN also lists every child text as its own element, so each `Txt` is its own `Semantics(container: true, label: text, excludeSemantics: true)` leaf (`tap()` and `Txt` in `snippets/rn_text.dart`, `layout-rules.md`). A `MISS` on an inner text means a parent excluded it. |
| `MISS` on every element of the previous page | A transparent-modal stack keeps the page below mounted: `rwa` drops it when an earlier full-screen page covers it; check the dump if it does not. |
| Every frame row `OFF` by 1 to 3 dp, growing down the page | Pixel snapping drift (`layout-rules.md`): RN snaps to whole pixels, Flutter paints fractions. |
