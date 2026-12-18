---
type: fix
---
Android app proofs: when the installed port is signed with another key, `adb install -r` refused the new build and the old one was captured; the port is now uninstalled and installed again (the original is never touched). Planted-defect runs: a defect whose proof stopped before judging is scored as an error instead of taking the clean port's earlier result.
