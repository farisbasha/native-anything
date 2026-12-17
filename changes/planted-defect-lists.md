---
type: feature
---
Trust: planted-defect lists, written and committed before any run, for five more API packs (express-to-fastify, django-to-fastapi, flask-to-fastapi, laravel-to-express, spring-to-nestjs: 14 each) and seven more web defects for angular-to-react and react-vite-to-nextjs. A hosted workflow (web-mutants.yml) runs a web example's mutants.sh and keeps the table as an artifact. The API rigs gained `restart new` for the seeded-defect runner.

App ports: the Streakly Compose port gains 15 planted defects (`defect-patches.json`, scored through `defects.json` by the hosted emulator proof with `defects: true`), planted by `scripts/android-defect-patch.mjs` when `build.sh` runs with `RWA_DEFECT=<id>`.
The Streakly Flutter port gets 15 as well (its `build.sh` rebuilds instead of reusing an earlier APK when a defect is planted or restored).
The Streakly SwiftUI port gets 16, run by a new `defects` input of the hosted iOS proof (`scripts/ios-defects.sh`).
