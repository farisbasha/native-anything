---
type: fix
---
Judge: a config error when the declared `flats` match no dominant colour (10 % or more) of either capture, so a dark run judged with the light flats fails instead of scoring every pixel as ink. `auto` and empty flats are unaffected. `rwa matrix` warns when a variant's appearance differs from the config's (its screens fail with that config error); prove such an appearance with its own config.
