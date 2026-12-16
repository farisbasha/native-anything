import SwiftUI
import UIKit

// Layout helpers that reproduce how React Native lays out text and boxes on iOS.
// From rewrite-anything (packs/expo-to-swiftui/snippets/RNLayout.swift). MIT.

/// Yoga rounds layout to the pixel grid (1/3 pt on 3x screens).
func rnRound(_ v: CGFloat, scale: CGFloat = 3) -> CGFloat { (v * scale).rounded() / scale }
/// RN measures text and rounds the size up to the pixel grid.
func rnCeil(_ v: CGFloat, scale: CGFloat = 3) -> CGFloat { (v * scale - 0.001).rounded(.up) / scale }

/// Text drawn the way React Native draws `<Text>` on iOS: through TextKit, not `UILabel`.
/// RN's `RCTParagraphComponentView.drawRect` calls `RCTTextLayoutManager drawAttributedString`, which builds an
/// `NSTextStorage` + `NSLayoutManager` (`usesFontLeading = NO`) + `NSTextContainer` (`lineFragmentPadding = 0`,
/// `maximumNumberOfLines`, clipping unless lines are limited), applies the baseline offset and calls
/// `drawBackgroundForGlyphRange` / `drawGlyphsForGlyphRange` at the frame origin. Emoji go through the same path.
/// `RNTextView` does exactly that; `RNText` is the SwiftUI wrapper. Wrapping uses `lineBreakStrategy = []` (RN sets no
/// orphan avoidance), the line height model is RN's (min = max line height, baseline lifted by
/// (lineHeight - font.lineHeight) / 2) and the measured size is rounded up to the pixel grid. The width is the
/// measured width: the parent (frame or stack) snaps the final position to the pixel grid.
final class RNTextView: UIView {
    var attributed = NSAttributedString()
    var numberOfLines = 0 { didSet { setNeedsDisplay() } }
    var text = "" { didSet { accessibilityLabel = text } }

    override init(frame: CGRect) {
        super.init(frame: frame)
        isOpaque = false
        backgroundColor = .clear
        contentMode = .redraw
        isAccessibilityElement = true
        accessibilityTraits = .staticText
    }

    required init?(coder: NSCoder) { fatalError() }

    /// RCTTextLayoutManager _textStorageAndLayoutManagerWithAttributesString:paragraphAttributes:size:
    static func layout(_ a: NSAttributedString, size: CGSize, lines: Int) -> (NSTextStorage, NSLayoutManager, NSTextContainer) {
        let container = NSTextContainer(size: size)
        container.lineFragmentPadding = 0
        container.lineBreakMode = lines > 0 ? .byTruncatingTail : .byClipping
        container.maximumNumberOfLines = lines
        let manager = NSLayoutManager()
        manager.usesFontLeading = false
        manager.addTextContainer(container)
        let storage = NSTextStorage(attributedString: a)
        storage.addLayoutManager(manager)
        return (storage, manager, container)
    }

    override func draw(_ rect: CGRect) {
        // The layout manager only holds its text storage weakly: keep the storage alive while drawing.
        let (storage, manager, container) = RNTextView.layout(attributed, size: bounds.size, lines: numberOfLines)
        withExtendedLifetime(storage) {
            let range = manager.glyphRange(for: container)
            manager.drawBackground(forGlyphRange: range, at: .zero)
            manager.drawGlyphs(forGlyphRange: range, at: .zero)
        }
    }

    /// RCTTextLayoutManager measureAttributedString: used rect of the laid-out text, ceiled to the pixel grid.
    func measure(width: CGFloat?) -> CGSize {
        let w = width ?? .greatestFiniteMagnitude
        let (storage, manager, container) = RNTextView.layout(attributed, size: CGSize(width: w, height: .greatestFiniteMagnitude), lines: numberOfLines)
        let used = withExtendedLifetime(storage) { () -> CGRect in
            manager.ensureLayout(for: container)
            return manager.usedRect(for: container)
        }
        return CGSize(width: rnCeil(used.width), height: rnCeil(used.height))
    }
}

