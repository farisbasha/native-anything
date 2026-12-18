import { defineStore } from 'pinia'

/**
 * toast notification module
 */
export const useToastStore = defineStore('toast', {
  state: () => ({
    toastsList: []
  }),

  actions: {
    NEW (payload) {
      const toast = {
        // the frozen clock gives two toasts of one moment the same id, as in the original (store.06)
        id: new Date().getTime(),
        message: typeof payload === 'string' ? payload : payload.message,
        type: payload.type || 'default',
        duration: payload.duration || 5000
      }
      if (payload.type === 'error') {
        toast.duration = 0
        console.error(payload.message)
      }
      this.toastsList.push({ ...toast })
    },
    REMOVE (payload) {
      this.toastsList = this.toastsList.filter(({ id }) => id !== payload.id)
    },
    CLEAR_LIST () {
      this.toastsList = []
    }
  }
})
