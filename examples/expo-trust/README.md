# Recordings behind the web-to-Expo checks

Data only, used by `scripts/rejudge-expo.mjs` to judge earlier samples again when the checker changes. They are too large for the pack.

- `guarita-log/native-a|b/raw`: the in-app dump and the `uiautomator` tree of each state of the sixth sample's run (49904163199). The placed
  trees are in `packs/react-web-to-expo/proof/guarita-log/run`.
- `gymlog-hosted`: the element trees of both sides and the same raw files of gymlog's hosted run (49893035889).

No screenshots: painted colours are not measured from these files.

- `habit-tracker/captures`, `habit-tracker/rn-tree`: the third sample's element trees (`uiautomator` and in-app tree, both sides), moved here from the pack to make room for the eighth sample's port.
- `gymlog/rerun-inline-runs`, `gymlog/web-pre`: the fifth sample's re-run with inline text runs and its web pre-check captures, moved here from the pack (the pack has a 5 MB cap; nothing reads them).
- `todomvc/captures`: the fourth sample's element trees (both sides), moved here from the pack to make room for the twelfth sample's port.
