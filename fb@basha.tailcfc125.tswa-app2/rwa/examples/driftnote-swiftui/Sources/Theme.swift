import SwiftUI
import UIKit

// Port of src/constants/theme.ts (token names kept so MAPPING.md stays one-to-one).

struct Theme {
    let background, surface, surfaceBorder, textPrimary, textSecondary, textMuted: Color
    let accent, accentMuted, synced, pending, pendingMuted, offline, offlineMuted, danger, dangerMuted: Color

    static let light = Theme(
        background: Color(hex: 0xF8FAFC), surface: Color(hex: 0xFFFFFF), surfaceBorder: Color(hex: 0xE2E8F0),
        textPrimary: Color(hex: 0x0F172A), textSecondary: Color(hex: 0x334155), textMuted: Color(hex: 0x64748B),
        accent: Color(hex: 0x0284C7), accentMuted: Color(hex: 0xE0F2FE), synced: Color(hex: 0x0284C7),
        pending: Color(hex: 0xD97706), pendingMuted: Color(hex: 0xFEF3C7), offline: Color(hex: 0x64748B),
        offlineMuted: Color(hex: 0xF1F5F9), danger: Color(hex: 0xEF4444), dangerMuted: Color(hex: 0xFEE2E2))

    // Note: the original darkTheme.dangerMuted uses dangerMutedLight (a bug upstream); kept as is.
    static let dark = Theme(
        background: Color(hex: 0x0B0F17), surface: Color(hex: 0x161E2E), surfaceBorder: Color(hex: 0x26334D),
        textPrimary: Color(hex: 0xF8FAFC), textSecondary: Color(hex: 0x94A3B8), textMuted: Color(hex: 0x64748B),
        accent: Color(hex: 0x38BDF8), accentMuted: Color(hex: 0x075985), synced: Color(hex: 0x0284C7),
        pending: Color(hex: 0xD97706), pendingMuted: Color(hex: 0x78350F), offline: Color(hex: 0x64748B),
        offlineMuted: Color(hex: 0x1E293B), danger: Color(hex: 0xEF4444), dangerMuted: Color(hex: 0xFEE2E2))
}

private struct ThemeKey: EnvironmentKey { static let defaultValue = Theme.light }
extension EnvironmentValues {
    var theme: Theme {
        get { self[ThemeKey.self] }
        set { self[ThemeKey.self] = newValue }
    }
}

extension Color {
    init(hex: UInt32, opacity: Double = 1) {
        self.init(.sRGB, red: Double((hex >> 16) & 0xFF) / 255, green: Double((hex >> 8) & 0xFF) / 255,
                  blue: Double(hex & 0xFF) / 255, opacity: opacity)
    }
}

/// RN `fontWeight` strings map to UIKit weights.
func rnFont(_ size: CGFloat, _ weight: UIFont.Weight = .regular) -> UIFont {
    .systemFont(ofSize: size, weight: weight)
}
