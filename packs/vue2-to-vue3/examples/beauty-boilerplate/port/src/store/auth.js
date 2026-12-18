import { defineStore } from 'pinia'

// was the namespaced Vuex module `auth` (store.01)
export const useAuthStore = defineStore('auth', {
  state: () => ({
    accessTokenExpDate: ''
  }),

  actions: {
    SET_ATOKEN_EXP_DATE (expDate) {
      this.accessTokenExpDate = expDate
    }
  }
})
