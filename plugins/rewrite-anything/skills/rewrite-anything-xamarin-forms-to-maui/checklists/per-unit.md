---
when: phase=port|fix, mode=app
level: should
check: review
evidence: packs/xamarin-forms-to-maui/proof/PREREG.md (the procedure fixed before the port)
---
# Per unit

- per-unit.01 Read the original unit and everything it calls: the XAML page, its code-behind, its view model, the styles and resources it uses, and any renderer or effect registered for its controls.
- per-unit.02 Port the logic (formatters, derived values), not only the look.
- per-unit.03 Run the check for this unit and fix one cause per iteration.
- per-unit.04 Note every rule you used in `MAPPING.md`.
