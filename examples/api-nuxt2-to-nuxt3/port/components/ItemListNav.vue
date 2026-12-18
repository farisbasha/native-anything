<template>
  <div class="news-list-nav">
    <AppLink v-if="page > 1" :to="`/${feed}/${page - 1}`">
      &lt; prev
    </AppLink>
    <a v-else class="disabled">&lt; prev</a>
    <span>{{ page }}/{{ maxPage }}</span>
    <AppLink v-if="hasMore" :to="`/${feed}/${page + 1}`">
      more &gt;
    </AppLink>
    <a v-else class="disabled">more &gt;</a>
  </div>
</template>

<script setup>
// components/ItemListNav.vue of the original.
const props = defineProps({
  feed: {
    type: String,
    required: true,
  },
  page: {
    type: Number,
    required: true,
  },
  maxPage: {
    type: Number,
    required: true,
  },
})
const hasMore = computed(() => props.page < props.maxPage)
</script>

<style lang="stylus">
.news-list-nav, .news-list {
  background-color: #fff;
  border-radius: 2px;
}

.news-list-nav {
  padding: 15px 30px;
  text-align: center;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.1);

  a {
    margin: 0 1em;
  }

  .disabled {
    opacity: 0.8;
  }
}
</style>
