---
name: rewrite-anything-spring-to-nestjs
description: Port a Spring backend to Nestjs one endpoint at a time and check each response against the original. Use when asked to rewrite, migrate or port a Spring service (or some of its endpoints) to Nestjs.
---

# Spring to Nestjs

TODO(pack): one paragraph in the imperative. Say what you port, what checks it, and when an endpoint
is done. Copy the shape of `packs/expo-to-swiftui/SKILL.md`.

## Guardrails

- Do not change the original service. It is the reference.
- An endpoint is done only when the same request returns the same response from both services.
- Keep a `MAPPING.md` next to the new service: every original file, the new file, every rule used.
- TODO(pack): add the guardrails that are specific to Spring and Nestjs (database, auth, queues).

## Method

1. **Inventory.** TODO(pack): how to list routes, models and background jobs of a Spring service.
2. **Run the original once.** TODO(pack): the exact commands, and the traps you hit.
3. **Scaffold the Nestjs service.** TODO(pack): what to create first.
4. **Port one endpoint.** TODO(pack): read the original handler and everything it calls, then use `mappings/`.
5. **Compare.** TODO(pack): how to send the same request to both and diff the responses and side effects.
6. **Report.** Keep the comparison output with the port.
