import { defineStore } from 'pinia'

/**
 * anything that relates to DOM
 */
export const useDomStore = defineStore('dom', {
  state: () => ({
    windowWidth: 0,
    /**
     * breakpoint constants
     */
    widthExtraSmall: 320,
    widthSmall: 640,
    widthTablet: 1024
  }),

  actions: {
    SET_WINDOW_WIDTH (value) {
      this.windowWidth = value
    }
  },

  getters: {
    isExtraSmall: (state) => state.windowWidth <= state.widthExtraSmall,
    isSmall: (state) => state.windowWidth <= state.widthSmall,
    isTablet: (state) => state.windowWidth <= state.widthTablet,
    isDesktop: (state) => state.windowWidth > state.widthTablet
  }
})
