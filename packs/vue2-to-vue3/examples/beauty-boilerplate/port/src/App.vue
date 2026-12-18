<template>
  <AppLayout/>
</template>

<script setup>
// Was the root instance `new Vue({ name: 'Root', mounted, beforeDestroy, render: h => h(AppLayout) })` (app.06).
import { onBeforeUnmount, onMounted } from 'vue'

import AppLayout from './layout/index.vue'
import { useDomStore } from './store'

defineOptions({ name: 'Root' })

const domStore = useDomStore()
const commitWindowWidth = () => domStore.SET_WINDOW_WIDTH(window.innerWidth)

onMounted(() => {
  commitWindowWidth()
  window.addEventListener('resize', commitWindowWidth)
})

onBeforeUnmount(() => {
  window.removeEventListener('resize', commitWindowWidth)
})
</script>
