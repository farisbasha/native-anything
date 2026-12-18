<template>
  <transition-group name="slide" tag="div" class="ui-toast-list component">
    <UiToast
      @remove="onRemove"
      v-for="item in toastsList"
      :item="item"
      :key="item.id"
    />
  </transition-group>
</template>

<script setup>
import { computed, watch } from 'vue'
import { useRoute } from 'vue-router'

import { useToastStore } from '@/store'
import UiToast from './UiToast.vue'

defineOptions({ name: 'UiToastList' })

const toastStore = useToastStore()
const route = useRoute()

const toastsList = computed(() => toastStore.toastsList)

function onRemove (id) {
  toastStore.REMOVE({ id })
}
function clearToastList () {
  if (toastsList.value.length) {
    toastStore.CLEAR_LIST()
  }
}

// was watch: { $route: { handler: 'clearToastList', deep: 'true' } }: every navigation empties the list
watch(() => route.fullPath, clearToastList)
</script>

<style lang="scss" scoped>
.ui-toast-list.component {
  top: 50px;
  left: 50px;
  width: 300px;
  position: fixed;
  z-index: 9999;
}

.slide-leave-active,
.slide-enter-active {
  transition: .3s;
}
.slide-enter-from {
  transform: translate(0, 100%);
}
.slide-leave-to {
  transform: translate(-200%, 0);
}

</style>
