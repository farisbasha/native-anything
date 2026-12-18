---
when: phase=port|fix|prove, mode=app
level: should
check: review
evidence: React Native v0.63.4 ReactAndroid/.../views/text/CustomStyleSpan.java and v0.88.2 .../views/text/internal/span/CustomStyleSpan.kt (opened); coronika runs 50291776033 and 50291788772; issue #639
---
# Text drawn by React Native 0.6x and 0.8x: a known difference

Expect a text-width difference you cannot remove. Do not emulate the old engine: real migrations keep the new text engine.

| id | React Native 0.63 | React Native 0.88 (Expo SDK 58) | Why |
|---|---|---|---|
| text.01 | glyph advances hinted: rounded to whole pixels (`CustomStyleSpan.java` sets only `setSubpixelText(true)`) | linear advances keep their fraction (`CustomStyleSpan.kt` sets `isSubpixelText` and `isLinearText`) | **Calibrated** on coronika (JetBrains Mono, 0.6 em): per glyph 17.0 vs 17.4 px at 29 px, 23.0 vs 22.8 at 38, 23.0 vs 23.4 at 39, 26.0 vs 25.8 at 43, 27.0 vs 27.0 at 45. Element widths differ by 1 to 2.3 dp, and centred, right-aligned and long lines move, so text-dense screens score 66 to 98 % ink. No app or Expo setting changes it. Do not add `letterSpacing` to cancel it; report it as a known difference (judge-policy question: issue #639). |
| text.02 | `fontFamily` = the font file's name, linked by `react-native.config.js` | the same name through the `expo-font` config plugin | Heights, line boxes and left edges matched in every coronika frame. |
