# Pre-port checklist

- [ ] `rwa doctor --platform android` shows no FAIL lines.
- [ ] `rwa assess <flutter-app>` and `rwa inventory <flutter-app> --init` ran; you read `.rewrite-anything/inventory.md`, the unmapped plugins and the platform channels.
- [ ] The original builds as a Release APK (`flutter build apk --release --target-platform android-arm64`, in CI: `snippets/flutter-build.yml`) and installs on the device.
- [ ] The scratch copy of the original has the two allowed edits (`snippets/`) and they are listed in `MAPPING.md`.
- [ ] The APK is debuggable, so the seed hook can use `run-as` (`fixtures.md`).
- [ ] A seed hook writes the same fixture into both apps for every dynamic screen.
- [ ] `flats` hold only surface colours, no text colours.
- [ ] Every platform channel has a plan (an Expo module, or dropped on purpose).
- [ ] You know who else uses the device: it is shared (booking, night mode, font scale).
