<template>
  <div class="ui-checkbox component" v-bind="rootAttrs">
    <UiBaseIcon class="ok" width="8px" iconName="done"/>
    <input
      :id="labelId"
      :checked="modelValue"
      v-bind="listeners"
      type="checkbox">
    <label :for="labelId"></label>
  </div>
</template>

<script setup>
import { computed, useAttrs } from 'vue'

import UiBaseIcon from '../components/icons/UiBaseIcon.vue'

defineOptions({ name: 'UiCheckbox', inheritAttrs: false })

defineProps({
  // v-model: was the `model: { prop: 'checked', event: 'change' }` option, which Vue 3 ignores (comp.02)
  modelValue: { type: Boolean, required: true },
  value: { type: [String, Number, Boolean] }
})
const emit = defineEmits(['update:modelValue'])

const attrs = useAttrs()

function getRandomInt () {
  const min = 1
  const max = 1000000000
  return Math.floor(Math.random() * (max - min + 1) + min)
}

const labelId = computed(() => `inputId${getRandomInt()}`)

// as UiInputText: attributes on the root, the parent's listeners on the <input> (comp.04, comp.05)
const isListener = key => /^on[A-Z]/.test(key)
const rootAttrs = computed(() => Object.fromEntries(Object.entries(attrs).filter(([k]) => !isListener(k))))
const listeners = computed(() => ({
  ...Object.fromEntries(Object.entries(attrs).filter(([k]) => isListener(k))),
  onChange: event => emit('update:modelValue', event.target.checked)
}))
</script>

<style lang="scss" scoped>
.ui-checkbox.component {
  width: 15px;
  height: 15px;
  display: inline-block;
  color: white;
  position: relative;

  .ok {
    position: absolute;
    left: 3px;
    bottom: -2px;
    pointer-events: none;
  }

  input {
    display: none;
  }

  input:checked + label {
    border: 1px solid orange;
    background-color: orange;
  }

  label {
    cursor: pointer;
    display: inline-block;
    width: 100%;
    height: 100%;
    border: 1px solid #bebebe;
    border-radius: 3px;
  }
}
</style>
