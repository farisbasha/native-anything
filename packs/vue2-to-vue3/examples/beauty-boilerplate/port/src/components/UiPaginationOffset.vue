<template>
  <ul class="ui-pagination-offset component">
    <li>
      <button class="nav-btn previous" @click="goToPrevPage" :disabled="isDisabledPrevBtn">
        <i class="material-icons">arrow_back</i>
      </button>
    </li>
    <li>
      <button class="nav-btn next" @click="goToNextPage" :disabled="isDisabledNextBtn">
        <i class="material-icons">arrow_forward</i>
      </button>
    </li>
  </ul>
</template>

<script setup>
import { computed, ref } from 'vue'

defineOptions({ name: 'UiPaginationOffset' })

const props = defineProps({
  offset: {
    type: Number,
    default: 0,
    required: true
  },
  total: {
    type: Number,
    default: 0,
    required: true
  },
  limit: {
    type: Number,
    default: 0,
    required: true
  }
})
// the parent binds v-model:offset (was :offset.sync); the event name stays update:offset (comp.03)
const emit = defineEmits(['update:offset'])

// a copy taken once, as the original's data () { return { currentOffset: this.offset } }
const currentOffset = ref(props.offset)

function goToNextPage () {
  currentOffset.value += props.limit
  emit('update:offset', currentOffset.value)
}
function goToPrevPage () {
  currentOffset.value -= props.limit
  emit('update:offset', currentOffset.value)
}

const isDisabledNextBtn = computed(() => {
  const stop = props.total - props.limit
  return currentOffset.value >= stop
})
const isDisabledPrevBtn = computed(() => currentOffset.value < props.limit)
</script>

<style lang="scss" scoped>
.ui-pagination-offset.component{
  width: 80px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  li {
    button {
      display: flex;
      align-items: center;
      justify-content: center;
      width: 35px;
      height: 35px;
      cursor: pointer;
      border: 1px solid $color-gray-300;
      color: $color-gray-300;
      &:hover {
        color: $color-gray-500;
        border: 1px solid $color-gray-500;
      }
      &:disabled {
        cursor: not-allowed;
        opacity: .5;
      }
    }
  }
}
</style>
