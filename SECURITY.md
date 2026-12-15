# Security

## Supported versions

| Version | Supported |
| --- | --- |
| 0.1.x | Yes |

## Reporting a vulnerability

Please report privately through GitHub security advisories:
https://github.com/farisbasha/rewrite-anything/security/advisories/new

Do not open a public issue for a vulnerability. Include steps to reproduce and the version. I will reply as soon as I can.

## Scope notes

- The CLI runs the `build` and `seed` shell commands from `nativeany.config.json`. This is by design. Treat a config file like code and do not run one you do not trust.
- The CLI runs only local tools: `xcrun simctl`, `maestro`, `ffmpeg` and `xcodebuild`.
- It makes no network calls and has no telemetry.
