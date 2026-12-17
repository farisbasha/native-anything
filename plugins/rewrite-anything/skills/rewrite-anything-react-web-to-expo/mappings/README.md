# Mappings and their evidence

Every mapping in this pack must point at evidence: a proof run, a sample port, or an upstream doc.
A mapping without evidence is a guess and does not belong here. Rows come from two sample
ports (a five-state single-page app and a five-route router app), checked on one Android phone. See [proof/README.md](../proof/README.md).

| Mapping | What it covers | Evidence |
|---|---|---|
| [layout-and-text.md](layout-and-text.md) | CSS layout, type, shadows, Unicode icons, ruby text to React Native styles | Sample port: [source](../examples/shiyi-expo/src), [compare runs](../proof/README.md) |
| [accessibility.md](accessibility.md) | Accessible names, roles, aria-hidden to accessibilityLabel and accessibilityRole | Sample port: [HomePage](../examples/shiyi-expo/src/pages/HomePage.tsx), uiautomator dumps in [proof](../proof/README.md) |
| [determinism.md](determinism.md) | Frozen clock, seeded random, storage, Metro caching | Sample port: [determinism.ts](../examples/shiyi-expo/src/determinism.ts), [web driver](../../../src/modes/app/drivers/web/capture.ts) |
| [routing.md](routing.md) | react-router routes, layouts, params, redirects, links and dialogs to Expo Router | Second sample port: [notes-expo](../examples/notes-expo/app), [proof](../proof/README.md) |
| [bootstrap-pages.md](bootstrap-pages.md) | react-bootstrap grid, headings, buttons, labels, select and markdown on a phone | Second sample port: [notes-expo](../examples/notes-expo), [proof](../proof/README.md) |
| [text-structure.md](text-structure.md) | Block elements vs inline runs: separate `Text` or nested `Text`; no invented texts | Fifth sample port: [gymlog-expo](../examples/gymlog-expo), [README](../proof/gymlog/README.md), web driver `inline-runs` test |
| [stacking.md](stacking.md) | Rows and stacks: flex default row, block default column, copying the arrangement from the web tree | Fifth sample port: [gymlog-expo](../examples/gymlog-expo), [README](../proof/gymlog/README.md) |
| [forms.md](forms.md) | Labels, placeholders, selects and accessible names of form fields | Fifth sample port: [gymlog-expo](../examples/gymlog-expo), [README](../proof/gymlog/README.md) |
| [tailwind.md](tailwind.md) | Reading Tailwind: spacing, type, weight, radius, colours with alpha, variants, preflight | Sixth sample: [guarita-log-expo](../examples/guarita-log-expo), [run](../proof/guarita-log/run/README.md), built CSS of the pinned commit |
