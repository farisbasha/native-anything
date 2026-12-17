import Flutter
import UIKit

// The iOS twin of MainActivity.kt: the small platform channel the Flutter port asks for what React Native's iOS text does.
// From rewrite-anything (packs/expo-to-flutter/snippets/ios/RwaChannels.swift). MIT.
//
// What RN does on iOS (react-native 0.88, `RCTTextLayoutManager`): an `NSTextStorage` + `NSLayoutManager`
// (`usesFontLeading = NO`) + `NSTextContainer` (`lineFragmentPadding = 0`) lays the text out and draws it; with a
// `lineHeight` the paragraph style has min = max line height and the baseline is lifted by (lineHeight - font.lineHeight) / 2.
// Sizes are in points, the font is the system font at the RN weight. `textBox` and `renderText` build exactly that.
//
//  - `textBox`: the line box and baseline React Native gives one line, in device pixels (same contract as the Android channel)
//  - `renderText`: the same line drawn by TextKit (PNG, one device pixel per pixel), for emoji and symbols
//  - `filesDir`: the app's Documents directory (where the seed hook writes habits.json, as for the SwiftUI port)
//  - `initialRoute`: the `-RwaRoute /habit/h1` launch argument (the proof harness) as the first route
//  - `rwa/switch` platform view: a real `UISwitch`, which is what RN's `<Switch>` is on iOS (Flutter has no widget with the
//    iOS 26 look); Dart creates it with {checked, tint} and gets `changed` calls back (see RNSwitch in the example's ui.dart)

enum RwaText {
    static var scale: CGFloat { UIScreen.main.scale }

    static func systemFont(sizePt: CGFloat, weight: Int, tabular: Bool) -> UIFont {
        let w: UIFont.Weight
        switch weight {
        case ..<150: w = .ultraLight
        case ..<250: w = .thin
        case ..<350: w = .light
        case ..<450: w = .regular
        case ..<550: w = .medium
        case ..<650: w = .semibold
        case ..<750: w = .bold
        case ..<850: w = .heavy
        default: w = .black
        }
        // RN `fontVariant: ['tabular-nums']` is the monospaced-digits feature of the system font
        return tabular ? UIFont.monospacedDigitSystemFont(ofSize: sizePt, weight: w) : UIFont.systemFont(ofSize: sizePt, weight: w)
    }

    static func attributed(_ text: String, font: UIFont, color: UIColor, lineHeightPt: CGFloat, kernPt: CGFloat, alignment: NSTextAlignment = .natural) -> (NSAttributedString, CGFloat) {
        let p = NSMutableParagraphStyle()
        p.alignment = alignment
        p.lineBreakStrategy = []
        var attrs: [NSAttributedString.Key: Any] = [.font: font, .foregroundColor: color, .paragraphStyle: p]
        if kernPt != 0 { attrs[.kern] = kernPt }
        var baselineOffset: CGFloat = 0
        if lineHeightPt > 0 {
            p.minimumLineHeight = lineHeightPt
            p.maximumLineHeight = lineHeightPt
            if lineHeightPt >= font.lineHeight {
                baselineOffset = (lineHeightPt - font.lineHeight) / 2
                attrs[.baselineOffset] = baselineOffset
            }
        }
        return (NSAttributedString(string: text, attributes: attrs), baselineOffset)
    }

    /// RCTTextLayoutManager _textStorageAndLayoutManagerWithAttributesString:paragraphAttributes:size:
    static func layout(_ a: NSAttributedString, width: CGFloat) -> (NSTextStorage, NSLayoutManager, NSTextContainer) {
        let container = NSTextContainer(size: CGSize(width: width, height: .greatestFiniteMagnitude))
        container.lineFragmentPadding = 0
        container.lineBreakMode = .byClipping
        let manager = NSLayoutManager()
        manager.usesFontLeading = false
        manager.addTextContainer(container)
        let storage = NSTextStorage(attributedString: a)
        storage.addLayoutManager(manager)
        return (storage, manager, container)
    }

