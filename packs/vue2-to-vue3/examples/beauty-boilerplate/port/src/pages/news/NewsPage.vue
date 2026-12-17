<template>
  <div class="news page">
    <div>
      <h1>{{ newsText }}</h1>
      <br><br>
    </div>

    <div class="news-list">
      <DataBox :loading="loading" :isEmpty="isEmpty" :error="error">
        <div class="item" v-for="item in news" :key="item.id">
          {{item.title}}
        </div>
      </DataBox>
    </div>

  </div>
</template>

<script setup>
import { computed, reactive, ref, watch } from 'vue'
import { useRouter } from 'vue-router'

import { PostsService } from '@/services/posts.service'
import { useToastStore } from '@/store'
import { prepareFetchParams, prepareQueryParams } from '@/composables/query-params'

import DataBox from '../../components/DataBox.vue'

defineOptions({ name: 'NewsPage' })

// the route's props function turns ?limit= and ?offset= into these (router.07)
const props = defineProps({
  limit: { type: Number, default: 10 },
  offset: { type: Number, default: 0 }
})

const router = useRouter()
const toastStore = useToastStore()

const newsText = 'NewsPage Component'
const news = ref([])
const error = ref(false)
const loading = ref(false)
const pagination = reactive({
  limit: props.limit,
  offset: props.offset,
  total: 0
})

const isEmpty = computed(() => news.value && !news.value.length)

const useInUrlQueryPropList = computed(() => prepareQueryParams({
  limit: pagination.limit,
  offset: pagination.offset
}))

const fetchParams = computed(() => {
  const paging = prepareFetchParams({
    limit: pagination.limit,
    offset: pagination.offset
  })

  return { ...paging }
})

async function fetchData () {
  loading.value = true

  try {
    const { data } = await PostsService.getListPublic(fetchParams.value)
    news.value = data.content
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

// was created ()
fetchData()
</script>
