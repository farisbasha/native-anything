# Pre-port checklist

- [ ] `rwa doctor --platform android` shows no FAIL lines.
- [ ] The original app builds as a Release APK (`expo prebuild -p android`, `assembleRelease`) and installs on the device.
- [ ] `rwa inventory <app> --init` ran; you read `.rewrite-anything/inventory.md` and chose the port order.
- [ ] The Release APK of both apps is debuggable, so the seed hook can use `run-as` (`fixtures.md`).
- [ ] The `flutter-build.yml` workflow is on your default branch (a `workflow_dispatch` workflow cannot be started from a branch that does not have it) and a first build of the empty app produced an APK.
- [ ] Nobody builds Flutter on a machine that is short of disk: the SDK, Gradle caches and the NDK need several GB.
- [ ] A seed hook writes the same fixture into both apps, if any screen is dynamic.
- [ ] `flats` hold only surface colours, no text colours.
- [ ] You know who else uses the device: it is shared (booking, night mode, font scale).
- [ ] `rwa capture --build` produced a reference for every route you will port.
