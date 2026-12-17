# Second application: pre-registration

Written 17 December 2026, **before any line of the port exists**. The original was built and captured (twice, at both viewports) to
choose the states and to check that they can be reached; nothing was ported and no Next.js code was run against it.

Why a second application: the first proof of this pack (Conduit) has markup shared by many frameworks, and it was served as a static
export. This one tests the parts of the pack its own proof page lists as "not exercised".

## Application

- [bartosiak/online-tennis-shop](https://github.com/bartosiak/online-tennis-shop), `frontend` workspace, pinned at
  `f27acb010f5ef6ad77ef9b26c65420231fb87bd3`. MIT (licence file read, copyright 2024 Damian Bartosiak). React 18, Vite 5, JavaScript,
  about 1,800 lines, react-router-dom 6 with `createBrowserRouter`.
- **No source edit.** The API address is the application's own `VITE_BACKEND_URL`; [build-original.sh](build-original.sh) sets it to the
  offline mock and checks that the checkout is untouched.
- Found with a code search for `createBrowserRouter` and `loader` in permissively licensed repositories. Not chosen: `alan2207/bulletproof-react`,
  whose repository already contains Next.js versions, so a port would not be a test of this pack.
  The source of three more was read and passed over because they use fewer of the untested features: `forge34/blog-frontend`,
  `JuliaShlykova/project-tracker-frontend` and `beefporky/GetAPet`. None of these was built, captured or ported; this is the first and only
  application tried.
- The repository's product photos and carousel pictures are not copied into this repository: the mock draws its own product pictures, and
  both builds take the carousel and icons from the pinned checkout.

| What the pack had not exercised | Here |
|---|---|
| CSS Modules | 26 CSS Modules, one per component |
| data-router loaders | five loaders, two of them with a param; two route actions |
| images | imported PNG with `srcSet`, imported SVG, SVG in CSS, pictures from the API |
| sign-in and state of one visitor | a token cookie with a role, a guard component, favourites in `localStorage` under a random visitor id |
| `BrowserRouter`-style addresses | all routes |
| `next start`, server components that fetch | the port must use both |
| **Still not exercised** | Tailwind, `useSearchParams`, TypeScript, per-route titles |

## States (first viewport, phone 384 x 762 and desktop 1280 x 900)

[flow.json](flow.json), 17 states, 34 results. "Without JavaScript" = the address of the state is loaded once more with JavaScript off and
the port must show the element tree of the original's loaded page.

| State | Reached by | Without JavaScript |
|---|---|---|
| home | page load, data from a loader | yes |
| category | deep link, loader with a param | yes |
| category-by-link | **client-side navigation** from the home page | yes |
| product | deep link, loader with a param | yes |
| product-add | a tap on "Add to cart"; the original calls the wrong function and the cart stays at 0, which the port must keep | no |
| cart-empty | page load | yes |
| favourites-empty | page load | yes |
| favourites-reloaded | heart button, then a full page load; the list comes back from `localStorage` | no: the server cannot read it |
| order-details, registration, login | page load | yes |
| login-invalid | empty form submitted | no |
| guard-signed-out | page load of `/products` without a session, ends on the sign-in form | yes |
| signed-in-menu | sign-in form, then the account menu | no: an open menu |
| admin-products | signed in, then a **direct load** of `/products` | yes: the session is a cookie |
| admin-edit | signed in, then a **direct load** of `/edit-product/:id`, form filled by an effect | no: filled after mount in the original |
| not-found | page load of an unknown path; the original has no catch-all route and shows the router's own error page | yes |

The clock of the flow is 2030-01-15. The default frozen clock (2 March 2026) is in the past for the browser's cookie jar: the original's
one-hour token cookie was dropped at once and all signed-in states silently showed the sign-in form. Found while preparing this
file. The clock is the same on both sides.

The original against its second capture: 0 px in all 34.

## What counts

A state passes only if **all** of these pass, with no waiver, no ignore rule and no hand-typed tolerance:

1. structure, default same-browser tolerances;
2. replica, pixel budget = the noise floor of the original (0 px if it stays clean);
3. console: no uncaught exception and no console error that the original does not have, hydration errors included;
4. without JavaScript: structure again, for the states marked yes.

The proof is the hosted run on `main` at `next start`. The application passes with 34 of 34, otherwise it fails and is recorded as failed.

Rules for the port: it is written from this pack's files and the application's source only. The numbers of the **first** complete local
run are kept as they are, before any fix. Every place where the pack was wrong or silent is logged; a fix after the first run is allowed
and is logged with what it fixed. No change to a comparator, a tolerance, the flow or this state list after the port starts; if one turns out to be
necessary it is reported here as a deviation with its reason.

The port is built while the API is **not** running, so product data in the server's HTML can only come from a fetch at request time.
Two extra seeded defects must be caught before the result counts: the loader's fetch moved into a browser effect (check 4), and a value
that differs between server and browser (check 3).

Not measured: scrolling, hover and focus, animations, submitting the order, registration, add and edit forms, deleting a product, sign-out,
the real Express and MongoDB backend, other browsers, streaming and caching behaviour.
