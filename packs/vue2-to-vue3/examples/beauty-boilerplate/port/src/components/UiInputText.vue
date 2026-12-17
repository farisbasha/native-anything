<template>
  <div class="ui-input-text component" v-bind="rootAttrs">
    <div class="slot-before" v-if="$slots.before" :style="inputHeight">
      <slot name="before"></slot>
    </div>

    <div class="input-wrapper">
      <label
        :class="{ 'is-label-error': error }"
        :for="labelId">{{ label }}
      </label>

      <input
        :id="labelId"
        :type="inputType"
        :style="inputHeight"
        :class="inputClasses"
        :value="modelValue"
        :placeholder="placeholder"
        v-bind="listeners">

      <div class="slot-bottom" v-if="$slots.bottom">
        <slot name="bottom"/>
      </div>
    </div>

    <div class="slot-after" v-if="$slots.after" :style="inputHeight">
      <slot name="after"></slot>
    </div>
  </div>
</template>

<script setup>
import { computed, useAttrs, useSlots } from 'vue'

defineOptions({ name: 'UiInputText', inheritAttrs: false })

const props = defineProps({
  label: { type: String },
  height: { type: String, default: '44px' },
  password: { type: Boolean, default: false },
  // v-model: was the `value` prop and the `input` event (comp.01)
  modelValue: { required: true },
  placeholder: { type: String },
  error: {
    type: [String, Boolean],
    default: false
  }
})
const emit = defineEmits(['update:modelValue'])

const attrs = useAttrs()
const slots = useSlots()

function getRandomInt () {
  const min = 1
  const max = 1000000000
  return Math.floor(Math.random() * (max - min + 1) + min)
}

const inputHeight = computed(() => `height: ${props.height};`)
const inputClasses = computed(() => ({
  'is-input-error': props.error,
  'border-radius-start': !slots.before,
  'border-radius-end': !slots.after
}))
const labelId = computed(() => `inputId${getRandomInt()}`)
const inputType = computed(() => props.password ? 'password' : 'text')

// Vue 2 put the parent's attributes, class and style on the root and the parent's listeners ($listeners) on the <input>.
// In Vue 3 both are in $attrs: split them, attributes to the root, listeners to the input (comp.04, comp.05).
const isListener = key => /^on[A-Z]/.test(key)
const rootAttrs = computed(() => Object.fromEntries(Object.entries(attrs).filter(([k]) => !isListener(k))))
const listeners = computed(() => ({
  ...Object.fromEntries(Object.entries(attrs).filter(([k]) => isListener(k))),
  onInput: event => emit('update:modelValue', event.target.value)
}))
</script>

<style lang="scss" scoped>
$color-gray: #b3b3b3;
$radius: 5px;
$padding: 5px;

.ui-input-text.component {
  display: flex;
  align-items: center;
  .input-wrapper {
    width: 100%;
  }
  .slot-bottom {
    padding-top: $padding;
    font-size: 13px;
    color: $color-gray;
  }
  .slot-after, .slot-before {
    color: $color-gray;
    padding: 0 20px;
    display: flex;
    align-items: center;
  }
  .slot-before {
    border: 1px solid $color-gray;
    border-right: 0;
    border-top-left-radius: $radius;
    border-bottom-left-radius: $radius;
  }
  .slot-after {
    border: 1px solid $color-gray;
    border-left: 0;
    border-top-right-radius: $radius;
    border-bottom-right-radius: $radius;
  }

  label {
    cursor: pointer;
    display: block;
    color: $color-gray;
    font-size: 13px;
    padding-bottom: $padding;
  }
  input {
    width: 100%;
    background-color: transparent;
    border: 1px solid $color-gray;
    font-size: 17px;
    padding: 15px 12px;
    outline: none;
    &:focus {
      border: 1px solid #1e2221;
    }
    &.border-radius-start {
      border-top-left-radius: $radius;
      border-bottom-left-radius: $radius;
    }
    &.border-radius-end {
      border-top-right-radius: $radius;
      border-bottom-right-radius: $radius;
    }
  }
  .is-input-error {
    border: 1px solid red;
  }
  .is-label-error {
    color: red;
  }
}
</style>
