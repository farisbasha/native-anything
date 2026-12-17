import SwiftUI
import UIKit

// Shared pieces: RN-style Text, cards, dots, the bottom tab bar (expo-router Tabs).

/// `<Text style={{ fontSize, fontWeight, letterSpacing, lineHeight }}>`
struct Txt: View {
    let text: String
    var size: CGFloat = 14
    var weight: UIFont.Weight = .regular
    var color: Color
    var kerning: CGFloat = 0
    var lineHeight: CGFloat? = nil
    var lines = 0
    var align: NSTextAlignment = .natural
    var fill = false   // flex: 1 (take the remaining width) instead of the intrinsic width

    var body: some View {
        let t = RNText(text: text, font: rnFont(size, weight), color: UIColor(color), alignment: align,
                       lineHeight: lineHeight, kerning: kerning, numberOfLines: lines, hug: !fill)
        if fill { t.frame(maxWidth: .infinity, alignment: .leading) } else { t }
    }
}

/// `SyncDot`: a coloured circle with marginRight 6 (RN style).
struct SyncDot: View {
    @Environment(\.theme) private var theme
    var isSynced: Bool
    var isOnline = true
    var size: CGFloat = 8
    var body: some View {
        let c = !isOnline ? theme.offline : (!isSynced ? theme.pending : theme.synced)
        Circle().fill(c).frame(width: size, height: size).padding(.trailing, 6)
    }
}

struct Hairline: View {
    var color: Color
    var width: CGFloat = 1.0 / 3   // StyleSheet.hairlineWidth; pass 1 for `borderWidth: 1`
    var body: some View { color.frame(height: width) }
}

/// Rounded bordered surface (the `card` style used all over the original).
struct CardBox<Content: View>: View {
    @Environment(\.theme) private var theme
    var radius: CGFloat = 14
    var padding: CGFloat = 16
    var fill: Color? = nil
    var border: Color? = nil
    @ViewBuilder var content: Content
    var body: some View {
        content
            .padding(padding + 1)   // RN borders sit inside the box and take layout space
            .background(fill ?? theme.surface, in: RoundedRectangle(cornerRadius: radius, style: .circular))
            .overlay(RoundedRectangle(cornerRadius: radius, style: .circular)
                .strokeBorder(border ?? theme.surfaceBorder, lineWidth: 1))
    }
}

/// SwiftUI centres a text view at a fractional x (cell + (cell width - text width) / 2) and does not snap it, so
/// the TextKit bitmap is resampled and glyph edges differ from RN's by a fraction of a pixel. Yoga rounds the
/// absolute origin to the pixel grid. Returns the offset that moves the centred view onto that grid point
/// (`extra` is a calibrated whole-pixel correction, see the tab bar).
func rnCentredShift(_ text: String, font: UIFont, cell: Int, of count: Int, extra: CGFloat = 0) -> CGFloat {
    let cellW = UIScreen.main.bounds.width / CGFloat(count)
    let w = rnCeil(NSAttributedString(string: text, attributes: [.font: font]).size().width)
    let unrounded = CGFloat(cell) * cellW + (cellW - w) / 2
    return rnRound(unrounded) - unrounded + extra
}

enum TabId: String, CaseIterable { case notes, search, sync, settings }

/// `(tabs)/_layout.tsx`: bottom tabs, height 60, paddingTop 6, paddingBottom 8, 12 pt semibold labels.
struct TabBar: View {
    @Environment(\.theme) private var theme
    var active: TabId
    private let items: [(TabId, String, String)] = [
        (.notes, "Notes", "file-text"), (.search, "Search", "search"),
        (.sync, "Sync", "refresh-cw"), (.settings, "Settings", "settings"),
    ]
    var body: some View {
        VStack(spacing: 0) {
            Hairline(color: theme.surfaceBorder)
            HStack(spacing: 0) {
                ForEach(Array(items.enumerated()), id: \.element.0) { idx, item in
                    let (id, label, icon) = item
                    let c = id == active ? theme.accent : theme.textMuted
                    VStack(spacing: 0) {
                        Feather(name: icon, size: 20, color: c).padding(.top, 8.67)
                            .offset(x: idx == 3 ? -1.0 / 3 : 0)
                        Txt(text: label, size: 12, weight: .semibold, color: c).padding(.top, 4 - 1.0 / 3)
                            .offset(x: rnCentredShift(label, font: rnFont(12, .semibold), cell: idx, of: items.count, extra: idx == 0 || idx == 3 ? -1.0 / 3 : 0))
                    }
                    .frame(maxWidth: .infinity).frame(height: 46, alignment: .top)
                    .rnPressable("\(label), tab, \(items.firstIndex { $0.0 == id }! + 1) of 4")
                }
            }
            .padding(.top, 6)
            .frame(height: 60 - 1.0 / 3, alignment: .top)
        }
        .frame(height: 60)
        .background(theme.surface.ignoresSafeArea(edges: .bottom))
    }
}

/// An RN Pressable/TouchableOpacity is one accessibility element whose label is its accessibilityLabel,
/// or its children's texts joined with ", " (icon glyphs included).
extension View {
    /// The element's frame is this view's whole frame (padding, minimum size, background), as RN reports a Pressable:
    /// the content is hidden and an overlay of exactly the same size carries the label.
    func rnPressable(_ label: String) -> some View {
        accessibilityHidden(true)
            .overlay(Color.clear.accessibilityElement(children: .ignore).accessibilityLabel(label))
    }
}

/// The private-use character `<Feather name>` renders (what RN reports as the glyph's label).
func featherChar(_ name: String) -> String { String(UnicodeScalar(featherGlyphs[name] ?? 0xF000) ?? " ") }
