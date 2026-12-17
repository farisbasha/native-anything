import SwiftUI
import UIKit

// Port of src/constants/theme.ts. Token names are kept so the mapping file stays one-to-one.

struct ThemeColors {
    let text: Color
    let background: Color
    let backgroundElement: Color
    let backgroundSelected: Color
    let textSecondary: Color
    let textMuted: Color
    let tint: Color
    let danger: Color
    let onAccent: Color

    static let light = ThemeColors(
        text: Color(hex: 0x000000), background: Color(hex: 0xFFFFFF),
        backgroundElement: Color(hex: 0xF0F0F3), backgroundSelected: Color(hex: 0xE0E1E6),
        textSecondary: Color(hex: 0x60646C), textMuted: Color(hex: 0xB9BBC6),
        tint: Color(hex: 0x5B5BD6), danger: Color(hex: 0xE5484D), onAccent: Color(hex: 0xFFFFFF))

    static let dark = ThemeColors(
        text: Color(hex: 0xFFFFFF), background: Color(hex: 0x000000),
        backgroundElement: Color(hex: 0x1A1B1E), backgroundSelected: Color(hex: 0x2E3135),
        textSecondary: Color(hex: 0xB0B4BA), textMuted: Color(hex: 0x5A5E66),
        tint: Color(hex: 0x8B8DF8), danger: Color(hex: 0xFF6369), onAccent: Color(hex: 0xFFFFFF))
}

private struct ThemeKey: EnvironmentKey { static let defaultValue = ThemeColors.light }

extension EnvironmentValues {
    var theme: ThemeColors {
        get { self[ThemeKey.self] }
        set { self[ThemeKey.self] = newValue }
    }
}

enum HabitPalette {
    static let colors = ["#5B5BD6", "#3E9BF7", "#12A594", "#30A46C", "#F5A623", "#F76B15", "#E5484D", "#D6409F"]
    static let icons = [
        "💧", "🏃", "🧘", "📚", "💪", "🥗", "😴", "✍️",
        "🎸", "🧠", "🚭", "🦷", "💊", "🌱", "🚶", "☀️",
        "🧹", "💰", "📵", "🙏", "🎨", "🍎", "🚴", "❤️",
    ]
}

enum Spacing {
    static let one: CGFloat = 4
    static let two: CGFloat = 8
    static let three: CGFloat = 16
    static let four: CGFloat = 24
    static let five: CGFloat = 32
    static let six: CGFloat = 64
}

enum Radius {
    static let card: CGFloat = 28
}

let cardPadding = Spacing.three + 2

enum Alpha {
    static let soft = 0.14
    static let medium = 0.25
}

extension Color {
    init(hex: UInt32, opacity: Double = 1) {
        self.init(.sRGB, red: Double((hex >> 16) & 0xFF) / 255, green: Double((hex >> 8) & 0xFF) / 255,
                  blue: Double(hex & 0xFF) / 255, opacity: opacity)
    }

    /// `#RRGGBB` string, as stored in the habit data.
    init(hexString: String, opacity: Double = 1) {
        let v = UInt32(hexString.dropFirst(), radix: 16) ?? 0x5B5BD6
        self.init(hex: v, opacity: opacity)
    }
}

/// RN `withAlpha(hex, a)`: the colour at opacity `a`, composited by the renderer like `rgba()`.
func withAlpha(_ hex: String, _ alpha: Double) -> Color { Color(hexString: hex, opacity: alpha) }

// Port of `Type` (text styles). RN weights: 800 -> .heavy, 700 -> .bold, 600 -> .semibold, 500 -> .medium.
enum TypeVariant {
    case largeTitle, title, stat, headline, heading, button, body, bodyStrong, label, overline, note, caption, micro

    var size: CGFloat {
        switch self {
        case .largeTitle: 34
        case .title: 28
        case .stat: 26
        case .headline: 20
        case .heading: 17
        case .button: 16
        case .body, .bodyStrong: 15
        case .label: 14
        case .overline, .note: 13
        case .caption: 12
        case .micro: 10
        }
    }

    var weight: Font.Weight {
        switch self {
        case .largeTitle, .title, .stat, .headline: .heavy
        case .heading, .button, .bodyStrong: .bold
        case .body, .label, .overline, .caption, .micro: .semibold
        case .note: .medium
        }
    }

    var uiWeight: UIFont.Weight {
        switch self {
        case .largeTitle, .title, .stat, .headline: .heavy
        case .heading, .button, .bodyStrong: .bold
        case .body, .label, .overline, .caption, .micro: .semibold
        case .note: .medium
        }
    }

    /// `fontVariant: ['tabular-nums']`
    var tabular: Bool { self == .stat || self == .bodyStrong || self == .micro }
    /// `letterSpacing` (overline only)
    var kerning: CGFloat { self == .overline ? 0.4 : 0 }
}

extension Font.Weight {
    var ui: UIFont.Weight {
        switch self {
        case .ultraLight: .ultraLight
        case .thin: .thin
        case .light: .light
        case .regular: .regular
        case .medium: .medium
        case .semibold: .semibold
        case .bold: .bold
        case .heavy: .heavy
        case .black: .black
        default: .regular
        }
    }
}

extension TextAlignment {
    var nsAlignment: NSTextAlignment {
        switch self {
        case .leading: .natural
        case .center: .center
        case .trailing: .right
        }
    }
}

extension TypeVariant {
    /// The UIKit font of the variant (RN `fontWeight`, `fontVariant: ['tabular-nums']`).
    func uiFont(weight override: Font.Weight? = nil) -> UIFont {
        let w = override?.ui ?? uiWeight
        return tabular ? .monospacedDigitSystemFont(ofSize: size, weight: w) : .systemFont(ofSize: size, weight: w)
    }
}

extension Text {
    /// RN `<Txt variant=… />` typography.
    func variant(_ v: TypeVariant, weight: Font.Weight? = nil, kerning: CGFloat? = nil) -> Text {
        var f = Font.system(size: v.size, weight: weight ?? v.weight)
        if v.tabular { f = f.monospacedDigit() }
        return self.font(f).kerning(kerning ?? v.kerning)
    }
}
