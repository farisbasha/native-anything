---
type: feature
---
`rwa detect [dir] [--json]`: finds every project in a folder (JS/TS, Python, PHP, Ruby, Java/Kotlin, Swift, Dart, Go, C#, Rust; 32 frameworks) with language, framework, version, kind, build/run/test commands, ports, database, auth and file evidence; reads monorepos (workspaces, pnpm, turbo, nx, compose). Reads files only. Extendable without a pull request: `detector` is a new command-adapter kind (`rwa new detector <id>`, `rwa conformance detector`, `rwa detect --detector "<command>"`).
