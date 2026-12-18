// store/index.js of the original (Vuex, the root store) as a Pinia store (store.01). Mutations became plain assignments in the
// actions (store.01, store.02: Vue 3 tracks added keys, no Vue.set). `this.$axios.$get('/x')` became `$fetch('/api/hn/x')`
// (data.06): on the server it calls the Nitro route directly, in the browser over HTTP, as browserBaseURL did. The axios
// CancelToken became an AbortController (data.07).
import { defineStore } from 'pinia'
import { validFeeds } from '~/utils/api'
import { lazy } from '~/utils/lazy'

// =================================================
// State
// =================================================
const state = () => {
  const s = {
    items: {
      /* [id: number]: Item */
    },
    users: {
      /* [id: string]: User */
    },
    feeds: {
      /* [page: number] : [ [id: number] ] */
    },
  }

  validFeeds.forEach((feed) => {
    s.feeds[feed] = {}
  })

  return s
}

// the original kept its cancel source on the store instance (`this.feedCancelSource`); one per store, never in the state
const cancelSources = new WeakMap()

export const useHnStore = defineStore('hn', {
  state,
  actions: {
    // =================================================
    // Mutations
    // =================================================
    SET_FEED({ feed, ids, page }) {
      this.feeds[feed][page] = ids
    },
    SET_ITEM({ item }) {
      if (item) {
        this.items[item.id] = item
      }
    },
    SET_ITEMS({ items }) {
      items.forEach((item) => {
        if (item) {
          this.items[item.id] = item
        }
      })
    },
    SET_USER({ id, user }) {
      this.users[id] = user || false /* false means user not found */
    },

    // =================================================
    // Actions
    // =================================================
    FETCH_FEED({ feed, page, prefetch }) {
      // Don't priorotize already fetched feeds
      if (this.feeds[feed][page] && this.feeds[feed][page].length) {
        prefetch = true
      }
      if (!prefetch) {
        const previous = cancelSources.get(this)
        if (previous) {
          previous.abort('priorotize feed: ' + feed + ' page: ' + page)
        }
        cancelSources.set(this, new AbortController())
      }
      const source = cancelSources.get(this)
      return lazy(
        (items) => {
          const ids = items.map((item) => item.id)
          this.SET_FEED({ feed, ids, page })
          this.SET_ITEMS({ items })
        },
        () => $fetch(`/api/hn/${feed}?page=${page}`, { signal: source && source.signal }),
        (this.feeds[feed][page] || []).map((id) => this.items[id]),
      )
    },

    FETCH_ITEM({ id }) {
      return lazy(
        (item) => this.SET_ITEM({ item }),
        () => $fetch(`/api/hn/item/${id}`),
        Object.assign({ id, loading: true, comments: [] }, this.items[id]),
      )
    },

    FETCH_USER({ id }) {
      return lazy(
        (user) => this.SET_USER({ id, user }),
        () => $fetch(`/api/hn/user/${id}`),
        Object.assign({ id, loading: true }, this.users[id]),
      )
    },
  },
})
