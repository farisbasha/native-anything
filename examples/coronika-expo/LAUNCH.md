# Launch check of the port (contrib.pack-app.05)

The port alone, on the registered device (hosted emulator API 34 `google_apis` x86_64, pixel_6, light), every registered
route opened by its deep link `coronikaexpo://<route>` after the seed. Config: `port-check/rewrite-anything.config.json`
(the port on both sides; the original neither built nor captured). Only the port's screenshots were looked at.

| Run | Port commit | Result |
|---|---|---|
| 50258612962 | `rn-expo/coronika-port` before "tab back behaviour" | 0 of 13 open: every link leaves the launcher in front (the app exits itself at start; PORT-LOG entry 11) |
| 50269815980 | after `backBehavior="history"` | 13 of 13 open and stay in front |

| Route | Opens | Seen on the port |
|---|---|---|
| `/dashboard` | yes | diary list, today highlighted, tab bar |
| `/day` | yes | today with two encounters |
| `/day?day=5` | yes | empty day with "no encounters" |
| `/encounter` | yes | empty add-encounter form |
| `/directory` | yes | five people, tabs, search |
| `/overview` | yes | totals and people |
| `/tips` | yes | tips list |
| `/menu` | yes | menu list and footer |
| `/settings` | yes | five switches |
| `/legal` | yes | privacy tab |
| `/export` | yes | export text and link |
| `/ventilation` | yes | countdown circle at 30:00 |
| `/tip-not-feeling-well` | yes | numbered symptoms, sources box |

Fixed after the second run, before the registered run, from these port screenshots: two header bars ("App" and the tab's
name) above every screen (PORT-LOG entry 12, rule nav.07).
