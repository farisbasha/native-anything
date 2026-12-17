import SwiftUI

// Port of src/components/ui.tsx and screen.tsx.

/// `<Txt>`: a type style + a theme colour.
struct Txt: View {
    @Environment(\.theme) private var theme
    @Environment(\.lineLimit) private var lineLimit
    @Environment(\.multilineTextAlignment) private var alignment
    let text: String
    var variant: TypeVariant = .body
    var color: Color? = nil
    var weight: Font.Weight? = nil
    var kerning: CGFloat? = nil

    init(_ text: String, _ variant: TypeVariant = .body, color: Color? = nil, weight: Font.Weight? = nil,
         kerning: CGFloat? = nil) {
        self.text = text
        self.variant = variant
        self.color = color
        self.weight = weight
        self.kerning = kerning
    }

    var body: some View {
        // Drawn through TextKit like every RN <Text> (RNText), so light-on-dark text gets the same rendering
        // as the original; SwiftUI's Text draws light text on dark differently.
        RNText(
            text: text, font: variant.uiFont(weight: weight), color: UIColor(color ?? theme.text),
            alignment: alignment.nsAlignment, kerning: kerning ?? variant.kerning, numberOfLines: lineLimit ?? 0,
            hug: true)
    }
}

/// `<PageScroll>`: padding 16, gap 16, bottom padding 64.
struct PageScroll<Content: View>: View {
    @ViewBuilder var content: Content
    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: Spacing.three) { content }
                .padding(Spacing.three)
                .padding(.bottom, Spacing.six - Spacing.three)
        }
        .scrollIndicators(.hidden)
    }
}

/// `<Card>`: rounded surface, padding 18, continuous corners.
struct Card<Content: View>: View {
    @Environment(\.theme) private var theme
    var spacing: CGFloat = 0
    var alignment: HorizontalAlignment = .leading
    var fill: Color? = nil
    var padding = EdgeInsets(top: cardPadding, leading: cardPadding, bottom: cardPadding, trailing: cardPadding)
    @ViewBuilder var content: Content
    var body: some View {
        VStack(alignment: alignment, spacing: spacing) { content }
            .padding(padding)
            .frame(maxWidth: .infinity, alignment: Alignment(horizontal: alignment, vertical: .center))
            .background(fill ?? theme.backgroundElement,
                        in: RoundedRectangle(cornerRadius: Radius.card, style: .continuous))
    }
}

struct SectionLabel: View {
    @Environment(\.theme) private var theme
    let text: String
    init(_ text: String) { self.text = text }
    var body: some View {
        Txt(text.uppercased(), .overline, color: theme.textSecondary)
            .padding(.bottom, Spacing.two)
    }
}

struct IconBubble: View {
    let icon: String
    let color: String
    var size: CGFloat = 48
    var body: some View {
        RNText(text: icon, font: .systemFont(ofSize: size * 0.48), color: .black)
            .fixedSize()
            .frame(width: size, height: size)
            .background(withAlpha(color, Alpha.soft), in: Circle())
    }
}

/// Full-width pill button: `solid` (accent fill) or `soft` (tinted).
struct PrimaryButton: View {
    @Environment(\.theme) private var theme
    let label: String
    var color: Color? = nil
    var colorHex: String? = nil
    var soft = false
    var disabled = false
    var action: () -> Void = {}

    var body: some View {
        let accent = colorHex.map { Color(hexString: $0) } ?? color ?? theme.tint
        let fill = soft ? (colorHex.map { withAlpha($0, Alpha.soft) } ?? accent.opacity(Alpha.soft)) : accent
        Button(action: action) {
            Txt(label, .button, color: soft ? accent : theme.onAccent)
                .frame(maxWidth: .infinity)
                .frame(height: 52)
                .background(fill, in: Capsule())
                .opacity(disabled ? 0.4 : 1)
        }
        .buttonStyle(.plain)
        .disabled(disabled)
    }
}

/// Circular icon button (back, calendar arrows).
struct RoundButton: View {
    @Environment(\.theme) private var theme
    let glyph: String
    var size: CGFloat = 40
    var glyphSize: CGFloat? = nil
    var tone: Color? = nil
    var background: Color? = nil
    var disabled = false
    var label: String? = nil
    var action: () -> Void = {}

