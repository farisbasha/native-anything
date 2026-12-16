---
type: fix
---
Web to Expo check: text frames are compared as layout boxes when both trees declare them (web driver, in-app React Native tree; `capabilities.textBox`), with the declared colours, instead of mixing layout boxes with ink read from a screenshot; `uiautomator` pairs keep the ink measurement. `--text-box layout|ink` forces one. Screen-reader-only text (`sr-only`, clipped, 1 px, `font-size: 0`) is marked `visuallyHidden` by the web driver and checked only against accessibility labels. The in-app tree lists a label-only view as a label node. The todomvc port pads its root by the top inset.
