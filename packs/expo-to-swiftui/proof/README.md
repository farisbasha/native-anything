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
its [board data](../../../examples/streakly-swiftui/proof-hosted/dark/board.json) and the [HTML board](../../../examples/streakly-swiftui/proof-hosted/dark/index.html).
They are byte copies of the `ios-proof-board` artifact of the hosted run
[49833826615](https://github.com/farisbasha/rewrite-anything/actions/runs/49833826615) (**iOS proof (hosted macOS)**, dispatched on
main (commit `974f843`) with `appearance: dark`, macos-26, iOS 26.5, Xcode 26.6, device "RWA CI iPhone 16"): 5 of 5 screens pass (ink: settings 99.85,
new 100, edit 100, today 99.93, habit 99.98). SHA-256: report `c3a244698146b213bf520fec341a215725fc538c8110664aafe83659634ded39`,
board.json `746eba7a8c2fa2d178d120b6e82c325c528bf2506ac3743de56ef127f5d171ae`, index.html
`437db0c759376ce92095d386c660ad38ac00ffef77d2a2fe41f5f4bffa43c479`. An earlier dark run on a branch (49766685265) gave the same ink numbers.

**Correction (17 Dec):** this run was judged with the light theme's flat colours. Re-judged with the dark flats of
`rewrite-anything.dark.config.json`, Settings scores 95.51 % ink and **fails**; the other four pass (new 99.96, edit 99.95,
today 98.89, habit 99.78). So dark is 4 of 5 until it is fixed and re-run with that config. See
[docs/trust/ink-consistency.md](../../../docs/trust/ink-consistency.md).

Dark is not a ledger entry (only a light, all-screens run on main is recorded), so it does not decide the pack's status. The
first viewport only, one device size, no Dynamic Type or other locales.
