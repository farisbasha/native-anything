---
type: feature
---
**Driftnote ports:** SwiftUI Notes now passes (the diff was the floating button's shadow falling on its fill; the
shadow belongs on the circle only). The Compose port reaches 6 of 7 screens on the hosted emulator (trash is close)
after the text rules were matched to the original app's React Native version: no linear text and named-family
font weights as in React Native 0.81 (`RNTextRules`, `fontFamily`; defaults keep Streakly unchanged), float dp
layout, unsnapped list cards and an exact-width border stroke. `android-proof.yml` caches the original APK per
Android package. Pack rules text.10 to text.14 (expo-to-compose) and box.12 (expo-to-swiftui) record the evidence.
