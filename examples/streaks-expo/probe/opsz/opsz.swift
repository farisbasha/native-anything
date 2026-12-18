// Platform probe (no app, no capture): does React Native 0.88's fontVariationSettings path give the system font the optical size Flutter
// draws with? A = plain system font at 24 pt; B = A + kCTFontVariationAttribute {opsz 29} (RCTFontUtils.mm); B2 = B with Flutter's wght;
// C = Flutter's path: MatchSystemUIFont(weight, 29) copied to 24 pt by SkCTFontCreateExactCopy (optical size 29, tracking off).
// Expected if the prop works: B2 = C + the trak tracking at 24 pt (6/2048 em per glyph), which the port's flutterSpacing removes.
import AppKit
import CoreText
let s = "Habits done today 12345"
func width(_ f: CTFont) -> (Double, Double) {
  let a = NSAttributedString(string: s, attributes: [NSAttributedString.Key(kCTFontAttributeName as String): f])
  let line = CTLineCreateWithAttributedString(a)
  let lw = CTLineGetTypographicBounds(line, nil, nil, nil)
  var chars = Array(s.utf16); var glyphs = [CGGlyph](repeating: 0, count: chars.count)
  CTFontGetGlyphsForCharacters(f, &chars, &glyphs, chars.count)
  let adv = CTFontGetAdvancesForGlyphs(f, .horizontal, glyphs, nil, glyphs.count)
  return (lw, adv)
}
func opszOf(_ f: CTFont) -> String {
  let v = CTFontCopyVariation(f) as? [NSNumber: NSNumber] ?? [:]
  let o = CTFontCopyAttribute(f, "NSCTFontOpticalSizeAttribute" as CFString)
  return "variation=\(v) opszAttr=\(String(describing: o))"
}
let opszTag = NSNumber(value: 0x6F70737A)
let wghtTag = NSNumber(value: 0x77676874)
for (name, w, wv) in [("400", NSFont.Weight.regular, 400.0), ("500", .medium, 500.0), ("800 (Flutter registers w800 as wght 780)", .heavy, 780.0)] {
  let size: CGFloat = 24
  let A = NSFont.systemFont(ofSize: size, weight: w) as CTFont
  // RN 0.88 path: descriptor + kCTFontVariationAttribute {opsz: 29} (RCTFontUtils.mm)
  let dB = (A as NSFont).fontDescriptor.addingAttributes([NSFontDescriptor.AttributeName(kCTFontVariationAttribute as String): [opszTag: 29]])
  let B = NSFont(descriptor: dB, size: size)! as CTFont
  let dB2 = (A as NSFont).fontDescriptor.addingAttributes([NSFontDescriptor.AttributeName(kCTFontVariationAttribute as String): [opszTag: 29, wghtTag: NSNumber(value: wv)]])
  let B2 = NSFont(descriptor: dB2, size: size)! as CTFont
  // Flutter path: MatchSystemUIFont(weight, 29) then Skia exact copy at 24 with NSCTFontOpticalSizeAttribute = 29, tracking off
  var base = CTFontCreateUIFontForLanguage(.system, 29, nil)!
  if wv != 400 { base = CTFontCreateCopyWithAttributes(base, 29, nil, CTFontDescriptorCreateWithAttributes([kCTFontVariationAttribute: [wghtTag: NSNumber(value: wv)]] as CFDictionary)) }
  let baseOpsz = CTFontCopyAttribute(base, "NSCTFontOpticalSizeAttribute" as CFString)
  let C = CTFontCreateCopyWithAttributes(base, size, nil, CTFontDescriptorCreateWithAttributes(["NSCTFontOpticalSizeAttribute": 29, "NSCTFontUnscaledTrackingAttribute": 0] as CFDictionary))
  let Ct = CTFontCreateCopyWithAttributes(base, size, nil, CTFontDescriptorCreateWithAttributes(["NSCTFontOpticalSizeAttribute": 29] as CFDictionary))
  print("weight \(name) size 24  base(29) opszAttr=\(String(describing: baseOpsz))")
  for (k, f) in [("A system 24", A), ("B RN opsz29", B), ("B2 RN opsz29+wght", B2), ("C Skia copy (no trak)", C), ("Ct Skia copy with trak", Ct)] {
    let (lw, adv) = width(f)
    print(String(format: "  %-24@ line %.3f  advances %.3f  ", k as NSString, lw, adv), opszOf(f), "weightTrait=", (CTFontCopyTraits(f) as NSDictionary)[kCTFontWeightTrait] ?? "-")
  }
}
