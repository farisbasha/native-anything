# Mapping file template

Keep `MAPPING.md` next to the native app. Update it in the same change as the code.

```markdown
# <App> -> SwiftUI mapping

Original: <repo>@<commit> (license). Native: this folder.

## Files
| Original | SwiftUI | Status |
|---|---|---|
| src/constants/theme.ts | Sources/Theme.swift | ported |
| src/app/settings.tsx + components/settings-screen.tsx | Sources/SettingsScreen.swift | PASS (#4, ink 98.9%) |

## Native modules
| Package | Replacement | Notes |
|---|---|---|
| expo-sqlite/kv-store | JSON file in Documents | same shape as `habits-app/v1` |

## Layout rules used
- RNText for the empty-state paragraph (wrapping).
- RNSwitch for Settings > Reminders (calibrated, run settings #2).

## Calibrated offsets (each needs a run that shows the gain)
| Where | Offset | Before -> after |
|---|---|---|
| icon grid emoji (22 pt) | x -1/3 pt | ink 94.9% -> 99.8% (new #4 -> #5) |

## Not ported / differences
- Reminder scheduling (notifications) not ported yet.
```
