---
type: feature
---
**Proof ledger: more than one application per pack.** Entries carry an optional `app` slug. `verified` now needs the newest proof of every application to pass (a failing second application is named and demotes the pack; a pass on another application never restores it), `stable` counts one application's runs and the oldest application's age, and the catalog and the site say `proven on N applications`. Packs with one application behave as before. Driftnote is wired as the second application of `expo-to-swiftui` and `expo-to-compose` (pinned source). The Compose pack's layout snippet gains `RNLayoutRules` (float dp layout for React Native 0.81, exact border stroke); the default keeps Streakly unchanged.
