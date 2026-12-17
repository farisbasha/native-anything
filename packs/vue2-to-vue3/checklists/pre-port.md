---
when: phase=plan|scaffold, mode=web
level: should
check: review
evidence: https://github.com/zmts/beauty-vuejs-boilerplate/blob/a6f8b7a06e9212b2ff25f52e9c7d75b4d728ec49/package.json
---
# Before the port

- pre-port.01 The original builds and runs on this machine with its own toolchain. Vue CLI 4 with node-sass 4 needs node 14 or older and a native binding: run the build step alone under that node.
- pre-port.02 Tests of the original pass, or the failing ones are listed.
- pre-port.03 The same seed data is available to both sides.
- pre-port.04 Read the exact Vue 2 version in the lockfile (2.6 or 2.7): 2.7 already has the Composition API and `<script setup>`, 2.6 has neither.
- pre-port.05 List every use of the APIs Vue 3 removed (`$listeners`, `.sync`, `model:`, `$on`/`$once`/`$off`, `hook:`, `slot=`, `$slots.x[0]`, filters, `Vue.set`, `beforeDestroy`, `path: '*'`). Search with fixed strings (`grep -F`): a pattern with `$` in a regular expression matches nothing.
- pre-port.06 Find who listens on a global event bus before porting it: an installed bus with no listener is dropped, not ported.
