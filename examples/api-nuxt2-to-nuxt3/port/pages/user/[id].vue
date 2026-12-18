<template>
  <div class="user-view view">
    <template v-if="user">
      <h1>User : {{ user.id }}</h1>
      <LazyWrapper :loading="user.loading">
        <ul class="meta">
          <li>
            <span class="label">Created:</span> {{ timeAgo(user.created_time) }} ago
          </li>
          <li>
            <span class="label">Karma:</span> {{ user.karma || '-' }}
          </li>
          <li v-if="user.about" class="about" v-html="user.about" />
        </ul>
      </LazyWrapper>
      <p class="links">
        <a :href="'https://news.ycombinator.com/submitted?id=' + user.id">submissions</a> |
        <a :href="'https://news.ycombinator.com/threads?id=' + user.id">comments</a>
      </p>
    </template>
    <template v-else>
      <h1>User not found.</h1>
    </template>
  </div>
</template>

<script setup>
// pages/user/_id.vue of the original (pages.01, data.01, data.04, head.02).
import LazyWrapper from '~/lib/LazyWrapper.js'
import { useHnStore } from '~/stores/hn'

defineOptions({ name: 'UserView' })
definePageMeta({ key: 'none' })

const route = useRoute()
const store = useHnStore()

const user = computed(() => store.users[route.params.id])

function load() {
  const { id } = route.params
  return store.FETCH_USER({ id })
}

useHead(() => ({ title: user.value ? user.value.id : 'User not found' }))
useSwr(load)

await useAsyncData(`user:${route.params.id}`, () => load().then(() => true))
</script>

<style lang="stylus">
.user-view {
  background-color: #fff;
  box-sizing: border-box;
  padding: 2em 3em;

  h1 {
    margin: 0;
    font-size: 1.5em;
  }

  .meta {
    list-style-type: none;
    padding: 0;
  }

  .label {
    display: inline-block;
    min-width: 4em;
  }

  .about {
    margin: 1em 0;
  }

  .links a {
    text-decoration: underline;
  }
}
</style>
