---
type: fix
---
The discover eval no longer scores a file that fails `rwa validate` like a valid one: such a file is capped at 50 (`rawScore` keeps the mean). The committed discover report is scored again offline with that rule (no new runs): playbooks 85.1, bare 84.9, still no consistent difference.
