# API proof: an invoicing application, CodeIgniter 3 to Laravel 13

What the proof is and what counts: [PREREG.md](../../packs/codeigniter-to-laravel/proof/PREREG.md). The original is named there only
to say what it is.

| File | What it is |
| --- | --- |
| `pins.env` | the original's repository and commit |
| `rig/rig.sh`, `rig/Dockerfile.old`, `rig/Dockerfile.new` | builds the original (the web proof's `build-original.sh`) and the port (its `build-port.sh`); each side runs with its own MariaDB, reset by recreating the database inside the running server |
| `codeigniter-vs-laravel.api.json` | the proof: 114 requests, ten logical tables (the schema included), cookies, the access matrix |
| `aa.api.json` | the same requests with the original on both sides (`RWA_RIG_AA=1`), the A/A check of the request list |
| `port/` | the Laravel 13 port |
| `results/` | the committed report of the proof |

Run it (Docker, Node 22, a build of `rwa`):

```bash
export PAIR_DIR=$PWD/examples/api-codeigniter-to-laravel
examples/api-codeigniter-to-laravel/rig/rig.sh build-old
examples/api-codeigniter-to-laravel/rig/rig.sh build-new
node dist/src/cli.js prove api --config examples/api-codeigniter-to-laravel/codeigniter-vs-laravel.api.json
examples/api-codeigniter-to-laravel/rig/rig.sh down
```