struct RNText: UIViewRepresentable {
    let text: String
    let font: UIFont
    let color: UIColor
    var alignment: NSTextAlignment = .natural
    var lineHeight: CGFloat? = nil
    var kerning: CGFloat = 0
    var numberOfLines = 0
    /// Natural width (the measured text width, at most the proposal) instead of the full proposed width.
    var hug = false

    func makeUIView(context: Context) -> RNTextView {
        let v = RNTextView()
        v.setContentCompressionResistancePriority(.defaultLow, for: .horizontal)
        return v
    }

    func updateUIView(_ v: RNTextView, context: Context) {
        v.numberOfLines = numberOfLines
        v.attributed = attributed
        v.text = text
        v.setNeedsDisplay()
    }

    var attributed: NSAttributedString {
        let p = NSMutableParagraphStyle()
        p.alignment = alignment
        p.lineBreakStrategy = []
        var attrs: [NSAttributedString.Key: Any] = [.font: font, .foregroundColor: color, .paragraphStyle: p]
        if kerning != 0 { attrs[.kern] = kerning }
        if let lh = lineHeight {
            p.minimumLineHeight = lh
            p.maximumLineHeight = lh
            if lh >= font.lineHeight { attrs[.baselineOffset] = (lh - font.lineHeight) / 2 }
        }
        return NSAttributedString(string: text, attributes: attrs)
    }

    func sizeThatFits(_ proposal: ProposedViewSize, uiView: RNTextView, context: Context) -> CGSize? {
        uiView.attributed = attributed
        uiView.numberOfLines = numberOfLines
        let s = uiView.measure(width: proposal.width)
        let w = hug ? min(s.width, proposal.width ?? .greatestFiniteMagnitude) : (proposal.width ?? s.width)
        return CGSize(width: w, height: s.height)
    }
}

/// A RN column sized by its content: as wide as its widest child, and every child is laid out at that width
/// (Yoga `alignItems: stretch`). Children that should fill the column use `Txt(fill: true)`. Use with `.fixedSize()`
/// inside rows so the column is measured at its ideal width.
struct RNColumn: Layout {
    private func widest(_ proposal: ProposedViewSize, _ subviews: Subviews) -> CGFloat {
        subviews.map { $0.sizeThatFits(ProposedViewSize(width: proposal.width, height: nil)).width }.max() ?? 0
    }
    func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
        let w = widest(proposal, subviews)
        let h = subviews.map { $0.sizeThatFits(ProposedViewSize(width: w, height: nil)).height }.reduce(0, +)
        return CGSize(width: w, height: h)
    }
    func placeSubviews(in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) {
        var y = bounds.minY
        for s in subviews {
            let h = s.sizeThatFits(ProposedViewSize(width: bounds.width, height: nil)).height
            s.place(at: CGPoint(x: bounds.minX, y: y), anchor: .topLeading, proposal: ProposedViewSize(width: bounds.width, height: h))
            y += h
        }
    }
}

extension View {
    /// RN draws a 22 pt emoji centred in a 44 pt circle 1/3 pt (one pixel) further left and 1/3 pt higher than
    /// SwiftUI does, even with `RNText` drawing through the same TextKit path. Calibrated, not derived: on the hosted
    /// iOS 26.5 runner every one of the 12 emoji in the icon grid matched exactly after shifting the native one
    /// 1 px up (and the 1 px left found earlier). The likely cause is pixel snapping of the centred frame
    /// (Yoga rounds the origin, SwiftUI the other way on an exact half pixel). Not needed for the 23 pt bubble emoji.
    /// Check with `rwa prove` before reusing it at other sizes.
    func rnEmojiOffset() -> some View {
        offset(x: -1.0 / 3, y: -1.0 / 3)
    }

