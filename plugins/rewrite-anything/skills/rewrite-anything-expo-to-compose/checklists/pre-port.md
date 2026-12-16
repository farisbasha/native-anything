# Pre-port checklist

- [ ] `rwa doctor --platform android` shows no FAIL lines.
- [ ] The original app builds as a Release APK (`expo prebuild -p android`, `assembleRelease`) and installs on the device.
- [ ] `rwa inventory <app> --init` ran; you read `.rewrite-anything/inventory.md` and chose the port order.
- [ ] The Release APK of both apps is debuggable, so the seed hook can use `run-as` (`fixtures.md`).
- [ ] A seed hook writes the same fixture into both apps, if any screen is dynamic.
- [ ] `flats` hold only surface colours, no text colours.
- [ ] You know who else uses the device: it is shared (booking, night mode, font scale).
- [ ] `rwa capture --build` produced a reference for every route you will port.
- [ ] `RNLayout.kt`, `RNText.kt` (and `RNTextInput.kt` for text fields) are copied into the app; screens use `RNView`/`RNText`.
