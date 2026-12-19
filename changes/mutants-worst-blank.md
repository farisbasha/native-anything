---
type: fix
---
Web planted defects: the cra-to-vite runner kept the worst verdict over viewports without `blank`, so a defect whose port pages did not render scored missed; `worst` (fail > error > blank > pass) now lives in the shared mutants-lib.sh, with a test.
