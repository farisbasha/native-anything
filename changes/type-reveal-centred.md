---
type: fix
---
Web to Expo capture: before typing, the Android capture brings a field into view the way Chrome's `focus()` does on the web side (not at all when it is fully visible, else centred), with an exact scroll of the main scroll view (`scrollBy` in the in-app walker), instead of swiping 40 % of the screen at a time.
