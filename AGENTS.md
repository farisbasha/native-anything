# AGENTS.md

Instructions for coding agents working **on this repository** (the `rwa` CLI and packs).
To **use** rewrite-anything to port an app, read `packs/expo-to-swiftui/SKILL.md` instead
(https://github.com/farisbasha/rewrite-anything/blob/main/packs/expo-to-swiftui/SKILL.md; the pack is
experimental and not in the npm package).

## Layout

- `src/cli.ts`: small dispatcher (`rewrite-anything`, `rwa`, `nativeany`). Commands live in `src/commands/` (table in `index.ts`: a new command is a new file plus one line); flags in `src/cli-options.ts`; help text in `src/cli-help.ts`. Older commands still have their body in `src/commands/legacy.ts`: move one out when you touch it.
- `src/core/frameworks/`: `FrameworkAdapter` interface (types.ts), adapters (`nextjs.ts`, `react-web.ts`), shared scanners (common.ts), `rwa routes` exports (export.ts). Static only. Guide: docs/assess-frameworks.md.
- `src/core/assess/`: `rwa assess` (detect.ts manifests, assess.ts counts + effort model, web.ts Next/React web section, render.ts card/md/svg).
- `src/core/`: engine-neutral parts. `config.ts` (loads `rewrite-anything.config.json` or the
  legacy `nativeany.config.json`), `scoring.ts` (thresholds + verdict), `records.ts` (run
  records on disk), `report/` (HTML board, GIF, parity report v0 adapter), `schema/` (parity
  report JSON Schema + validator), `util/`.
- `src/modes/app/`: app mode. `run.ts` (parity run), `comparators/` (pixel ink, element
  frames), `drivers/ios/` (simctl, capture, Maestro), `profiles/rn-expo/` (inventory scan,
  original-app build), `profiles/swiftui/` (native build), `doctor.ts`.
- `src/mcp/`: the MCP server (`rwa mcp`): `protocol.ts` (JSON-RPC over stdio, zero deps), `tools.ts`, `summary.ts`, `packs.ts`, `exec.ts` (long runs spawn the CLI). `npm run smoke:mcp` is the scripted check.
- `src/agents/`: `rwa init` (writes agent files into a user's project) and `rwa agents sync` (generates `plugins/rewrite-anything`, `.claude-plugin/marketplace.json`, `llms-full.txt`). Templates in `templates/agents/`. After changing a template, a pack's SKILL.md, `llms.txt` or `docs/agents.md` run `node dist/src/cli.js agents sync`; CI checks it is current.
- `src/core/packs/`: pack tools (`check.ts` status ladder + lint, `catalog.ts`, `scaffold.ts`). `templates/` holds what the scaffolders copy.
- `packs/expo-to-swiftui/`: the gold pack (pack.yaml, SKILL.md, mappings, checklists, snippets). The pack catalog is generated, never committed: `rwa pack catalog`. `PACKS.md` is a short hand-written page.
- `docs/packs/`: STYLE.md and WRITING-A-PACK.md for contributors.
- `examples/streakly-swiftui/`: the sample port, its parity board and `parity-report.v0.json`.
- `test/`: unit tests (`node:test`), fixtures for the inventory scanner.

## Commands

```
npm ci
npm run lint        # biome
npm run typecheck   # tsc --noEmit
npm test            # builds, then node --test
node dist/src/cli.js pack check --all && node dist/src/cli.js pack catalog > /dev/null
```

Unit tests run on any OS. Simulator features need macOS, Xcode, an iOS runtime and Maestro.

## Rules

- Node >= 20, TypeScript, ESM. Runtime dependencies stay minimal (pngjs, pixelmatch, yaml).
- Do not change default thresholds or the ink / cluster definitions without a parity run that
  shows why (before and after numbers), and update `packs/expo-to-swiftui/checklists/thresholds.md`.
- A new layout rule in `mappings/layout-rules.md` needs evidence from a parity run.
- `RNLayout.swift` exists twice (pack snippet and the sample); keep them identical.
- Never commit screenshots of private apps. Sample images come from the MIT-licensed Streakly port.
- Commit messages: short, imperative, plain.
