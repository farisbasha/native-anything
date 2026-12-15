---
type: feature
---
`rwa flows`: run the same Maestro flow (tap, type, scroll, navigate) on the original and the port, capture the screen and element tree at every `takeScreenshot` checkpoint, and compare each checkpoint like a screen. The report gets an optional `flows` block with a flow parity number; a step that fails on the port is a finding, one that fails on the original marks the flow invalid. Example Streakly flows, `docs/flows.md`, and a `flows` input on the iOS proof workflow.
