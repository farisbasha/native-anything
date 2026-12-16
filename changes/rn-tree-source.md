---
type: feature
---
Web to Expo: a dev-only in-app tree source for React Native / Expo ports (`rwa-rn-tree`, copy one file into the port). It reports nested text spans, link and button as different roles, font sizes, colours and testIDs, so a `<strong>` run and a link can be checked; `uiautomator` stays as the fallback and the production bundle does not contain the module. The structural comparator gains a `span` finding when both sides can express spans.
