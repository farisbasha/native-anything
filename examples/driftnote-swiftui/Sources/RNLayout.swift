import SwiftUI
import UIKit

// Layout helpers that reproduce how React Native lays out text and boxes on iOS.
// From native-anything (skills/native-anything/snippets/RNLayout.swift). MIT.

/// Yoga rounds layout to the pixel grid (1/3 pt on 3x screens).
func rnRound(_ v: CGFloat, scale: CGFloat = 3) -> CGFloat { (v * scale).rounded() / scale }
/// RN measures text and rounds the size up to the pixel grid.
func rnCeil(_ v: CGFloat, scale: CGFloat = 3) -> CGFloat { (v * scale - 0.001).rounded(.up) / scale }

/// Text that wraps and places lines exactly like React Native `<Text>` on iOS:
/// no orphan-avoiding line breaks (`lineBreakStrategy = []`), RN's `lineHeight` model
/// (min = max line height, baseline lifted by (lineHeight - font.lineHeight) / 2) and
/// the height rounded up to the pixel grid. The width is the measured width: the parent
/// (frame or stack) snaps the final position to the pixel grid.
struct RNText: UIViewRepresentable {
    let text: String
    let font: UIFont
    let color: UIColor
    var alignment: NSTextAlignment = .natural
    var lineHeight: CGFloat? = nil
    var kerning: CGFloat = 0
    var numberOfLines = 0
    /// RN text boxes are as wide as their widest line: report that instead of the whole proposed width.
    var shrinkToFit = false
    /// RN `numberOfLines: n` ellipsizes the last line for every n > 0 (opt-in: the older behaviour only truncated n == 1).
    var truncatesMultiline = false

    func makeUIView(context: Context) -> UILabel {
        let l = UILabel()
        l.lineBreakStrategy = []
        l.setContentCompressionResistancePriority(.defaultLow, for: .horizontal)
        l.isAccessibilityElement = true
        return l
    }

    func updateUIView(_ l: UILabel, context: Context) {
        l.numberOfLines = numberOfLines
        l.lineBreakMode = (numberOfLines == 1 || (truncatesMultiline && numberOfLines > 1)) ? .byTruncatingTail : .byWordWrapping
        l.attributedText = attributed
        l.accessibilityLabel = text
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

    func sizeThatFits(_ proposal: ProposedViewSize, uiView: UILabel, context: Context) -> CGSize? {
        let w = proposal.width ?? .greatestFiniteMagnitude
        let s = uiView.sizeThatFits(CGSize(width: w, height: .greatestFiniteMagnitude))
        return CGSize(width: shrinkToFit ? min(ceil(s.width), w) : (proposal.width ?? s.width), height: rnCeil(s.height))
    }
}

extension View {
    /// RN draws a 22 pt emoji centred in a 44 pt circle 1/3 pt (one pixel) further left than
    /// UIKit / SwiftUI do. Calibrated on iOS 26.4 (icon grid); not needed for the 23 and 42 pt
    /// bubble emoji. Check with `nativeany parity` before reusing it at other sizes.
    func rnEmojiOffset() -> some View {
        offset(x: -1.0 / 3)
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
        f.attributedPlaceholder = NSAttributedString(
            string: placeholder, attributes: [.foregroundColor: placeholderColor, .font: font])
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

    final class Coordinator: NSObject, UITextViewDelegate {
        var parent: RNTextArea
        init(_ p: RNTextArea) { parent = p }
        func textViewDidChange(_ t: UITextView) { parent.text = t.text }
    }
    func makeCoordinator() -> Coordinator { Coordinator(self) }
    func makeUIView(context: Context) -> UITextView {
        let t = UITextView()
        t.delegate = context.coordinator
        t.backgroundColor = .clear
        t.textContainerInset = .zero
        t.textContainer.lineFragmentPadding = 0
        t.isScrollEnabled = false
        return t
    }
    func updateUIView(_ t: UITextView, context: Context) {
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
    }
    func sizeThatFits(_ proposal: ProposedViewSize, uiView: UITextView, context: Context) -> CGSize? {
        let w = proposal.width ?? 300
        let s = uiView.sizeThatFits(CGSize(width: w, height: .greatestFiniteMagnitude))
        return CGSize(width: w, height: max(s.height, minHeight))
    }
}
