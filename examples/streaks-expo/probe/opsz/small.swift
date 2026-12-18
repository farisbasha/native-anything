// Platform probe: text-face sizes (11 to 16 pt). Native system font vs Skia's copy of the default family (SkFontMgr_mac_ct create_descriptor,
// CTFontCreateWithFontDescriptor at size 0, then SkCTFontCreateExactCopy). Both land on opsz 17 (the axis minimum); the only difference is
// the trak tracking (native vs native with tracking off), which flutterSpacing removes.
import AppKit
import CoreText
let s = "3 days streak Mon 14 15 New habit"
func adv(_ f: CTFont) -> Double { var c = Array(s.utf16); var g = [CGGlyph](repeating: 0, count: c.count); CTFontGetGlyphsForCharacters(f, &c, &g, c.count); return CTFontGetAdvancesForGlyphs(f, .horizontal, g, nil, g.count) }
func line(_ f: CTFont) -> Double { CTLineGetTypographicBounds(CTLineCreateWithAttributedString(NSAttributedString(string: s, attributes: [NSAttributedString.Key(kCTFontAttributeName as String): f])), nil, nil, nil) }
let fam = NSFont.systemFont(ofSize: 14).familyName ?? "?"
print("default family:", fam)
for (size, w) in [(CGFloat(11), NSFont.Weight.medium), (12, .regular), (14, .regular), (14, .medium), (16, .medium)] {
  let A = NSFont.systemFont(ofSize: size, weight: w) as CTFont
  // Skia: typeface from the family descriptor (created at CoreText's default size), copied to `size` with that base's optical size, trak off
  let d = CTFontDescriptorCreateWithAttributes([kCTFontFamilyNameAttribute: fam, kCTFontTraitsAttribute: [kCTFontWeightTrait: w.rawValue]] as CFDictionary)
  let base = CTFontCreateWithFontDescriptor(d, 0, nil)
  let o = CTFontCopyAttribute(base, "NSCTFontOpticalSizeAttribute" as CFString)
  var ov = CTFontGetSize(base); if let n = o as? NSNumber, n.doubleValue > 0 { ov = n.doubleValue }
  let C = CTFontCreateCopyWithAttributes(base, size, nil, CTFontDescriptorCreateWithAttributes(["NSCTFontOpticalSizeAttribute": ov, "NSCTFontUnscaledTrackingAttribute": 0] as CFDictionary))
  let Anotrak = CTFontCreateCopyWithAttributes(A, size, nil, CTFontDescriptorCreateWithAttributes(["NSCTFontUnscaledTrackingAttribute": 0] as CFDictionary))
  print(String(format: "size %.0f w %.2f | native adv %.3f line %.3f var %@ | skia base size %.1f opszAttr %@ adv %.3f line %.3f var %@ | native trak-off line %.3f", size, w.rawValue, adv(A), line(A), "\(CTFontCopyVariation(A) as? [NSNumber: NSNumber] ?? [:])", CTFontGetSize(base), "\(String(describing: o))", adv(C), line(C), "\(CTFontCopyVariation(C) as? [NSNumber: NSNumber] ?? [:])", line(Anotrak)))
}
