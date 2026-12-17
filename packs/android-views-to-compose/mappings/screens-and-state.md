---
when: phase=plan|scaffold|port, mode=app, area=navigation|state|storage
level: must
check: rwa prove
evidence: examples/minimal-todo-compose/PREREG.md
---
# Android Views to Compose: screens, navigation and data

| id | Android Views | Compose | Why |
|---|---|---|---|
| screens.01 | one Activity per screen, extras in the Intent (`putExtra(TODOITEM, item)`) | one Activity, a route per original screen (`RwaRoute` extra for the proof), the same data passed as an id | the proof opens each screen cold; read the same stored data instead of a parcelled object |
| screens.02 | storage (`openFileOutput("todoitems.json")`, `SharedPreferences` names) | keep the original's file and preference names and JSON keys | the seed writes one fixture for both apps, and an installed user's data keeps working after the update |
| screens.03 | `startActivityForResult` between screens | a result callback or shared state | the behaviour (save on send, cancel on close) is ported, not the mechanism |
| screens.04 | the app's own light/dark setting in preferences | read the same preference | Minimal-Todo ignores the system night mode; its own setting decides. The seed follows the device's appearance |
| screens.05 | dates formatted with `SimpleDateFormat` and the device locale and time zone | the same patterns (`"MMM d, yyyy  h:mm a"`, two spaces) | the frame label must be the same string |
| screens.06 | logic that changes data on load (`setAlarms` clears a passed reminder date) | port it | the fixture's reminder dates are far in the future so both sides show them |
| screens.07 | the original needs a route hook to open a state (menu, dialog) for the proof | a small exported activity in a scratch copy of the original that starts the screen with the same extras; list it in PREREG and MAPPING | never change how a screen looks; one query parameter at most, so the link needs no quoting |
