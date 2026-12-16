# Packs

A pack is the unit of contribution: knowledge an agent follows to port one pair, in one fixed shape (see
[WRITING-A-PACK.md](docs/packs/WRITING-A-PACK.md) and [STYLE.md](docs/packs/STYLE.md)). Each folder in
[packs/](packs) is one pack.

## The catalog

The table of packs (status, maintainers, tested versions, proof) is **generated, not committed**, so two pack pull
requests never conflict on it:

```sh
rwa pack catalog              # print it
rwa pack catalog --json       # the machine-readable index
rwa pack check --all          # the checks behind every status
```

It is also built for the docs site.

## Status is computed, not taken on trust

- **experimental**: structurally valid. Not shipped in the npm package; read it in this repository.
- **verified**: a valid parity report, reproduced in this project's CI.
- **stable**: verified, two or more maintainers, and a report from the last 180 days.

Want a pack that is not here? Ask in [Discussions](https://github.com/farisbasha/rewrite-anything/discussions) (category
"Migration requests") or [write the pack](docs/packs/WRITING-A-PACK.md).
