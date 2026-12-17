<template>
  <div
    class="ui-toast component"
    :class="classList"
    @click="remove">
    {{ item.message }}
  </div>
</template>

<script setup>
import { computed, onMounted } from 'vue'

defineOptions({ name: 'UiToast' })

const props = defineProps({
  item: {
    type: Object
  }
})
const emit = defineEmits(['remove'])

function remove () {
  emit('remove', props.item.id)
}

const classList = computed(() => ({
  default: props.item.type === 'default',
  success: props.item.type === 'success',
  info: props.item.type === 'info',
  warning: props.item.type === 'warning',
  error: props.item.type === 'error'
}))

onMounted(() => {
  if (props.item.duration) {
    const timer = setTimeout(() => {
      clearTimeout(timer)
      remove()
    }, props.item.duration)
  }
})
</script>

<style lang="scss">
.ui-toast.component {
  cursor: pointer;
  padding: 20px;
  background-color: $color-white;
  margin: 20px 0;
  &.default {
    border-left: 5px solid $color-line;
  }
  &.success {
    border-left: 5px solid green;
  }
  &.info {
    border-left: 5px solid blue;
  }
  &.warning {
    border-left: 5px solid orange;
  }
  &.error {
    border-left: 5px solid red;
  }
}
</style>
