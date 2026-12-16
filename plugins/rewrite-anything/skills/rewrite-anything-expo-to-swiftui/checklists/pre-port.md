# Pre-port checklist

- [ ] `rwa doctor` shows no FAIL lines.
- [ ] The original app builds for the iOS simulator in Release (`expo prebuild`, `pod install`).
- [ ] `rwa inventory <app> --init` ran; you read `.rewrite-anything/inventory.md` and chose the port order.
- [ ] A seed hook writes the same fixture into both apps (`fixtures.md`), if any screen is dynamic.
- [ ] `flats` hold only surface colours, no text colours.
- [ ] `rwa capture --build` produced a reference for every route you will port.
