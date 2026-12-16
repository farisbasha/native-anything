---
type: fix
---

The web capture driver now reads colours written in oklch(), lab(), color() and color-mix() (Tailwind 4 uses oklch for every palette colour). Before, such backgrounds were reported as white and such text colours were missing, so dark Tailwind 4 pages were compared against the wrong colours.
