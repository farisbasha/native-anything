---
type: feature
---
`expo-to-compose` pack: three Kotlin helpers close the pixel-grid gap: `RNView` (Yoga's float layout and pixel snapping), `RNText` (React Native's `StaticLayout` text path with its paint flags) and `RNTextInput` (platform `EditText`). The Streakly Compose port uses them (no density or padding nudges) and passes 5 of 5 screens on a Samsung Galaxy A22 5G, ink 98.64 to 99.95% (was 84.96 to 97.57%, none passing). One device, light mode, first viewport; the pack stays experimental. Rules and evidence: `packs/expo-to-compose/mappings/layout-rules.md`.
