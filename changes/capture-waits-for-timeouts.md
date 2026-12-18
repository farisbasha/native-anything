---
type: change
---
`rwa web capture` waits after every load and action for the page's own timeouts of up to 5 s (a toast, a flash message) before it captures, and the Expo capture script captures a state no sooner than 6.5 s after its last action. A native capture cannot be taken inside such a timeout, so transient UI shorter than that is no longer compared on either side.
