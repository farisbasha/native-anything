---
when: phase=scaffold|port|fix, mode=web, area=tests
level: should
check: review
evidence: https://vitest.dev/guide/migration/jest
---
# Jest (react-scripts test) to Vitest

Upstream: [Vitest, migrating from Jest](https://vitest.dev/guide/migration/jest). The web proof does not run tests: these rules
are checked by running the original's test files under Vitest (port log).

| id | Create React App | Vite | Why |
|---|---|---|---|
| test.01 | `react-scripts test` / `craco test` (Jest with jsdom, globals on) | `vitest` with `test.environment: "jsdom"` and `test.globals: true` | "Jest has their globals API enabled by default. Vitest does not"; without globals testing-library's automatic cleanup does not run either. |
| test.02 | `src/setupTests.ts` loaded by react-scripts | `test.setupFiles: ["src/setupTests.ts"]` | react-scripts finds the file by name; Vitest only loads what the config lists. |
| test.03 | Jest `moduleNameMapper` (`"^@/(.*)$": "<rootDir>/src/$1"`) | Nothing extra when the tests run through the Vite config: `resolve.alias` applies | Two alias lists drift apart; keep one. |
| test.04 | `jest.fn`, `jest.mock`, `jest.spyOn` | `vi.fn`, `vi.mock` (the factory returns every export), `vi.spyOn` | "Vitest doesn't have an equivalent to `jest` namespace." |
| test.05 | `__mocks__/` next to `node_modules` used automatically | Mock them in a setup file | Vitest does not load `<root>/__mocks__` automatically. |
