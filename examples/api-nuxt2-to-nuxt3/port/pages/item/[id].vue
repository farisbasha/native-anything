<template>
  <div class="item-view view">
    <div class="item-view-header">
      <template v-if="isAbsolute(item.url)">
        <a :href="item.url" target="_blank" rel="noopener"><h1 v-text="item.title" /></a>
        <span class="host"> ({{ host(item.url) }})</span>
      </template>
      <template v-else>
        <h1 v-text="item.title" />
      </template>
      <p class="meta">
        {{ item.points }} points | by
        <AppLink :to="'/user/' + item.user">
          <!-- Vue 2 kept the space after the name inside the underlined link; Vue 3 trims it (comp.03) -->
          {{ `${item.user} ` }}
        </AppLink>
        {{ timeAgo(item.time) }} ago
      </p>
    </div>
    <div class="item-view-comments">
      <LazyWrapper :loading="item.loading">
        <p class="item-view-comments-header">
          {{ item.comments ? item.comments.length + ' comments' : 'No comments yet.' }}
        </p>
        <ul class="comment-children">
          <comment v-for="comment in item.comments" :key="comment.id" :comment="comment" />
        </ul>
      </LazyWrapper>
    </div>
  </div>
</template>

<script setup>
// pages/item/_id.vue of the original (pages.01, data.01, data.04, head.02).
import LazyWrapper from '~/lib/LazyWrapper.js'
import { useHnStore } from '~/stores/hn'

defineOptions({ name: 'ItemView' })
definePageMeta({ key: 'none' })

const route = useRoute()
const store = useHnStore()

const id = computed(() => route.params.id)
const item = computed(() => store.items[id.value])

const isAbsolute = (url) => /^https?:\/\//.test(url)

function load() {
  const { id } = route.params
  return store.FETCH_ITEM({ id })
}

useHead(() => ({ title: item.value.title }))
useSwr(load)

await useAsyncData(`item:${route.params.id}`, () => load().then(() => true))
</script>

<style lang="stylus">
.item-view-header {
  background-color: #fff;
  padding: 1.8em 2em 1em;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.1);

  h1 {
    display: inline;
    font-size: 1.5em;
    margin: 0;
    margin-right: 0.5em;
  }

  .host, .meta, .meta a {
    color: #595959;
  }
  .meta a:hover {
    color: #00C48D;
  }

  .meta a {
    text-decoration: underline;
  }
}

.item-view-comments {
  background-color: #fff;
  margin-top: 10px;
  padding: 0 2em 0.5em;
}

.item-view-comments-header {
  margin: 0;
  font-size: 1.1em;
  padding: 1em 0;
  position: relative;

  .spinner {
    display: inline-block;
    margin: -15px 0;
  }
}

.comment-children {
  list-style-type: none;
  padding: 0;
  margin: 0;
}

@media (max-width: 600px) {
  .item-view-header {
    h1 {
      font-size: 1.25em;
    }
  }
}
</style>
