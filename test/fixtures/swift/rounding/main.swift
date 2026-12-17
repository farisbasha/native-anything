import Foundation
#if canImport(CoreGraphics)
import CoreGraphics
#endif

// Compiled together with packs/expo-to-swiftui/snippets/RNRounding.swift by test/swiftui-rounding.test.ts.
// Prints one line per case: <mode> <dimension> <points> <pixels>, pixels = rnCeil(points) * 3.
let rnTextRounding: RNTextRounding = .epsilon
let points: [CGFloat] = [20.0, 20.1, 24.0, 23.9993, 26.0, 19.9, 0.0]
for (name, mode) in [("epsilon", RNTextRounding.epsilon), ("plain", RNTextRounding.plain)] {
    for p in points {
        let px = Int((rnCeil(p, scale: 3, mode) * 3).rounded())
        print("\(name) \(p) \(px)")
    }
}
print("default 24.0 \(Int((rnCeil(24.0) * 3).rounded()))")
print("round 10.8333 \(Int((rnRound(10.8333) * 3).rounded()))")
