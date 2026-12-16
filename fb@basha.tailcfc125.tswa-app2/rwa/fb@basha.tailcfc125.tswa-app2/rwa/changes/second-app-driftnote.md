---
type: feature
---
**Second sample app: Driftnote** (`examples/driftnote-swiftui`, `examples/driftnote-compose`, licence checklist in
`LICENSES.md`): an MIT Expo notes app (tabs, lists, search, forms) pinned at one commit, with SwiftUI and Compose
ports in progress. `rwa inventory` now reads `useLocalSearchParams` query parameters (`/editor?id=`), and
`ios-proof.yml` takes the original app's repo, commit, bundle id and install command as inputs.

**iOS driver:** after the original's hierarchy is read (the target screen is up), the screenshot is retaken and
compared with the first one; a different frame (a launch or splash frame that looked stable) replaces it and is
confirmed again with backoff, and the run fails with a clear error if the screen never settles.
