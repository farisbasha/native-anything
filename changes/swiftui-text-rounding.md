---
type: fix
---
expo-to-swiftui: text is rounded to the pixel grid the way the original's React Native version does it (rule text.11). The new `RNRounding.swift` snippet adds 0.001 pt before rounding up for react-native 0.88 and later (`lineHeight: 24` is 73 px at 3x) and keeps plain rounding for older versions on the new architecture; the Streakly port (react-native 0.88.1) declares `.epsilon`. Driftnote (0.81.5) is unchanged. The Streakly Settings chevron no longer has a fixed 24 pt frame.
