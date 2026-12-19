<template>
  <li class="news-item">
    <span class="score">{{ item.points }}</span>
    <span class="title">
      <template v-if="isAbsolute(item.url)">
        <a :href="item.url" target="_blank" rel="noopener">{{ item.title }}</a>
        <span class="host"> ({{ host(item.url) }})</span>
      </template>
      <template v-else>
        <AppLink :to="'/item/' + item.id">{{ item.title }}</AppLink>
      </template>
    </span>
    <br>
    <span class="meta">
      <span v-if="item.type !== 'job'" class="by">
        by
        <AppLink :to="'/user/' + item.user">{{ item.user }}</AppLink>
      </span>
      <span class="time">
        {{ timeAgo(item.time) }} ago
      </span>
      <span v-if="item.type !== 'job'" class="comments-link">
        |
        <AppLink :to="'/item/' + item.id">{{ item.comments_count }} comments</AppLink>
      </span>
    </span>
  </li>
</template>

<script setup>
// components/Item.vue of the original. Filters became calls of the functions in utils/filters.js (plugins.02); <router-link>
// became AppLink, which keeps Vue Router 3's active classes (pages.07).
defineOptions({ name: 'NewsItem' })
defineProps({
  item: {
    type: Object,
    required: true,
  },
})
const isAbsolute = (url) => /^https?:\/\//.test(url)
</script>

<style lang="stylus">
.news-item {
  background-color: #fff;
  padding: 20px 30px 20px 80px;
  border-bottom: 1px solid #eee;
  position: relative;
  line-height: 20px;

  .score {
    color: #2e495e;
    font-size: 1.1em;
    font-weight: 700;
    position: absolute;
    top: 50%;
    left: 0;
    width: 80px;
    text-align: center;
    margin-top: -10px;
  }

  .meta, .host {
    font-size: 0.85em;
    color: #595959;

    a {
      color: #595959;
      text-decoration: underline;

      &:hover {
        color: #00C48D;
      }
    }
  }
}
</style>
