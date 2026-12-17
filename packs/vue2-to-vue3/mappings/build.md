---
when: phase=scaffold|port|fix, mode=web
level: should
check: review
evidence: https://vite.dev/config/shared-options
---
# Vue CLI and webpack to Vite

| id | Vue 2 | Vue 3 | Why |
|---|---|---|---|
| build.01 | `public/index.html` with `<%= BASE_URL %>` | `index.html` at the project root, `/` paths, `<script type="module" src="/src/main.ts">` | Vite does not run the lodash template; the `<%` text ends up in the page. Keep every `<link>` and `<meta>` of the original. |
| build.02 | imports without the `.vue` extension (`import UiToast from './UiToast'`) | write the extension | Vite does not resolve `.vue` by default. |
| build.03 | `@/` alias from Vue CLI | `resolve.alias: { '@': '/src' }` | |
| build.04 | `css.loaderOptions.scss.prependData` | `css.preprocessorOptions.scss.additionalData` | The shared variables and mixins must be prepended to every `<style lang="scss">` the same way. |
| build.05 | node-sass (libsass) | `sass` (Dart Sass) | Some output differs (colour notation, division, deprecated functions); compare the compiled CSS of a page, not only the look. |
| build.06 | `<style scoped>` with `/deep/` or `>>>` | `:deep(...)` | The old combinators are not supported by the Vue 3 compiler. |
| build.07 | static files in `public/`, assets imported from `src/assets` (fonts in a CSS file) | the same places; Vite rewrites `url()` in imported CSS | |

Sample: [vue.config.js](https://github.com/zmts/beauty-vuejs-boilerplate/blob/a6f8b7a06e9212b2ff25f52e9c7d75b4d728ec49/vue.config.js), [package.json](https://github.com/zmts/beauty-vuejs-boilerplate/blob/a6f8b7a06e9212b2ff25f52e9c7d75b4d728ec49/package.json), [public/index.html](https://github.com/zmts/beauty-vuejs-boilerplate/blob/a6f8b7a06e9212b2ff25f52e9c7d75b4d728ec49/public/index.html).