    /// RN `alignItems: 'stretch'` (the default): the child takes the full cross-axis width.
    func rnStretch(_ alignment: Alignment = .leading) -> some View {
        frame(maxWidth: .infinity, alignment: alignment)
    }
}

/// RN `<Switch>` on iOS. Both sides draw a UISwitch (63 x 28 on iOS 26), but RN gives it a
/// (width + 2) x height box and SwiftUI's Toggle draws 2 pt past its trailing edge and 10/3 pt
/// lower. Calibrated against RN 0.88 on iOS 26.4 (examples/streakly-swiftui settings screen).
struct RNSwitch: View {
    @Binding var isOn: Bool
    var tint: Color
    var body: some View {
        Toggle("", isOn: $isOn)
            .labelsHidden()
            .tint(tint)
            .offset(x: -2, y: -10.0 / 3)
    }
}

/// RN `<TextInput>` (single line) on iOS: a UITextField whose padding is a text inset, so the
/// field's own frame (what VoiceOver and the element-frame check see) is the whole padded box.
/// SwiftUI's TextField with `.padding()` reports only the inner text box.
struct RNTextInput: UIViewRepresentable {
    @Binding var text: String
    var placeholder: String
    var font: UIFont
    var color: UIColor
    var placeholderColor: UIColor
    var horizontalPadding: CGFloat
    var maxLength: Int? = nil
    var kerning: CGFloat = 0

    final class Field: UITextField {
        var inset: CGFloat = 0
        override func textRect(forBounds b: CGRect) -> CGRect { b.insetBy(dx: inset, dy: 0) }
        override func editingRect(forBounds b: CGRect) -> CGRect { b.insetBy(dx: inset, dy: 0) }
        override func placeholderRect(forBounds b: CGRect) -> CGRect { b.insetBy(dx: inset, dy: 0) }
    }

    final class Coordinator: NSObject, UITextFieldDelegate {
        var parent: RNTextInput
        init(_ p: RNTextInput) { parent = p }
        @objc func changed(_ f: UITextField) {
            var t = f.text ?? ""
            if let m = parent.maxLength, t.count > m { t = String(t.prefix(m)); f.text = t }
            parent.text = t
        }
    }

    func makeCoordinator() -> Coordinator { Coordinator(self) }

    func makeUIView(context: Context) -> Field {
        let f = Field()
        f.addTarget(context.coordinator, action: #selector(Coordinator.changed(_:)), for: .editingChanged)
        f.setContentHuggingPriority(.defaultLow, for: .horizontal)
        f.setContentCompressionResistancePriority(.defaultLow, for: .horizontal)
        return f
    }

    func updateUIView(_ f: Field, context: Context) {
        context.coordinator.parent = self
        if f.text != text { f.text = text }
        f.font = font
        f.textColor = color
        f.inset = horizontalPadding
        var pa: [NSAttributedString.Key: Any] = [.foregroundColor: placeholderColor, .font: font]
        if kerning != 0 { pa[.kern] = kerning; f.defaultTextAttributes = [.font: font, .foregroundColor: color, .kern: kerning] }
        f.attributedPlaceholder = NSAttributedString(string: placeholder, attributes: pa)
    }
}

/// RN `<Switch trackColor={{ false, true }} thumbColor="#FFF">` on iOS: a UISwitch whose off track is
/// `trackColor.false` (RN sets tintColor and backgroundColor and rounds the view), not the system grey.
struct RNSwitchTrack: UIViewRepresentable {
    @Binding var isOn: Bool
    var on: UIColor
    var off: UIColor

