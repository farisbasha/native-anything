# Proof

**Experimental. No ledger run.**

> **The earlier 15 of 16 does not count.** It came from a first version of the port that was a static visual replica: no behaviour,
> geometry tuned to one device, and accessibility frames placed at coordinates read from the original's captures. That is copying the
> answer, not porting. Those runs (50009525925, 50009556985) and their numbers are not evidence. See the pre-registration's
> [amendment 1](../../../examples/minimal-todo-compose/PREREG.md#amendment-1-17-december-2026-before-any-run-of-the-rewritten-port).

The port was rewritten: layout from the original's XML and resource values through Compose layout, the platform rules named in
`mappings/`, and real behaviour (navigation, add, edit, save, date picker, menu, settings) checked with four Maestro flows.
Results of the rewritten port go here once its runs exist, starting with its first complete run as it is.

## Planted defects

Ten defects, pre-registered in [defects.json](../../../examples/minimal-todo-compose/defects.json). On the replica 8 of 10 were caught; that
does not count either. Defect d6 passed there because the replica's accessibility label was separate from the hint it drew (issue #382).
The defects are re-run on the rewritten port.

## Not covered

Scrolling below the first viewport, swipe to delete, drag to reorder, the snackbar, the time picker, the snooze spinner's open list,
notifications and alarms, rotation, font scale, the app's 11 translations, an `AlertDialog` (the application has none), a physical phone,
and any device other than this emulator profile.