    var body: some View {
        let g = glyphSize ?? (size * 0.65).rounded()
        Button(action: action) {
            RNText(text: glyph, font: .systemFont(ofSize: g), color: UIColor(tone ?? theme.text), lineHeight: g + 2)
                .fixedSize()
                .frame(width: size, height: size)
                .background(background ?? theme.backgroundElement, in: Circle())
                .opacity(disabled ? 0.3 : 1)
        }
        .buttonStyle(.plain)
        .disabled(disabled)
        .accessibilityLabel(label ?? glyph)
    }
}

/// Round check: empty ring -> filled accent circle with a ✓.
struct CheckButton: View {
    @Environment(\.theme) private var theme
    let done: Bool
    let color: String
    var action: () -> Void = {}
    var body: some View {
        Button(action: action) {
            ZStack {
                Circle().fill(done ? Color(hexString: color) : .clear)
                Circle().strokeBorder(done ? Color(hexString: color) : theme.textMuted, lineWidth: 2)
                if done {
                    RNText(text: "✓", font: .systemFont(ofSize: 20, weight: .heavy), color: UIColor(theme.onAccent), lineHeight: 22)
                        .fixedSize()
                }
            }
            .frame(width: 40, height: 40)
        }
        .buttonStyle(.plain)
    }
}

/// Segmented control with a pill behind the selected option.
struct Segmented: View {
    @Environment(\.theme) private var theme
    let options: [(value: String, label: String)]
    @Binding var value: String
    var color: Color? = nil

    var body: some View {
        let index = options.firstIndex { $0.value == value } ?? 0
        GeometryReader { geo in
            let w = (geo.size.width - 8) / CGFloat(options.count)
            ZStack(alignment: .leading) {
                Capsule().fill(color ?? theme.tint).frame(width: w, height: 34).offset(x: 4 + CGFloat(index) * w)
                HStack(spacing: 0) {
                    ForEach(options, id: \.value) { o in
                        Button { value = o.value } label: {
                            Txt(o.label, .label, color: o.value == value ? theme.onAccent : theme.text)
                                .frame(maxWidth: .infinity).frame(height: 34)
                                .contentShape(Rectangle())
                        }
                        .buttonStyle(.plain)
                    }
                }
                .padding(.horizontal, 4)
            }
            .frame(height: 42)
        }
        .frame(height: 42)
        .background(theme.backgroundSelected, in: Capsule())
    }
}

/// Seven round day toggles, Monday first.
struct WeekdayPicker: View {
    @Environment(\.theme) private var theme
    @Binding var value: [Int]
    var color: Color
    var body: some View {
        HStack {
            ForEach(weekOrder, id: \.self) { d in
                let selected = value.contains(d)
                Button {
                    value = selected ? value.filter { $0 != d } : value + [d]
                } label: {
                    Txt(weekdayLetter[d], .label, color: selected ? theme.onAccent : theme.text)
                        .frame(width: 38, height: 38)
                        .background(selected ? color : theme.backgroundSelected, in: Circle())
                }
                .buttonStyle(.plain)
                if d != 0 { Spacer(minLength: 0) }
            }
        }
    }
}

/// `<Screen>`: round back button, centred title, optional right action, then the page.
struct Screen<Right: View, Content: View>: View {
    @Environment(\.theme) private var theme
    @Environment(Router.self) private var router
    var title: String? = nil
    @ViewBuilder var right: Right
    @ViewBuilder var content: Content

    var body: some View {
        VStack(spacing: 0) {
            HStack(spacing: Spacing.three) {
                RoundButton(glyph: "‹", glyphSize: 28, label: "Back") { router.back() }
                Txt(title ?? "", .heading)
                    .lineLimit(1)
                    .frame(maxWidth: .infinity)
                // RN: `right: { minWidth: 40, alignItems: 'flex-end' }`; an empty slot still takes 40 pt
                ZStack(alignment: .trailing) {
                    Color.clear.frame(width: 40, height: 0)
                    right
                }
            }
            .padding(.horizontal, Spacing.three)
            .padding(.top, Spacing.two)
            .padding(.bottom, Spacing.two)
            content
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .top)
        .background(theme.background)
        .toolbar(.hidden, for: .navigationBar)
    }
}

extension Screen where Right == EmptyView {
    init(title: String? = nil, @ViewBuilder content: () -> Content) {
        self.title = title
        self.right = EmptyView()
        self.content = content()
    }
}