    final class Coordinator: NSObject {
        var parent: RNSwitchTrack
        init(_ p: RNSwitchTrack) { parent = p }
        @objc func changed(_ s: UISwitch) { parent.isOn = s.isOn }
    }
    func makeCoordinator() -> Coordinator { Coordinator(self) }
    func makeUIView(context: Context) -> UISwitch {
        let s = UISwitch()
        s.addTarget(context.coordinator, action: #selector(Coordinator.changed(_:)), for: .valueChanged)
        s.setContentHuggingPriority(.required, for: .horizontal)
        s.setContentCompressionResistancePriority(.required, for: .horizontal)
        return s
    }
    func updateUIView(_ s: UISwitch, context: Context) {
        context.coordinator.parent = self
        s.isOn = isOn
        s.onTintColor = on
        s.tintColor = off   // RN sets tintColor (the off outline); the off fill stays the system grey
        s.thumbTintColor = .white
    }
    func sizeThatFits(_ proposal: ProposedViewSize, uiView: UISwitch, context: Context) -> CGSize? { uiView.intrinsicContentSize }
}

/// RN multiline `<TextInput>` on iOS: a UITextView with no text container padding (RN's own padding comes from the style).
struct RNTextArea: UIViewRepresentable {
    @Binding var text: String
    var placeholder: String
    var font: UIFont
    var color: UIColor
    var lineHeight: CGFloat
    var minHeight: CGFloat
    var placeholderColor: UIColor? = nil

    /// UITextView has no placeholder: RN draws one at the text origin while the field is empty.
    final class Area: UITextView {
        let ph = UILabel()
        override init(frame: CGRect, textContainer: NSTextContainer?) {
            super.init(frame: frame, textContainer: textContainer)
            ph.numberOfLines = 0
            ph.isUserInteractionEnabled = false
            ph.isAccessibilityElement = false
            addSubview(ph)
        }
        required init?(coder: NSCoder) { fatalError() }
        override func layoutSubviews() {
            super.layoutSubviews()
            // calibrated on the hosted iOS 26.5 run: a UILabel puts the 26 pt line 10 px higher than RN's text view does
            ph.frame = CGRect(x: 0, y: 10.0 / 3, width: bounds.width, height: ph.sizeThatFits(CGSize(width: bounds.width, height: .greatestFiniteMagnitude)).height)
            ph.isHidden = !text.isEmpty
        }
    }

    final class Coordinator: NSObject, UITextViewDelegate {
        var parent: RNTextArea
        init(_ p: RNTextArea) { parent = p }
        func textViewDidChange(_ t: UITextView) { parent.text = t.text; (t as? Area)?.ph.isHidden = !t.text.isEmpty }
    }
    func makeCoordinator() -> Coordinator { Coordinator(self) }
    func makeUIView(context: Context) -> Area {
        let t = Area()
        t.delegate = context.coordinator
        t.backgroundColor = .clear
        t.textContainerInset = .zero
        t.textContainer.lineFragmentPadding = 0
        t.isScrollEnabled = false
        return t
    }
    func updateUIView(_ t: Area, context: Context) {
        context.coordinator.parent = self
        let p = NSMutableParagraphStyle()
        p.minimumLineHeight = lineHeight
        p.maximumLineHeight = lineHeight
        let attrs: [NSAttributedString.Key: Any] = [
            .font: font, .foregroundColor: color, .paragraphStyle: p,
            .baselineOffset: (lineHeight - font.lineHeight) / 2,
        ]
        if t.text != text || t.attributedText.length == 0 { t.attributedText = NSAttributedString(string: text, attributes: attrs) }
        t.typingAttributes = attrs
        if let pc = placeholderColor {
            var pattrs = attrs; pattrs[.foregroundColor] = pc
            t.ph.attributedText = NSAttributedString(string: placeholder, attributes: pattrs)
            t.ph.isHidden = !text.isEmpty
        }
    }
    func sizeThatFits(_ proposal: ProposedViewSize, uiView: Area, context: Context) -> CGSize? {
        let w = proposal.width ?? 300
        let s = uiView.sizeThatFits(CGSize(width: w, height: .greatestFiniteMagnitude))
        return CGSize(width: w, height: max(s.height, minHeight))
    }
}
