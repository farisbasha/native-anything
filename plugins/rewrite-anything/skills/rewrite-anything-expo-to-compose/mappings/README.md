# Mappings and their evidence

Every mapping in this pack must point at evidence: a parity run, a sample port, or an upstream doc.
A mapping without evidence is a guess and does not belong here.

| Mapping | What it covers | Evidence |
|---|---|---|
| [layout-rules.md](layout-rules.md) | Text boxes, pixel snapping, controls, labels, system bars | Streakly parity runs: [report](../../../examples/streakly-compose/parity/parity-report.v0.json), [MAPPING.md](../../../examples/streakly-compose/MAPPING.md) |
| [pixel-snapping.md](pixel-snapping.md) | Yoga float layout, pixel rounding and its evidence | Streakly parity runs: [report](../../../examples/streakly-compose/parity/parity-report.v0.json), [MAPPING.md](../../../examples/streakly-compose/MAPPING.md) |
| [controls-and-screens.md](controls-and-screens.md) | Switches, inputs, labels, pushed pages, system bars | Streakly parity runs: [report](../../../examples/streakly-compose/parity/parity-report.v0.json), [MAPPING.md](../../../examples/streakly-compose/MAPPING.md) |
| [navigation-and-state.md](navigation-and-state.md) | expo-router / React Navigation to Navigation Compose, state, deep links | Streakly port ([source](../../../examples/streakly-compose/app/src/main/kotlin/dev/rewriteanything/streakly)) |
| [mapping-file-template.md](mapping-file-template.md) | The per-port `MAPPING.md` an agent keeps | [Streakly MAPPING.md](../../../examples/streakly-compose/MAPPING.md) |
| [native-modules.md](native-modules.md) | The modules of the Streakly sample and their Android replacements | Streakly port ([MAPPING.md](../../../examples/streakly-compose/MAPPING.md)) |
