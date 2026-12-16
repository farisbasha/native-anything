# Example

The sample port lives in [examples/api-django-express](../../../examples/api-django-express): the Django Ninja
RealWorld backend by c4ffein (MIT, commit `33b88f1`) on one side, the Express port on the other, a rig that runs
both in Docker, the parity config, the reports and the defects planted to test the checker.

Reproduce:

```bash
cd examples/api-django-express
export RIG_DIR=$PWD SPEC_DIR=$PWD/spec
git clone --depth 1 https://github.com/realworld-apps/realworld $SPEC_DIR
rig/rig.sh fetch
rig/rig.sh up
npx rewrite-anything parity api --config django-vs-express.api.json
rig/rig.sh down && rig/rig.sh clean-images
```

Licence: see [LICENSE.md](LICENSE.md).
