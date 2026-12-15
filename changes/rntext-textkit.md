---
type: fix
---
**expo-to-swiftui `RNText` draws through TextKit** (the path React Native iOS uses: `NSTextStorage` + `NSLayoutManager` with `usesFontLeading = false`, `lineFragmentPadding = 0`, drawn with `drawGlyphsForGlyphRange`) instead of `UILabel`, with RN source references in `layout-rules.md`. Aimed at the one-pixel emoji difference that made the hosted Today screen `close` on iOS 26.5.
