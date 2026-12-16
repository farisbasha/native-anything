---
title: Pack manifest schema
slug: reference/pack-schema
description: The pack.yaml fields, generated from the JSON Schema.
sidebar:
  order: 3
---

Every pack folder has a `pack.yaml`. Check it with `rwa pack check`. How to write one: [Writing a pack](/rewrite-anything/packs/writing-a-pack/).

Schema id: `https://github.com/farisbasha/rewrite-anything/blob/main/src/core/schema/pack.v0.json`. Top-level fields:

| Field | Type | Required | Meaning |
| --- | --- | --- | --- |
| `schema_version` | `0` | yes | Version of this pack schema the pack targets. |
| `id` | `string` | yes | <from>-to-<to>, lower case. Must equal the pack's folder name. |
| `title` | `string` | yes |  |
| `mode` | `app`, `api`, `lib` | yes |  |
| `from` | `side` | yes |  |
| `to` | `side` | yes |  |
| `profiles` | `array` | no | Profiles (per-framework build/run/capture code in the engine) this pack relies on. |
| `driver` | `string` | no | Driver (per platform) used to run and observe both sides. |
| `comparator` | `string` | no |  |
| `status` | `experimental`, `verified`, `stable` | no | Ignored. The status is computed from the proof ledger: experimental (no counting ledger entry), verified (the latest attested proof passes), stable (verified, two maintainers, three passing proofs in a row). |
| `maintainers` | `array` | yes |  |
| `targets_schema` | `object` | no |  |
| `entry` | `object` | no |  |
| `examples` | `object` | yes |  |
| `commands` | `array` | no | Every shell command the pack asks an agent to run, declared up front so reviewers can read them. |
| `proof` | `object` | no |  |

