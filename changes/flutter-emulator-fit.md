---
type: fix
---
The Streakly Flutter port now finds every element of the original on the hosted Android emulator (text boxes and baselines come from Android, one accessibility element per text, boxes and text on whole device pixels): ink match 91.9 to 97.0 % against 81.6 to 92.1 % before, none passing yet. The emulator keeps Android's default animation scales, because with them at 0 the original itself did not settle.
