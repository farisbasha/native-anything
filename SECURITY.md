# Security

## Supported versions

| Version | Supported |
| --- | --- |
| 0.2.x (pre-release, `latest` and `next` on npm) | Yes |
| 0.1.x (the package under its previous name) | No, upgrade to 0.2.x |

## Reporting a vulnerability

Report privately. Do not open a public issue or discussion.

1. Open <https://github.com/farisbasha/rewrite-anything/security/advisories/new> (Security tab, "Report a vulnerability").
2. Include the version (`rwa --version`), what you did, what happened, and what you expected.

GitHub private reporting is the only channel for now. A project mailbox will be added here when the project
has one.

**Response targets** (targets, not promises; this is a small project):

| Step | Target |
| --- | --- |
| Acknowledge your report | 72 hours |
| First assessment (accepted, need more, or not a vulnerability) | 7 days |
| Fix or mitigation for a confirmed high-severity issue | 30 days |

We credit reporters in the advisory unless you ask us not to. Please give us the time above before you publish.

## What counts

The [threat model](docs/threat-model.md) lists the four surfaces: the CLI, packs and agent instructions, CI proofs,
and the npm package. In short:

- **Config files and packs are code.** The CLI runs the `build`, `seed` and database `command` hooks written in
  `rewrite-anything.config.json` (or the legacy `rewrite-anything.config.json`). That is by design: read a config before
  you run it, exactly as you would a Makefile. A pack is instructions that your agent will follow with your
  permissions, so read `SKILL.md`, `AGENTS.md` and the `commands` list of any pack before you use it.
- In scope: a way to make the CLI run something the config did not name; a pack or report that escapes
  `rwa pack check` or `rwa report validate` and has an effect; credentials reaching reports or logs; a
  listener that binds beyond loopback by default; a way to fake a passing verdict through the judge's inputs;
  a problem in the npm package (install scripts, unexpected files).
- Out of scope: "a malicious config runs commands" (see above); findings that need an attacker who already
  controls your machine; missing hardening of sample apps under `examples/`.

## Network and local tools

Not "no network calls". Precisely:

- App mode runs local tools (`xcrun simctl`, `xcodebuild`, `adb`, `maestro`, `ffmpeg`, a headless Chrome for the web
  driver) and talks only to them and to the app under test on the device or on `127.0.0.1`.
- API mode sends the corpus requests you configure to the old and the new backend URLs you configure, and runs
  its SMTP and HTTP sinks on `127.0.0.1`. It opens the database only through a read-only guard.
- The CLI has no telemetry and does not contact any project server.
