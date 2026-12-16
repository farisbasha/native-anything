# Mapping file template

Keep `MAPPING.md` next to the native app. Update it in the same change as the code.

```markdown
# <App> -> Jetpack Compose mapping

Original: <repo>@<commit> (license). Native: this folder.

## Files
| Original | Compose | Status |
|---|---|---|
| src/constants/theme.ts | Theme.kt | ported |
| src/app/settings.tsx + components/settings-screen.tsx | Screens.kt (SettingsScreen) | PASS (#4, ink 98.9%) |

## Native modules
| Package | Replacement | Notes |
|---|---|---|
| expo-sqlite/kv-store | JSON file in filesDir | same shape as `habits-app/v1` |

## Layout rules used
- RNSwitch (hosted SwitchCompat) for Settings > Reminders.

## Calibrated offsets (each needs a run that shows the gain)
| Where | Offset | Before -> after |
|---|---|---|
| back glyph | y +1 dp | ink 94.9% -> 99.8% (settings #4 -> #5) |

## Not ported / differences
- Reminder scheduling (notifications) not ported yet.
```
