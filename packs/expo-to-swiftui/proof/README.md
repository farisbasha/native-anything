# Proof

The proof report that backs this pack:

- Report (schema v0): [`examples/streakly-swiftui/proof/proof-report.v0.json`](../../../examples/streakly-swiftui/proof/proof-report.v0.json)
- Board (HTML): [`examples/streakly-swiftui/proof/index.html`](../../../examples/streakly-swiftui/proof/index.html)

This committed report was produced on a maintainer Mac (Xcode 26.4) on 12 Dec 2026 and is a showcase. The pack's
status comes from the proof ledger: the hosted macOS run 49778233481 (macos-26, iOS 26.5, Xcode 26.6, light, 5 of 5
screens pass) is an attested entry, labelled shared user. Check it with `rwa ledger pull` and
`rwa ledger verify --attest`. To refresh it, dispatch **iOS proof (hosted macOS)** on main.

## Dark mode

Dark mode is backed by a committed report: [`examples/streakly-swiftui/proof-hosted/dark/proof-report.v0.json`](../../../examples/streakly-swiftui/proof-hosted/dark/proof-report.v0.json),
its [board data](../../../examples/streakly-swiftui/proof-hosted/dark/board.json), the [HTML board](../../../examples/streakly-swiftui/proof-hosted/dark/index.html)
and the full-resolution captures (`captures/`, re-judged in CI as capture set `streakly-swiftui-hosted-dark`). They are byte
copies of the `ios-proof-board` artifact of the hosted run
[49987302292](https://github.com/farisbasha/rewrite-anything/actions/runs/49987302292) (**iOS proof (hosted macOS)**, config
`examples/streakly-swiftui/rewrite-anything.dark.config.json` with its dark flats `#000000 #1A1B1E #2E3135`, `appearance: dark`,
dispatched on the branch of #349 at `0374584`, whose Swift sources differ from the merged ones only in comments; macos-26, iOS 26.5, Xcode 26.6, device
"RWA CI iPhone 16", judge 0.4.0-alpha.6): **5 of 5 screens pass** (ink: settings 99.57, new 99.96, edit 99.95, today 99.80, habit 99.58).
SHA-256: report `522ed561de2ee76b95fc875d9f9f6f7f1a2f88b1e7b23284b3bc4ba6e1036542`, board.json
`be48c3abf07dd40c4e890785007bb3b76b52cfb5c39b7b5e0260b77081628a6d`, index.html
`394b10528b57f8eae1523f334b236ae229d7ab6ef6a4bbfbed1e2a22fcd8827c`.

**This replaces the earlier dark report (17 Dec).** Run 49833826615 said 5 of 5, but it ran the light config with
`appearance: dark` and so judged dark captures with the light flats. With its own dark flats Settings scored 95.51 % and
failed (4 of 5), see [docs/trust/ink-consistency.md](../../../docs/trust/ink-consistency.md). Settings was fixed by rule
text.11 (React Native 0.88 makes the `lineHeight: 24` chevron 73 px, not 72). That run's files stay, as recorded, in
`examples/streakly-swiftui/proof-hosted/dark-49833826615/` as the evidence of that note. The light run of the same branch
(49987260142) is 5 of 5 as well (ink: settings 99.52, new 99.96, edit 99.95, today 99.35, habit 99.60).

Dark is not a ledger entry (only a light, all-screens run on main is recorded), so it does not decide the pack's status. The
first viewport only, one device size, no Dynamic Type or other locales.
