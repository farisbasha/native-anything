# Example: Angular RealWorld (original only)

The Angular RealWorld "Conduit" app by Thinkster (MIT), pinned at commit `a7a19c511b0b25aab1d929a4c0fe6ba55aaeff5c`:
https://github.com/gothinkster/angular-realworld-example-app/blob/a7a19c511b0b25aab1d929a4c0fe6ba55aaeff5c/.

No port is included: nobody has ported it with this pack yet. It is a good first proof because the same app exists in Vue
(see [vue-to-react](../../vue-to-react/examples/README.md)), the API is public and the fixtures for a deterministic mock
already ship in [../../vue-to-react/examples/conduit/mock-api](../../vue-to-react/examples/conduit/mock-api). Licences: [LICENSE.md](LICENSE.md).

Notes for whoever builds the proof:

- The app prefixes every request with `https://api.realworld.show/api` in `src/app/core/interceptors/api.interceptor.ts`. Point it
  at the local mock with a build-time substitution of that one line.
- Styles come from the `realworld` git submodule (`realworld/assets/theme/styles.css`). Initialise submodules before building.
- The app uses path routing, standalone components, signals and `@rx-angular/template`.
