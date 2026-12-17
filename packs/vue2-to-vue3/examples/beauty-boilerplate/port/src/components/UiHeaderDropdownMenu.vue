<template>
  <div class="ui-header-dropdown-menu component">
    <UiBaseMenuDropdown>
      <ul>
        <li><AppLink :to="{ name: 'index' }" exact>home</AppLink></li>
        <li><AppLink :to="{ name: 'news' }">news</AppLink></li>
        <li><AppLink :to="{ name: 'login' }">login</AppLink></li>
        <li>hello</li>
      </ul>
    </UiBaseMenuDropdown>
  </div>
</template>

<script setup>
import AppLink from './AppLink.vue'
import UiBaseMenuDropdown from './UiBaseMenuDropdown.vue'

defineOptions({ name: 'UiHeaderDropdownMenu' })
</script>
