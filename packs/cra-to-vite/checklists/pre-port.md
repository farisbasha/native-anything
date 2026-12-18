---
when: phase=plan|scaffold, mode=web
level: should
check: review
evidence: https://github.com/johndatserakis/koa-react-notes-web/blob/16036b6f5d8cf270c8ed72cd00377f7ed169ced9/package.json
---
# Before the port

- pre-port.01 The original builds on this machine with its own toolchain. react-scripts 3 and 4 (webpack 4) with node-sass 4 need node 14 and a native binding for the build step (node-sass 4.14.1 has no binding for node 16 or later, and none for arm64 Macs).
- pre-port.02 Tests of the original pass, or the failing ones are listed.
- pre-port.03 The same seed data is available to both sides.
- pre-port.04 Read the build wrapper first: `react-scripts`, `craco` (`craco.config.js`) or `react-app-rewired` (`config-overrides.js`). Every entry of a wrapper config is a behaviour to carry over (`build.02`).
- pre-port.05 List every build-time variable the code reads (`grep -rnF "process.env." src`) and every place that sets one: `.env*` files, the build script, CI, the host's settings. Each gets the new name in all of them (`env.01`, `env.02`).
- pre-port.06 List what the build emits besides the bundle (`build/service-worker.js`, `precache-manifest.*.js`, `asset-manifest.json`) and check whether the code uses it before porting it: react-scripts 3 emits a service worker even when nothing registers it.
