import { createPinia } from 'pinia'

// One Pinia instance for the app and for the plain modules (services, route guards) that used the Vuex store (store.04).
// Vuex's `strict` was only on in development; Pinia has none (store.05).
export const pinia = createPinia()

export { useAuthStore } from './auth'
export { useUserStore } from './user'
export { useDomStore } from './dom'
export { useToastStore } from './toast'
