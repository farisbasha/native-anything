<template>
  <div class="profile page">
    <h1>{{msg}}</h1><br><br>
    <router-view v-if="currentUser.id" v-slot="{ Component }">
      <transition>
        <component :is="Component"></component>
      </transition>
    </router-view>
  </div>
</template>

<script setup>
import { useCurrentUser } from '@/composables/useCurrentUser'

defineOptions({ name: 'ProfilePage' })

const currentUser = useCurrentUser()
const msg = 'Welcome to profile!!!'
</script>
