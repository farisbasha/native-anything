<template>
  <div class="header wrapper">
    <UiToastList/>

    <div class="menu-wrapper">
      <ul class="menu">
        <li>
          <AppLink :to="{ name: 'index' }" exact>Home</AppLink>
        </li>
        <li>
          <AppLink :to="{ name: 'news' }">News</AppLink>
        </li>
      </ul>
      <ul class="menu side">
        <li v-if="!currentUser.id">
          <AppLink :to="{ name: 'login' }">login</AppLink>
        </li>
        <li v-if="currentUser.id">
          <AppLink :to="{ name: 'profile' }">profile</AppLink>
        </li>
        <li v-if="currentUser.id"><span class="logout-button" @click="logout()">logout</span></li>
        <li>
          <UiHeaderDropdownMenu/>
        </li>
      </ul>
    </div>

  </div>

</template>

<script setup>
import AppLink from '@/components/AppLink.vue'
import { AuthService } from '../services/auth.service'
import { useCurrentUser } from '@/composables/useCurrentUser'

import UiHeaderDropdownMenu from '@/components/UiHeaderDropdownMenu.vue'
import UiToastList from '@/components/UiToastList.vue'

defineOptions({ name: 'Header' })

const currentUser = useCurrentUser()

async function logout () {
  await AuthService.makeLogout()
}
</script>

<style lang="scss" scoped>
.header {
  z-index: 1;
  padding: 20px 0;
  position: relative;

  .is-active {
    color: #e01b3c;
  }

  a {
    color: #000;
    text-decoration: none;
  }

  .menu-wrapper {
    display: flex;
    justify-content: space-between;
    align-items: center;
  }

  .menu {
    font-size: 25px;
    text-transform: uppercase;
    display: flex;
    justify-content: center;
    align-items: center;

    li {
      padding: 15px;

    }

    &.side {
      font-size: 15px;

      .logout-button {
        cursor: pointer;
      }
    }
  }
}
</style>
