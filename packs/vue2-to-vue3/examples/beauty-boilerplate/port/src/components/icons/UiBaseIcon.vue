<template>
  <span class="ui-icon-base component">
    <component
      :is="icons[iconName]"
      :width="width"
      :height="height"
      :color="color">
    </component>
  </span>
</template>

<script setup>
// Vue 2: v-on="$listeners" on the root span. In Vue 3 a click listener is in $attrs and falls through to the root by
// default, so the template binds nothing (comp.04). The icon is looked up in a map: in <script setup> a string given to
// <component :is> only finds globally registered components (comp.15).
import write from './write.vue'
import moon from './moon.vue'
import done from './done.vue'
import arrowDown from './arrowDown.vue'
import sort from './sort.vue'
import sortDown from './sortDown.vue'
import sortUp from './sortUp.vue'

defineOptions({ name: 'UiIconBase' })

defineProps({
  iconName: {
    type: String,
    default: 'moon'
  },
  width: {
    type: String,
    default: '18px'
  },
  height: {
    type: String,
    default: '18px'
  },
  color: {
    type: String,
    default: 'currentColor'
  }
})

const icons = { write, moon, done, arrowDown, sort, sortDown, sortUp }
</script>

<style lang="scss" scoped>
.ui-icon-base.component {
  display: inline-block;
}
</style>
