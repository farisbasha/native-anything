<template>
  <div
    v-if="show"
    class="nuxt-progress"
    :class="{ 'nuxt-progress-notransition': skipTimerCount > 0, 'nuxt-progress-failed': !canSucceed }"
    :style="{ width: percent + '%' }"
  />
</template>

<script setup>
// The progress bar of Nuxt 2 (`loading: { color: '#00C48D' }`, .nuxt/components/nuxt-loading.vue of @nuxt/vue-app 2.15.6):
// started when a navigation starts, shown after a 200 ms throttle, 2 % every 100 ms, then 100 % and gone 500 ms after the
// page is ready. Nuxt 3's <NuxtLoadingIndicator> draws another element that stays in the page (config.02); this keeps the
// Nuxt 2 bar and drives it from Nuxt 3's page:loading hooks.
const percent = ref(0)
const show = ref(false)
const canSucceed = ref(true)
const skipTimerCount = ref(0)
const throttle = 200
const cut = 10000 / Math.floor(5000)
let timer = null
let throttleTimer = null

function clear() {
  clearInterval(timer)
  clearTimeout(throttleTimer)
  timer = null
}
function startTimer() {
  if (!show.value) show.value = true
  timer = setInterval(() => {
    percent.value = Math.min(100, Math.floor(percent.value + cut))
  }, 100)
}
function start() {
  clear()
  percent.value = 0
  skipTimerCount.value = 0
  canSucceed.value = true
  throttleTimer = setTimeout(startTimer, throttle)
}
function finish() {
  percent.value = 100
  clear()
  setTimeout(() => {
    show.value = false
    nextTick(() => {
      percent.value = 0
    })
  }, 500)
}

const nuxtApp = useNuxtApp()
const offStart = nuxtApp.hook('page:loading:start', start)
const offEnd = nuxtApp.hook('page:loading:end', finish)
onBeforeUnmount(() => {
  offStart()
  offEnd()
  clear()
})
</script>

<style>
.nuxt-progress {
  position: fixed;
  top: 0px;
  left: 0px;
  right: 0px;
  height: 2px;
  width: 0%;
  opacity: 1;
  transition: width 0.1s, opacity 0.4s;
  background-color: #00C48D;
  z-index: 999999;
}

.nuxt-progress.nuxt-progress-notransition {
  transition: none;
}

.nuxt-progress-failed {
  background-color: red;
}
</style>
