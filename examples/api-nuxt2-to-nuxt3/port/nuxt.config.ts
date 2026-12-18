// Nuxt 3 port of nuxt/hackernews (nuxt.config.js at 8b4413eb). `head` became `app.head` (head.01); the meta tags, the icon links
// and the manifest that @nuxtjs/pwa wrote are listed here by hand, because that module has no Nuxt 3 version (config.01).
// `serverMiddleware` became the routes in server/ (server.01), `plugins` the files in plugins/ (plugins.01), `@nuxtjs/axios`
// became $fetch (data.06), and `render` is gone (config.03).
export default defineNuxtConfig({
  compatibilityDate: '2026-12-01',
  devtools: { enabled: false },
  telemetry: false,
  modules: ['@pinia/nuxt'],
  // Vue 2's compiler (vue-loader 15 in Nuxt 2) kept a space where a template has whitespace between two tags; Vue 3's default
  // `condense` drops whitespace that holds a line break, and the header's links moved 4 px closer (build.01)
  vue: { compilerOptions: { whitespace: 'preserve' } },
  app: {
    head: {
      htmlAttrs: { lang: 'en' },
      titleTemplate: 'Nuxt HN | %s',
      meta: [
        { property: 'og:image', content: 'https://user-images.githubusercontent.com/904724/58238637-f189ca00-7d47-11e9-8213-ae072d7cd3aa.png' },
        { property: 'twitter:card', content: 'summary_large_image' },
        { property: 'twitter:site', content: '@nuxt_js' },
        { charset: 'utf-8' },
        { name: 'viewport', content: 'width=device-width, initial-scale=1' },
        { name: 'mobile-web-app-capable', content: 'yes' },
        { name: 'apple-mobile-web-app-title', content: 'Nuxt Hacker News' },
        { name: 'description', content: 'HackerNews clone built with Nuxt.js' },
        { name: 'theme-color', content: '#2F495E' },
        { name: 'og:type', property: 'og:type', content: 'website' },
        { name: 'og:title', property: 'og:title', content: 'Nuxt Hacker News' },
        { name: 'og:site_name', property: 'og:site_name', content: 'Nuxt Hacker News' },
        { name: 'og:description', property: 'og:description', content: 'HackerNews clone built with Nuxt.js' },
      ],
      link: [
        { rel: 'icon', type: 'image/x-icon', href: '/favicon.ico' },
        { rel: 'shortcut icon', href: '/icon.png' },
        { rel: 'apple-touch-icon', href: '/icon.png', sizes: '512x512' },
        { rel: 'manifest', href: '/manifest.json' },
      ],
    },
  },
})
