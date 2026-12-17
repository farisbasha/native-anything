---
name: rwa-loop
description: Migrate, rewrite or port an app or backend with rewrite-anything: run rwa next, do the step it names, prove each unit with rwa prove. Use when asked to rewrite, migrate or port an app or backend, or to check that a port still behaves like the original.
---

## Migrating with rewrite-anything

You are porting software. A script decides when each step is done. Work like this:

- K1 Run `rwa next`. Do what it says, then run it again. It names the step, the rules, the file to produce and the check.
- K2 The original is the reference. Read it and run it. Never edit it. (G13)
- K3 A unit is done only when `rwa prove <unit>` reports PASS. Your own reading of the code or screen is not a result. (G16)
- K4 Never change thresholds, masks, tolerances, the corpus or waivers to get a PASS. If a difference is real and acceptable, run `rwa waiver propose`. A person decides. (G14)
- K5 One unit at a time. Change only files in the unit's paths or the shared paths in the plan. (G11)
- K6 Reproduce the original's behaviour, including its bugs. List improvements under `intended_differences` in the plan; do not make them silently. (G7)
- K7 Same data on both sides. Never compare a seeded side with an empty one. (G9)
- K8 When you state a fact about the original, quote the file: path:line and text copied from it, never from memory or from an example. When you use an API of the target framework, check it in the installed package or its docs, not from memory. (G1, G12)
- K9 If a unit cannot pass after honest attempts, run `rwa block <unit> --reason "..."` and go on. A blocked unit with a clear reason is a good result. A hidden difference is not. (G17)
- K10 Tell the user what the proof does not cover. (G22)

Bracketed ids are the gates `rwa` checks. `rwa rules show <id>` explains any rule id.
