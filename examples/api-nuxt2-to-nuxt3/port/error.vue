<template>
  <!-- The built-in error page of @nuxt/vue-app 2.15.6 (.nuxt/components/nuxt-error.vue of the original's build), rendered where
       the page goes, inside the default layout, as Nuxt 2 did (pages.04). -->
  <AppLoading />
  <div id="__layout">
    <NuxtLayout>
      <div role="main" class="__nuxt-error-page">
        <div class="error">
          <svg xmlns="http://www.w3.org/2000/svg" width="90" height="90" fill="#DBE1EC" viewBox="0 0 48 48">
            <path d="M22 30h4v4h-4zm0-16h4v12h-4zm1.99-10C12.94 4 4 12.95 4 24s8.94 20 19.99 20S44 35.05 44 24 35.04 4 23.99 4zM24 40c-8.84 0-16-7.16-16-16S15.16 8 24 8s16 7.16 16 16-7.16 16-16 16z" />
          </svg>

          <div class="title">{{ message }}</div>
          <p v-if="statusCode === 404" class="description">
            <AppLink class="error-link" to="/">Back to the home page</AppLink>
          </p>

          <div class="logo">
            <a href="https://nuxtjs.org" target="_blank" rel="noopener">Nuxt</a>
          </div>
        </div>
      </div>
    </NuxtLayout>
  </div>
</template>

<script setup>
// Nuxt 3 answers a failed `validate` with statusCode 404 and "Page Not Found: <path>". Nuxt 2's text for a 404 is the
// `messages.error_404` default of @nuxt/config 2.15.6 (dist/config.js: 'This page could not be found'), and the link text is
// `messages.back_to_home` ('Back to the home page').
const props = defineProps({
  error: {
    type: Object,
    default: null,
  },
})
const statusCode = computed(() => (props.error && props.error.statusCode) || 500)
const message = computed(() => (statusCode.value === 404 ? 'This page could not be found' : props.error.message || 'Error'))

useHead(() => ({
  title: message.value,
  meta: [{ name: 'viewport', content: 'width=device-width,initial-scale=1.0,minimum-scale=1.0', key: 'error-viewport' }],
}))
</script>

<style>
.__nuxt-error-page {
  padding: 1rem;
  background: #F7F8FB;
  color: #47494E;
  text-align: center;
  display: flex;
  justify-content: center;
  align-items: center;
  flex-direction: column;
  font-family: sans-serif;
  font-weight: 100 !important;
  -ms-text-size-adjust: 100%;
  -webkit-text-size-adjust: 100%;
  -webkit-font-smoothing: antialiased;
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
}
.__nuxt-error-page .error {
  max-width: 450px;
}
.__nuxt-error-page .title {
  font-size: 1.5rem;
  margin-top: 15px;
  color: #47494E;
  margin-bottom: 8px;
}
.__nuxt-error-page .description {
  color: #7F828B;
  line-height: 21px;
  margin-bottom: 10px;
}
.__nuxt-error-page a {
  color: #7F828B !important;
  text-decoration: none;
}
.__nuxt-error-page .logo {
  position: fixed;
  left: 12px;
  bottom: 12px;
}
</style>
