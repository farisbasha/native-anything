# Mappings and their evidence

Every mapping in this pack must point at evidence: a parity run, a sample port, or an upstream doc.
A mapping without evidence is a guess and does not belong here.

| Mapping | What it covers | Evidence |
|---|---|---|
| [layout-rules.md](layout-rules.md) | RN box model, text, lineHeight, opacity, Yoga snapping to SwiftUI | Streakly parity runs: [report](../../../examples/streakly-swiftui/parity/parity-report.v0.json), [MAPPING.md](../../../examples/streakly-swiftui/MAPPING.md), [gate notes](../../../docs/GATE-NOTES.md) |
| [controls-and-screens.md](controls-and-screens.md) | Switches, inputs, labels, pushed pages, safe areas, scroll views | Streakly parity runs: [report](../../../examples/streakly-swiftui/parity/parity-report.v0.json), [MAPPING.md](../../../examples/streakly-swiftui/MAPPING.md), [gate notes](../../../docs/GATE-NOTES.md) |
| [navigation-and-state.md](navigation-and-state.md) | expo-router / React Navigation to NavigationStack, state, deep links | Streakly port ([source](../../../examples/streakly-swiftui/Sources)) |
| [mapping-file-template.md](mapping-file-template.md) | The per-port `MAPPING.md` an agent keeps | [Streakly MAPPING.md](../../../examples/streakly-swiftui/MAPPING.md) |
| Native modules (about 85 packages to iOS equivalents) | Used by `rwa inventory` | [modules.ts](../../../src/modes/app/profiles/rn-expo/inventory/modules.ts) (community-contributed; unit-tested for lookup only, not parity-proven) |
