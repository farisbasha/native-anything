# Example

The sample port is `examples/api-django-to-fastapi` in the rewrite-anything repository: the Django Ninja RealWorld
backend by c4ffein (MIT, commit `33b88f1`) on one side, the FastAPI port on the other, a rig that runs both in Docker,
the proof config, the port and the committed report. Licence: see [LICENSE.md](LICENSE.md).

Reproduce (Docker, Node 20 or newer, git, curl):

```bash
npm ci && npm run build
scripts/api-proof/run.sh examples/api-django-to-fastapi out
```
