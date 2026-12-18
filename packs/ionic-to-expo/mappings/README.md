# Mappings and their evidence

Every mapping in this pack must point at evidence: a proof run, a sample port, or an upstream doc.
A mapping without evidence is a guess and does not belong here. List each mapping file below with its
evidence. `rwa pack check` warns about a file with no evidence link, and the pack cannot be
`verified` until every file has one.

| Mapping | What it covers | Evidence |
|---|---|---|
| [concepts.md](concepts.md) | routes, tabs and guards of an Ionic Angular app | [app.routes.ts](https://github.com/ionic-team/ionic-conference-app/blob/d79ae17f7b3f5c272b3d446e04066cc88a774fc2/src/app/app.routes.ts) at the pinned commit |
