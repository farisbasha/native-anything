# Proof

The parity report that backs this pack:

- Report (schema v0): [`examples/streakly-swiftui/parity/parity-report.v0.json`](../../../examples/streakly-swiftui/parity/parity-report.v0.json)
- Board (HTML): [`examples/streakly-swiftui/parity/index.html`](../../../examples/streakly-swiftui/parity/index.html)

This committed report was produced on a maintainer Mac (Xcode 26.4) on 12 Dec 2026 and is a showcase. The pack's
status comes from the proof ledger: the hosted macOS run 49778233481 (macos-26, iOS 26.5, Xcode 26.6, light, 5 of 5
screens pass) is an attested entry, labelled shared user. Check it with `rwa ledger pull` and
`rwa ledger verify --attest`. To refresh it, dispatch **iOS proof (hosted macOS)** on main.
