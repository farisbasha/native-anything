# Mappings and their evidence

Every mapping in this pack points at evidence: a proof run, a sample port, or an upstream doc. The port of the Symfony Demo application
has not started (see [the pre-registration](../examples/symfony-demo/PREREG.md)); its rules are added here from the port log, each with
its evidence.

| Mapping | What it covers | Evidence |
|---|---|---|
| [original-behaviour.md](original-behaviour.md) | What the pinned original does on the wire that a port must keep (CSRF, sessions, status codes, the Live Component checksum) | [PREREG.md](../examples/symfony-demo/PREREG.md) (A/A runs 49973503220, 49976866947) and the pinned source files it names |
