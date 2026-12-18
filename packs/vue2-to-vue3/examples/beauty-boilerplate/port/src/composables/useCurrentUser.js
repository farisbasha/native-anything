import { computed } from 'vue'

import { useUserStore } from '@/store'

/** Was the global mixin `currentUser` (a `$currentUser` computed in every component) (app.07). */
export function useCurrentUser () {
  const userStore = useUserStore()
  return computed(() => userStore.currentUser)
}
