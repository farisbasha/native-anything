<template>
  <div class="view">
    <ItemListNav :feed="feed" :page="page" :max-page="maxPage" />

    <LazyWrapper :loading="loading">
      <transition :name="transition" mode="out-in">
        <div :key="displayedPage" class="news-list">
          <ul>
            <NewsItem v-for="item in displayedItems" :key="item.id" :item="item" />
          </ul>
        </div>
      </transition>
      <ItemListNav :feed="feed" :page="page" :max-page="maxPage" />
    </LazyWrapper>
  </div>
</template>

<script setup>
// pages/_feed/_page.vue of the original. `_feed/_page.vue` became `[feed]/[[page]].vue`: the page is optional (pages.01).
// `validate` moved into definePageMeta (pages.02). The fetch() hook became useAsyncData around the same store action: awaited on
// the server, and on client navigation the action itself returns at once with its optimistic value (data.01, data.04).
// `watch: { feed: '$fetch' }` became a watch of the route parameter (data.05). The global swr mixin's mounted check is
// useSwr below (plugins.03).
import NewsItem from '~/components/Item.vue'
import ItemListNav from '~/components/ItemListNav.vue'
import LazyWrapper from '~/lib/LazyWrapper.js'
import { feeds, validFeeds } from '~/utils/api'
import { useHnStore } from '~/stores/hn'

definePageMeta({
  // the layout's <nuxt nuxt-child-key="none">: one page instance across feeds and pages (pages.03)
  key: 'none',
  // While the browser takes over a 404 the server already rendered, validating again throws a second, fatal error that
  // Nuxt 3 logs as "error caught during app initialization"; Nuxt 2 logged nothing (pages.08).
  validate: (route) =>
    validFeeds.includes(route.params.feed) || (import.meta.client && useNuxtApp().isHydrating && !!useError().value),
})

const route = useRoute()
const router = useRouter()
const store = useHnStore()

// data(): the original read `this.page` there, before Vue 2 had set up computed properties, so it always started at 1
const transition = ref('slide-right')
const displayedPage = ref(1)

const feed = computed(() => route.params.feed)
const page = computed(() => Number(route.params.page) || 1)
const maxPage = computed(() => feeds[feed.value].pages)
const pageData = computed(() => store.feeds[feed.value][page.value] || [])
const displayedItems = computed(() => pageData.value.map((id) => store.items[id]))
const loading = computed(() => displayedItems.value.length === 0)

function load() {
  const { feed, page = 1 } = route.params
  return store.FETCH_FEED({ page: Number(page) || 1, feed })
}

function pageChanged(to, from = -1) {
  if (to <= 0 || to > maxPage.value) {
    router.replace(`/${feed.value}/1`)
    return
  }

  // Prefetch next page
  store
    .FETCH_FEED({
      feed: feed.value,
      page: page.value + 1,
      prefetch: true,
    })
    .catch(() => {})

  transition.value = from === -1 ? null : to > from ? 'slide-left' : 'slide-right'

  displayedPage.value = to
}

useHead(() => ({ title: feeds[route.params.feed].title }))

watch(feed, () => load())
watch(page, (to, from) => pageChanged(to, from))

useSwr(load)
onMounted(() => {
  if (!pageData.value.length) {
    load()
  }
  pageChanged(page.value)
})

await useAsyncData(`feed:${route.params.feed}:${route.params.page || ''}`, () => load().then(() => true))
</script>

<style lang="stylus">
.news-list {
  background-color: #fff;
  border-radius: 2px;
}

.news-list {
  margin: 10px 0;
  width: 100%;
  transition: all 0.3s cubic-bezier(0.55, 0, 0.1, 1);

  ul {
    list-style-type: none;
    padding: 0;
    margin: 0;
  }
}

.slide-left-enter-from, .slide-right-leave-to {
  opacity: 0;
  transform: translate(30px, 0);
}

.slide-left-leave-to, .slide-right-enter-from {
  opacity: 0;
  transform: translate(-30px, 0);
}

.item-move, .item-enter-active, .item-leave-active {
  transition: all 0.5s cubic-bezier(0.55, 0, 0.1, 1);
}

.item-enter-from {
  opacity: 0;
  transform: translate(30px, 0);
}

.item-leave-active {
  position: absolute;
  opacity: 0;
  transform: translate(30px, 0);
}

@media (max-width: 600px) {
  .news-list {
    margin: 10px 0;
  }
}
</style>
