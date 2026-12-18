---
name: rewrite-anything-xamarin-forms-to-maui
description: Port a Xamarin.Forms app to .NET MAUI one screen at a time and check each screen against the original with rwa. Use when asked to rewrite, migrate or port a Xamarin.Forms app (or some of its screens) to .NET MAUI.
---

# Xamarin.Forms to .NET MAUI

You move a Xamarin.Forms application (a shared project plus a classic Xamarin.Android head, `Xamarin.Forms` namespaces,
renderers and effects registered with `ExportRenderer`/`ExportEffect`, Resizetizer.NT or per-platform images) to one .NET
MAUI project: `Microsoft.Maui` namespaces, a `MauiProgram` builder, handlers instead of renderers, MAUI's own image and
font resources. The XAML pages and view models mostly carry over. `rwa prove` checks every screen against the original
on the same Android emulator, and `rwa flows run` checks what a user does. A screen is done when `rwa prove <screen>`
prints PASS.

## Guardrails

- Do not change the original app. It is the reference. Build-time edits (route hook, AOT off, one ABI) are listed in the
  pre-registration and change nothing a user sees.
- A screen is done only when `rwa prove <screen>` prints PASS. Never edit thresholds to make it pass.
- Keep a `MAPPING.md` next to the new app: every original file, the new file, every rule used.
- Build the original with classic Xamarin.Android and Mono, never retargeted to .NET 6+: that would already be half the port.

## Method

1. **Inventory.** List the Shell items and `Routing.RegisterRoute` calls (or the `NavigationPage` pushes), every
   `[assembly: ExportRenderer]`, `ExportEffect` and `Dependency` in the platform heads, and every package in both csproj files.
2. **Build the original once** with the toolchain of its date: `checklists/pre-port.md`. Capture it against itself before
   you register.
3. **Scaffold the .NET MAUI app.** One `net10.0-android` project, `MauiProgram.CreateMauiApp`, the original's resources.
4. **Port one screen.** Carry the original's XAML and C# over, then change what the platform change requires (`mappings/`).
5. **Check loop.** Run `rwa prove <screen>`, fix one cause per iteration, rerun.
6. **Report.** Run `rwa report` and `rwa report convert` to keep the proof with the port.

## Rules in this pack

Ids are short; the full id is `xamarin-forms-to-maui/<id>`. Cite them in your mapping rows. Every file below starts with front matter
(`when`, `level`, `check`, `evidence`) and every rule has an id; see `docs/rules/STYLE.md`.

| File | Phases | Areas | Rule ids |
|---|---|---|---|
| [checklists/done-when.md](checklists/done-when.md) | prove, signoff | all | `done-when.*` (3) |
| [checklists/per-unit.md](checklists/per-unit.md) | port, fix | all | `per-unit.*` (4) |
| [checklists/pre-port.md](checklists/pre-port.md) | plan, scaffold | all | `pre-port.*` (8) |
| [mappings/concepts.md](mappings/concepts.md) | port, fix | routing | `routing.*` (1) |
