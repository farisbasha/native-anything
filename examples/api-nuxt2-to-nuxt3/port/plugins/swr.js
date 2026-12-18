// plugins/swr.js of the original (plugins.01). Vuex's registerModule replaced the module's state on each side, so the time
// was stamped again in the browser; the store's time is set the same way here. The global mixin that called `this.$fetch()` in
// `mounted` of every component with a fetch hook is composables/useSwr.js, called by the three pages that had one.
import { useSwrStore } from '~/stores/swr'

export const currentTime = new Date().getTime()

export default defineNuxtPlugin((nuxtApp) => {
  useSwrStore(nuxtApp.$pinia).time = new Date().getTime()
})
