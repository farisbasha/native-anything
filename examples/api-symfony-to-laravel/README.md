# API proof: Symfony Demo application, Symfony 7.4 to Laravel 13

Pre-registered, not run yet: there is no port in this folder, so there is no `proof.json` and the hosted workflow does not pick it up.
What the proof is and what counts: [PREREG.md](../../packs/symfony-to-laravel/examples/symfony-demo/PREREG.md).

| File | What it is |
| --- | --- |
| `pins.env` | the original's repository and commit |
| `rig/rig.sh`, `rig/Dockerfile.old` | builds the original (with the web proof's `build-original.sh`), starts each side on a fresh copy of its database behind an nginx proxy that sends `Host: demo.test` |
| `symfony-vs-laravel.api.json` | the proof: 135 requests, eight logical tables (the schema included), mail, cookies, the access matrix |
| `aa.api.json` | the same requests with the original on both sides (the A/A check of the request list; `RWA_RIG_AA=1` starts the original as `new`) |
| `normalisers/source-code.mjs` | the one declared difference: the text of the "Show code" modal, replaced on both sides alike |

Run the A/A check (Docker, Node 22, a build of `rwa`):

```bash
export PAIR_DIR=$PWD/examples/api-symfony-to-laravel
examples/api-symfony-to-laravel/rig/rig.sh build-old
node dist/src/cli.js prove api --config examples/api-symfony-to-laravel/aa.api.json
examples/api-symfony-to-laravel/rig/rig.sh down
```

Results: PREREG.md, "A/A runs".
