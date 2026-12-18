<template>
  <NuxtLink v-slot="{ href, navigate }" :to="to" custom>
    <a :href="href" :class="classes" :aria-current="exactActive ? 'page' : undefined" @click="navigate"><slot /></a>
  </NuxtLink>
</template>

<script setup>
// <router-link> / <nuxt-link> of Vue Router 3, as the original's templates use it. Vue Router 4 calls a link active only when
// the current route is the same route record with the same params, so on /news/2 the header's /news link would lose its
// active class (a feed and an optional page are one record). Vue Router 3 called it active when the current path starts with
// the link's path, and exact-active when the paths are equal (`exact` links only use the second). Rule pages.07.
const props = defineProps({
  to: { type: String, required: true },
  exact: { type: Boolean, default: false },
})
// the router's own current route, as <RouterLink> reads it: useRoute() inside a layout is the route the layout was last
// rendered for, and the header kept News active after a click to an item (comp.02)
const route = useRouter().currentRoute
const slash = (p) => p.replace(/\/?$/, '/')
const exactActive = computed(() => slash(route.value.path) === slash(props.to))
const active = computed(() => (props.exact ? exactActive.value : slash(route.value.path).startsWith(slash(props.to))))
const classes = computed(() => ({ 'router-link-active': active.value, 'router-link-exact-active': exactActive.value }))
</script>
