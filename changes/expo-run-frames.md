---
type: fix
---
Web to Expo check: neighbouring texts are joined into one run by the gap between their text frames on both sides (a padded web badge no longer joins its neighbour on the web side only); the web driver reads adjacent text nodes as drawn ("#security", not "# security"); screenshot colours under a blurring backdrop are compared again (the original draws them the same every time); `--device android-emulator-34` and `web.device` in a sample's `ci.json` give the web capture the hosted emulator's app area (384 x 808 dp). Evidence: docs/trust/expo-run-frames.md.
