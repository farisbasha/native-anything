---
type: feature
---
`rwa poster` and the brand build need Node 22 or later, because they drive Chrome over Node's global WebSocket. On Node 20 they now stop with that message instead of hanging with Chrome left running. The rest of `rwa` still runs on Node 20. `rwa poster --theme dark` renders the dark poster.
