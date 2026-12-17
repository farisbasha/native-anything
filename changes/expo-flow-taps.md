---
type: fix
---
Web to Expo capture on Android: a flow's tap goes to the control the app declares in its in-app tree (a pressable Text link is a control even when uiautomator does not call it clickable), scrolls it into view first as the web driver does, and typing no longer leaves the device out of touch mode (which made the next launch focus and scroll a table).
