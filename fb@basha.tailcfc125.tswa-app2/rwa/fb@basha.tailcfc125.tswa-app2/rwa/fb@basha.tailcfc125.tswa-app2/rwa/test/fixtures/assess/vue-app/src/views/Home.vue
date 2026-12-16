<template><div><slot /><Transition name="fade"><p>hi</p></Transition></div></template>
<script setup lang="ts">
import { ref } from 'vue'
const n = ref(0)
</script>
<style scoped>p { color: red }</style>
