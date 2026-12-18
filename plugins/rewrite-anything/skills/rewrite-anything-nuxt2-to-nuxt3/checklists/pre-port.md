---
when: phase=plan|scaffold, mode=web
level: should
check: review
evidence: https://github.com/nuxt/hackernews/blob/8b4413eb4388c3e0ac31cd53aa339084b604a9bd/package.json
---
# Before the port

- pre-port.01 The original builds and runs with its own toolchain: Nuxt 2.15 (webpack 4) builds under node 16; install from its own lockfile (`yarn.lock`: yarn 1 `--frozen-lockfile`) with install scripts off.
- pre-port.02 Tests of the original pass, or the failing ones are listed (the Hacker News original has none).
- pre-port.03 The same upstream data is available to both sides: replace a hard-coded third-party API address by one recorded line in the checkout, never by editing what the pages do with the answer.
- pre-port.04 Fix the server's clock as well as the page's: a server-rendered page writes times ("3 hours ago") from the server's `Date`, and the browser recomputes them from its own. Load one preload script on both sides (`NODE_OPTIONS=--require`).
- pre-port.05 List every Nuxt 2 hook and option the code uses (`asyncData`, `fetch` with or without a context argument, `validate`, `middleware`, `head`, `layout`, `key`, `transition`, `watchQuery`, `nuxtServerInit`, `serverMiddleware`, `plugins` with `inject`, `buildModules`): each has its own target in `mappings/`.
- pre-port.06 Call every server route of the original with a bad input before porting it, and note what comes back: the Hacker News original's h3 app sets an `onError` that only logs, so its errors are never answered and the request hangs.
- pre-port.07 Read the original's own address for server-side requests (`axios.baseURL`, `http.baseURL`): a server that calls itself on `localhost:3000` must listen there in its container.