    /// React Native 0.88 adds 0.001 pt to a measured text block (width and height, once per block, not per line) before rounding it
    /// up to the pixel grid: ceil((pt + 0.001) * scale) / scale, so a size that is already whole pixels gains one (lineHeight 24 at
    /// 3x: 72 px becomes 73). docs/trust/ink-consistency.md. SET THIS TO 0 when the original uses React Native older than 0.88.0
    /// (0.87 and 0.81.5 round plainly: ceil(pt * scale)).
    static let epsilonPt: CGFloat = 0.001

    static func ceilPx(_ v: CGFloat) -> Int { Int(((v + epsilonPt) * scale).rounded(.up)) }
    static func ceilHeightPx(_ v: CGFloat) -> Int { ceilPx(v) }

    /// [height, baseline] in device pixels of the first line.
    static func box(text: String, sizePx: CGFloat, weight: Int, lineHeightPx: CGFloat) -> [Int] {
        let font = systemFont(sizePt: sizePx / scale, weight: weight, tabular: false)
        let (a, off) = attributed(text, font: font, color: .black, lineHeightPt: lineHeightPx / scale, kernPt: 0)
        let (storage, manager, container) = layout(a, width: .greatestFiniteMagnitude)
        return withExtendedLifetime(storage) {
            manager.ensureLayout(for: container)
            let used = manager.usedRect(for: container)
            let frag = manager.lineFragmentRect(forGlyphAt: 0, effectiveRange: nil)
            let loc = manager.location(forGlyphAt: 0)
            // where drawGlyphs puts the baseline: the fragment's origin + the glyph location - the baseline offset
            let baseline = frag.minY + loc.y - off
            return [ceilHeightPx(used.height), Int((baseline * scale).rounded())]
        }
    }

    /// The line drawn by TextKit at the origin of a bitmap as wide as the line (rounded up to a pixel) and as high as its box.
    /// With `widthPx` the line sits in a container that wide and `align` ("center" or "right") places it, like a text view wider
    /// than its text.
    static func render(text: String, sizePx: CGFloat, weight: Int, lineHeightPx: CGFloat, letterSpacingPx: CGFloat, tabular: Bool, color: UInt32, widthPx: CGFloat = 0, align: String = "") -> Data? {
        let font = systemFont(sizePt: sizePx / scale, weight: weight, tabular: tabular)
        let ui = UIColor(
            red: CGFloat((color >> 16) & 0xFF) / 255, green: CGFloat((color >> 8) & 0xFF) / 255,
            blue: CGFloat(color & 0xFF) / 255, alpha: CGFloat((color >> 24) & 0xFF) / 255)
        let alignment: NSTextAlignment = align == "center" ? .center : (align == "right" ? .right : .natural)
        let boxW: CGFloat = widthPx > 0 ? widthPx / scale : .greatestFiniteMagnitude
        let (a, _) = attributed(text, font: font, color: ui, lineHeightPt: lineHeightPx / scale, kernPt: letterSpacingPx / scale, alignment: alignment)
        let (storage, manager, container) = layout(a, width: boxW)
        return withExtendedLifetime(storage) {
            manager.ensureLayout(for: container)
            let used = manager.usedRect(for: container)
            let size = CGSize(width: widthPx > 0 ? widthPx / scale : CGFloat(ceilPx(used.width)) / scale, height: CGFloat(ceilHeightPx(used.height)) / scale)
            guard size.width > 0, size.height > 0 else { return nil }
            let fmt = UIGraphicsImageRendererFormat()
            fmt.scale = scale
            fmt.opaque = false
            let img = UIGraphicsImageRenderer(size: size, format: fmt).image { _ in
                let range = manager.glyphRange(for: container)
                manager.drawBackground(forGlyphRange: range, at: .zero)
                manager.drawGlyphs(forGlyphRange: range, at: .zero)
            }
            return img.pngData()
        }
    }
}

