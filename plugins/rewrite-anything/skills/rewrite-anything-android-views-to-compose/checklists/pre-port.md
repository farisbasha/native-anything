---
when: phase=plan|scaffold, mode=app
level: must
check: review
evidence: examples/minimal-todo-compose/PREREG.md
---
# Before the port

- pre-port.01 The original builds from a pinned commit with its own Gradle wrapper and the JDK it needs (Gradle 4.x and Android Gradle plugin 3.x need JDK 8); unpublished dependencies are replaced by their pinned source, and every build edit is listed.
- pre-port.02 The original targets an old SDK? Android shows a system warning over it; `rwa` acknowledges it once after install. Below targetSdk 26 Android letterboxes it on tall screens: prove on a 16:9 device (`emu_profile=pixel_2`).
- pre-port.03 A route hook in a scratch copy opens every screen and state (menus, dialogs) with the same extras the app passes, one query parameter at most.
- pre-port.04 The same fixture goes into both apps through the original's own files and preference names (`run-as`, debuggable Release builds).
- pre-port.05 Screens, appearances and planted defects (with the region each one changes) are pre-registered before the port shows any screen.
- pre-port.06 The original's noise floor is measured on every screen; a blinking caret or an animation is measured, never masked.
