# Example: Angular RealWorld (Conduit) to React

The Angular RealWorld "Conduit" app by Thinkster (MIT), pinned at commit `a7a19c511b0b25aab1d929a4c0fe6ba55aaeff5c`:
https://github.com/gothinkster/angular-realworld-example-app/blob/a7a19c511b0b25aab1d929a4c0fe6ba55aaeff5c/.
Nothing from it is copied except the stylesheet, the avatar and the favicon of its `realworld` submodule (MIT, see [LICENSE.md](LICENSE.md)),
which the port needs byte for byte; the logo is fetched at build time from the pinned commit and its hash is checked.

[conduit/](conduit) is the web proof folder: the pinned build of the original, a React port written with this pack, the flow
(10 states at two viewports), the offline mock API both apps read, the seeded defects and the gate script. Results and limits:
[../proof/README.md](../proof/README.md). The folder's contract is [docs/web-proofs.md](../../../docs/web-proofs.md).

Notes for whoever builds another Angular proof:

- The app prefixes every request with `https://api.realworld.show/api` in `src/app/core/interceptors/api.interceptor.ts`.
  `build-original.sh` replaces that one line with the address of the local mock before `ng build` and checks that it did.
- Styles and logos come from the `realworld` git submodule (`realworld/assets/theme/styles.css`); the build script initialises
  it at the commit the app pins.
- The lockfile is `bun.lock`: `build-original.sh` fetches bun from npm and runs `bun install --frozen-lockfile --ignore-scripts`.
- The app uses path routing, standalone components, signals, zoneless change detection and `@rx-angular/template`; it has no
  `**` route, so there is no not-found state.