enum RwaChannels {
    static func register(messenger: FlutterBinaryMessenger) {
        let ch = FlutterMethodChannel(name: "dev.rewriteanything/platform", binaryMessenger: messenger)
        ch.setMethodCallHandler { call, result in
            let a = call.arguments as? [String: Any] ?? [:]
            func num(_ k: String, _ d: Double = 0) -> CGFloat { CGFloat((a[k] as? NSNumber)?.doubleValue ?? d) }
            switch call.method {
            case "filesDir":
                result(NSSearchPathForDirectoriesInDomains(.documentDirectory, .userDomainMask, true).first)
            case "initialRoute":
                result(UserDefaults.standard.string(forKey: "RwaRoute"))
            case "textBox":
                result(RwaText.box(text: a["text"] as? String ?? "", sizePx: num("sizePx", 14), weight: (a["weight"] as? NSNumber)?.intValue ?? 400, lineHeightPx: num("lineHeightPx")))
            case "renderText":
                let png = RwaText.render(
                    text: a["text"] as? String ?? "", sizePx: num("sizePx", 14), weight: (a["weight"] as? NSNumber)?.intValue ?? 400,
                    lineHeightPx: num("lineHeightPx"), letterSpacingPx: num("letterSpacingPx"), tabular: (a["tnum"] as? Bool) ?? false,
                    color: UInt32(truncatingIfNeeded: (a["color"] as? NSNumber)?.int64Value ?? 0xFF00_0000),
                    widthPx: num("widthPx"), align: a["align"] as? String ?? "")
                result(png.map { FlutterStandardTypedData(bytes: $0) })
            default:
                result(FlutterMethodNotImplemented)
            }
        }
    }
}

/// RN `<Switch>` on iOS is a `UISwitch` (63 x 28 pt on iOS 26); so is this one. Register with
/// `registrar(forPlugin: "RwaSwitch")?.register(RwaSwitchFactory(messenger:), withId: "rwa/switch")`.
final class RwaSwitchFactory: NSObject, FlutterPlatformViewFactory {
    private let messenger: FlutterBinaryMessenger
    init(messenger: FlutterBinaryMessenger) { self.messenger = messenger }

    func create(withFrame frame: CGRect, viewIdentifier viewId: Int64, arguments args: Any?) -> FlutterPlatformView {
        RwaSwitchView(frame: frame, id: viewId, args: args as? [String: Any] ?? [:], messenger: messenger)
    }

    func createArgsCodec() -> FlutterMessageCodec & NSObjectProtocol { FlutterStandardMessageCodec.sharedInstance() }
}

final class RwaSwitchView: NSObject, FlutterPlatformView {
    private let toggle = UISwitch()
    private let channel: FlutterMethodChannel

    init(frame: CGRect, id: Int64, args: [String: Any], messenger: FlutterBinaryMessenger) {
        channel = FlutterMethodChannel(name: "rwa/switch_\(id)", binaryMessenger: messenger)
        super.init()
        toggle.isOn = (args["checked"] as? Bool) ?? false
        if let c = (args["tint"] as? NSNumber)?.uint32Value {
            toggle.onTintColor = UIColor(
                red: CGFloat((c >> 16) & 0xFF) / 255, green: CGFloat((c >> 8) & 0xFF) / 255,
                blue: CGFloat(c & 0xFF) / 255, alpha: CGFloat((c >> 24) & 0xFF) / 255)
        }
        toggle.addTarget(self, action: #selector(changed), for: .valueChanged)
        channel.setMethodCallHandler { [weak self] call, result in
            if call.method == "set", let on = call.arguments as? Bool, let t = self?.toggle, t.isOn != on { t.setOn(on, animated: true) }
            result(nil)
        }
    }

    @objc private func changed() { channel.invokeMethod("changed", arguments: toggle.isOn) }
    func view() -> UIView { toggle }
}
