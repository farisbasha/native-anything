# Example

The reference port for this pack is [`examples/nextjs-realworld-hono`](../../../examples/nextjs-realworld-hono):
the same Next.js 14 backend as the Express pack, extracted into Hono (TypeScript, Node adapter). It shares the
database mapping, the corpus and the rig with [`nextjs-realworld-express`](../../../examples/nextjs-realworld-express);
only `new/` differs. `rig.sh` takes `NEW_SRC=<dir>` to run another port.

Licence: see [LICENSE.md](LICENSE.md).
