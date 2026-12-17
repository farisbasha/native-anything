import Foundation
#if canImport(CoreGraphics)
import CoreGraphics
#endif

// Pixel-grid rounding the way React Native does it on iOS. Foundation only, so it also compiles (and is unit-tested) off
// Apple platforms: test/swiftui-rounding.test.ts. From rewrite-anything (packs/expo-to-swiftui/snippets/RNRounding.swift). MIT.

/// How the original's React Native version rounds a measured text size up to the pixel grid (pack rule text.11).
/// Each port declares which one its original uses, next to its app entry point:
/// `let rnTextRounding: RNTextRounding = .epsilon   // original: react-native 0.88.1`
enum RNTextRounding {
    /// react-native 0.88.0 and later (read in 0.88.0 and 0.88.1): `ceil((size + 0.001 pt) * scale) / scale`, width and height, once per text block
    /// (`internal_roundTextMeasurementToPixelGrid`, ReactCommon/react/renderer/textlayoutmanager/TextMeasurementRounding.h,
    /// facebook/react-native commit 5e40a17). A size already on the pixel grid gains one pixel: `lineHeight: 24` is 73 px
    /// at 3x, not 72.
    case epsilon
    /// react-native 0.87 and older on the new architecture: `ceil(size * scale) / scale` (RCTTextLayoutManager.mm, read at every
    /// minor from 0.81.5 to 0.87.1). An app on the legacy architecture had an epsilon long before (D7074168): use `.epsilon`. A size on the
    /// pixel grid stays as it is. 0.001 px is taken off first so float noise above the grid does not add a pixel.
    case plain
}

/// Yoga rounds layout to the pixel grid (1/3 pt on 3x screens).
func rnRound(_ v: CGFloat, scale: CGFloat = 3) -> CGFloat { (v * scale).rounded() / scale }

/// A measured text size rounded up to the pixel grid, as RN reports it to Yoga. The epsilon is added in points, before
/// scaling, exactly as RN does: 23.9993 pt becomes 73 px with `.epsilon` (72.0009 px rounded up), 72 px with `.plain`.
func rnCeil(_ v: CGFloat, scale: CGFloat = 3, _ rounding: RNTextRounding) -> CGFloat {
    switch rounding {
    case .epsilon: return ((v + 0.001) * scale).rounded(.up) / scale
    case .plain: return (v * scale - 0.001).rounded(.up) / scale
    }
}

/// `rnCeil` with the port's own `rnTextRounding`.
func rnCeil(_ v: CGFloat, scale: CGFloat = 3) -> CGFloat { rnCeil(v, scale: scale, rnTextRounding) }
