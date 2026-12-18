// The `swr` Vuex module that plugins/swr.js of the original registered at run time, as its own Pinia store (plugins.04).
import { defineStore } from 'pinia'

export const useSwrStore = defineStore('swr', {
  state: () => ({
    time: new Date().getTime(),
  }),
})
