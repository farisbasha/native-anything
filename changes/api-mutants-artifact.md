---
type: fix
---
Security: the seeded-defect workflow uploaded the whole runner temp folder, which included the checkout's git credentials file (the job token, valid only while the job runs). It now uploads only its results and checks out without persisting credentials; a test forbids uploading the whole temp folder.
