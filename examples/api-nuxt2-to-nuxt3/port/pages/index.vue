<template>
  <div />
</template>

<script setup>
// pages/index.vue of the original: a legacy fetch(context) that only redirects, on the server and on client navigation. It
// became an inline route middleware (data.02); the page itself is never rendered.
import { validFeeds } from '~/utils/api'

definePageMeta({
  middleware: [() => navigateTo('/' + validFeeds[0])],
})
</script>
