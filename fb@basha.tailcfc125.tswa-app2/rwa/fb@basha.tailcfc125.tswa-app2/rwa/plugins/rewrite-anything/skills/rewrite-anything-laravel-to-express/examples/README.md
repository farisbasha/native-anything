# Example

The sample port lives in [examples/api-laravel-express](../../../examples/api-laravel-express): the Laravel
RealWorld backend by f1amy (MIT, commit `c14fb83`) on one side, the Express port on the other, a rig that runs
both in Docker, the parity config, the reports and the defects planted to test the checker.

Reproduce:

```bash
cd examples/api-laravel-express
export RIG_DIR=$PWD SPEC_DIR=$PWD/spec
git clone --depth 1 https://github.com/realworld-apps/realworld $SPEC_DIR
rig/rig.sh up
npx rewrite-anything parity api --config laravel-vs-express.api.json
rig/rig.sh down && rig/rig.sh clean-images
```

Licence: see [LICENSE.md](LICENSE.md).
