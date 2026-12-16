# Example: nextjs-realworld-expo

A port of the front end of [`likui628/next-fullstack-realworld-app`](https://github.com/likui628/next-fullstack-realworld-app)
(a Next.js 14 App Router implementation of the RealWorld "Conduit" blog, pinned at commit `896dad6`) to Expo SDK 58 with
Expo Router. It lives in [`examples/nextjs-realworld-expo`](../../../examples/nextjs-realworld-expo) in this repository, with
its gate scripts and `MAPPING.md`. The API it talks to is the Express extraction of the same app's back end
(`examples/api-nextjs-api-to-express`). Licences: [LICENSE.md](LICENSE.md).

The Next.js original is not copied. Get it from the URL above at the pinned commit; the API example builds and runs it.

## Reproduce

See [the example's README](../../../examples/nextjs-realworld-expo/README.md): seed both databases, capture the original
with `rwa web capture` twice, capture the port on a phone twice, compare with the noise floor.
