import { defineStore } from 'pinia'

import { UsersService } from '@/services/users.service'
import { useToastStore } from './toast'

// was the namespaced Vuex module `user` (state, mutations, actions, empty getters) (store.01)
export const useUserStore = defineStore('user', {
  state: () => ({
    currentUser: {
      id: '',
      role: '',
      name: '',
      email: ''
    }
  }),

  actions: {
    SET_CURRENT_USER (currentUserData) {
      this.currentUser = currentUserData
    },

    getCurrent () {
      return UsersService.getCurrent()
        .then(user => this.SET_CURRENT_USER(user.data))
        // was commit('toast/NEW', ..., { root: true }) (store.03)
        .catch(error => useToastStore().NEW({ type: 'error', message: error.message }))
    }
  }
})
