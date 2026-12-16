# The proof loop (Flutter original, Expo port)

```
rwa doctor --platform android   # adb and a device
rwa capture                     # the Flutter original: screenshots + element frames (cached per day)
rwa parity <screen>             # build the Expo app, install, capture, diff (frames when pixels pass)
rwa parity --all                # every screen
rwa report                      # HTML board + parity.gif
rwa shutdown                    # restore night mode, font scale, demo mode
```

Every run is kept in `.rewrite-anything/runs/<screen>/<n>/` (`original.png`, `native.png`, `diff.png`, `result.json`, frames).
The original opens through its deep link (`am start -a VIEW -d <scheme>://<route>`), so the Flutter app needs an intent filter for the
scheme and a router that reads the initial route (go_router does; with plain `Navigator`, handle `onGenerateInitialRoutes`).
The Expo port opens through `--es RwaRoute <route>` or its own deep link (`routeMode` in the config).

## Common failures and fixes

| Symptom | Likely cause |
|---|---|
| Whole screen red, ink near 0 | The reference is a splash or a different screen. `rwa capture --refresh <screen>`. |
| Every frame of the original is missing | The Flutter accessibility tree is off: add `SemanticsBinding.instance.ensureSemantics()` to the scratch copy's `main()`. |
| The original opens the home screen for every route | The deep link reaches the activity but the router ignores it; check the intent filter and `onGenerateInitialRoutes` / `go_router` config. |
| Seed fails with `run-as: package not debuggable` | Make the Flutter manifest debuggable (`fixtures.md`). |
| `MISS` on a card or row | The Dart `Semantics` label is the reference: give the RN `Pressable` the same `accessibilityLabel`. |
| Every frame row `OFF` by 1 to 3 dp, growing down the page | Fractional layout in Flutter against pixel snapping in RN (`layout-rules.md`). |
| "screen did not settle" | A looping animation (a `CircularProgressIndicator`, a Lottie): mask or stop it in both apps. |
