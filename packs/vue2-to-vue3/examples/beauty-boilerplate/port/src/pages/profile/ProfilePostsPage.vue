<template>
  <div class="posts">
    <div class="list">
      <div class="loading" v-if="!posts.length"><h1>loading...</h1></div>
      <div class="item" v-for="item in posts" :key="item.id">
        {{item.title}}
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useRouter } from 'vue-router'

import { PostsService } from '@/services/posts.service'
import { useToastStore } from '@/store'
import { useCurrentUser } from '@/composables/useCurrentUser'
import { prepareFetchParams, prepareQueryParams } from '@/composables/query-params'

defineOptions({ name: 'ProfilePostsPage' })

const props = defineProps({
  limit: { type: Number, default: 10 },
  offset: { type: Number, default: 0 }
})

const router = useRouter()
const toastStore = useToastStore()
const currentUser = useCurrentUser()

const posts = ref([])
const error = ref(false)
const loading = ref(false)
const pagination = reactive({
  limit: props.limit,
  offset: props.offset,
  total: 0
})

const filter = computed(() => ({
  userId: currentUser.value.id
}))

const useInUrlQueryPropList = computed(() => prepareQueryParams({
  limit: pagination.limit,
  offset: pagination.offset
}))

const fetchParams = computed(() => {
  const filterParams = prepareFetchParams(filter.value)

  const paging = prepareFetchParams({
    limit: pagination.limit,
    offset: pagination.offset
  })

  return { filter: filterParams, ...paging }
})

async function fetchData () {
  loading.value = true

  try {
    const { data } = await PostsService.getPostsByUserId(fetchParams.value)
    posts.value = data.content
    pagination.total = data.total
  } catch (e) {
    toastStore.NEW({ type: 'error', message: e.message, e })
    error.value = e.message
    console.log(e)
  } finally {
    loading.value = false
  }
}

watch(() => pagination.limit, () => {
  router.replace({ query: useInUrlQueryPropList.value })
  fetchData()
})
watch(() => pagination.offset, () => {
  router.replace({ query: useInUrlQueryPropList.value })
  fetchData()
})

onMounted(() => {
  fetchData()
})
</script>
