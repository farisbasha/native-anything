<template>
  <div class="login">
    <div class="main">
      <div class="header">Вход</div>
      <div class="content">
        <label for="email">E-mail</label>
        <input id="email" type="text" v-model="email">

        <label for="password">password</label>
        <input id="password" type="password" v-model="password" @keyup.enter="makeLogin">
      </div>
      <div class="buttons">
        <button @click="makeLogin">login</button>
      </div>

      <div class="error" v-if="error">
        {{ error }}
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref } from 'vue'
import { useRouter } from 'vue-router'

import { AuthService } from '@/services/auth.service'
import { useToastStore, useUserStore } from '@/store'

defineOptions({ name: 'Login' })

const router = useRouter()
const toastStore = useToastStore()
const userStore = useUserStore()

const email = ref('user@user.com')
const password = ref('123456')
const error = ref('')

async function makeLogin () {
  try {
    await AuthService.makeLogin({ email: email.value, password: password.value })
    error.value = ''
    await userStore.getCurrent()
    // was this.$router.push('profile'), a path relative to /login (router.10)
    await router.push({ name: 'profile' })
  } catch (e) {
    toastStore.NEW({ type: 'error', message: e.message })
    error.value = e.status === 404 ? 'User with same email not found' : e.message
  }
}
</script>

<style lang="scss" scoped>
.login {
  width: 100%;
  height: 70%;
  display: flex;
  justify-content: center;
  align-items: center;

  .main {
    padding: 30px 15px;
    background: #fff;
    width: 400px;
    border-radius: 2px;
    box-shadow: 0 11px 15px -7px rgba(0, 0, 0, .2),
    0 24px 38px 3px rgba(0, 0, 0, .14),
    0 9px 46px 8px rgba(0, 0, 0, .12);

    .header {
      text-align: center;
    }

    .buttons {
      display: flex;
      justify-content: flex-end;
    }

    .error {
      background-color: red;
      padding: 10px;
      font-size: 12px;
      opacity: 1;
      transition: all 0.5s;
    }
  }
}
</style>
