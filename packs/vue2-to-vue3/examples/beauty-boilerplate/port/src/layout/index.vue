<template>
  <div id="app">
    <AppHeader></AppHeader>
    <div class="wrapper">
      <!-- was <transition name="fade"><router-view></router-view></transition> (router.08) -->
      <router-view v-slot="{ Component }">
        <transition name="fade">
          <component :is="Component"></component>
        </transition>
      </router-view>
    </div>
    <AppFooter></AppFooter>
  </div>

</template>

<script setup>
import AppHeader from './Header.vue'
import AppFooter from './Footer.vue'

defineOptions({ name: 'AppLayout' })
</script>
