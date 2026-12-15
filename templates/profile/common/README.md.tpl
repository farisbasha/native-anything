# Profile: {{framework}}

A profile teaches the engine how to build, run and read one framework. It is code, so it needs a
maintainer review and tests. Packs (data) sit on top of profiles.

## To do

- [ ] `build.ts`: build or start the {{framework}} app so the driver can open it (TODO(profile)).
- [ ] `inventory/modules.ts`: fill `MODULE_TABLE` with the packages that need a counterpart.
- [ ] A scanner in `inventory/` that lists screens or routes. Mirror `rn-expo/inventory/scan.ts`.
- [ ] `test/profile-{{framework}}.test.ts`: replace the `test.todo` lines with real tests on a small fixture.
- [ ] A fixture app under `test/fixtures/` (a few files; keep it tiny and licence-clean).
- [ ] A pack that uses this profile: `rwa new pack {{framework}}-to-<target>`.

Never run code from a contributed pack or sample on a maintainer machine: profiles may only run
commands that the user's own config names.
