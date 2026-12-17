---
type: fix
---
API mode: the Flight decoder skips hint rows written without an id (`:HL[...]`), so a Next.js server action response that carries one is decoded instead of compared as raw text.
