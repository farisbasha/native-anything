---
type: fix
---
expo-to-flutter: `RNText` puts Flutter-drawn text on React Native's baseline row. SkParagraph draws glyphs on the line's baseline rounded to a whole logical pixel, which left 13-14 sp text 1 px low and 15-17 sp text 1 px high on a 2.625 px/dp phone (Streakly Settings scored 97.4 % ink on the Android emulator). The paint shift now uses the rounded baseline; `test/baseline_test.dart` in the example checks every size from 20 to 100 px.
