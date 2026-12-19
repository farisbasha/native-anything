// The `mounted` of the original's global swr mixin (plugins/swr.js): a page with a fetch hook loads again after mounting when
// the server's data is older than 30 seconds or the address has `?refresh`. A Vue 2 mixin's hook ran before the page's own.
import { currentTime } from '~/plugins/swr'
import { useSwrStore } from '~/stores/swr'

export function useSwr(load) {
  const route = useRoute()
  const swr = useSwrStore()
  onMounted(() => {
    if (currentTime - swr.time > 30000 || Object.keys(route.query).includes('refresh')) {
      load()
    }
  })
}
