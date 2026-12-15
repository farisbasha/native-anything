import SwiftUI
import UIKit
import CoreText

// `@expo/vector-icons` Feather: the ports bundle the same Feather.ttf and glyph map, so shapes match the original.

enum FeatherFont {
    static let name = "Feather"
    static func font(_ size: CGFloat) -> UIFont { UIFont(name: name, size: size) ?? .systemFont(ofSize: size) }
}

/// `<Feather name size color />`: a Text with the icon font, laid out like RN (font line box, no extra padding).
struct Feather: View {
    let name: String
    var size: CGFloat = 12
    var color: Color
    var body: some View {
        let ch = String(UnicodeScalar(featherGlyphs[name] ?? 0xF000) ?? " ")
        RNText(text: ch, font: FeatherFont.font(size), color: UIColor(color), numberOfLines: 1)
            .fixedSize()
            .accessibilityHidden(true)
    }
}
