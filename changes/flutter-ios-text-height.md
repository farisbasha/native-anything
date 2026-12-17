---
type: change
---
expo-to-flutter on iOS: a measured text height is rounded the way React Native 0.88 does it (0.001 pt is added before rounding up to a pixel, so a height that is already whole pixels gains one). The Streakly port uses this general rule instead of a hard-coded row height; the rule and its evidence are in the pack's pixel-snapping notes.
