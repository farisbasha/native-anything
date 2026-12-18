<template>
  <a :href="link.href.value" :class="classes" :aria-current="exactActive ? 'page' : null" @click="link.navigate"><slot></slot></a>
</template>

<script setup>
// <router-link> with Vue Router 3's matching (router.11). Vue Router 4 calls a link exact-active (`aria-current="page"`)
// when the route records and params match, ignoring the query and the hash; Vue Router 3 compared path, query and hash,
// so on /news?limit=20 the News link was active but not current. Vue Router 3's `exact` made the active class follow the
// exact match too (router.04).
import { computed } from 'vue'
import { useLink, useRoute, useRouter } from 'vue-router'

const props = defineProps({
  to: { type: [String, Object], required: true },
  exact: { type: Boolean, default: false }
})

const link = useLink(props)
const current = useRoute()
const activeClass = useRouter().options.linkActiveClass || 'router-link-active'

const trimSlash = path => path.replace(/\/?$/, '')
const sameQuery = (a = {}, b = {}) => {
  const ak = Object.keys(a).sort()
  const bk = Object.keys(b).sort()
  return ak.length === bk.length && ak.every((k, i) => k === bk[i] && String(a[k]) === String(b[k]))
}

// isSameRoute of Vue Router 3: path, hash and query
const exactActive = computed(() => {
  const target = link.route.value
  return trimSlash(current.path) === trimSlash(target.path) && current.hash === target.hash && sameQuery(current.query, target.query)
})
// isIncludedRoute of Vue Router 3: the current path starts with the target's, the target's hash and query are contained
const included = computed(() => {
  const target = link.route.value
  return current.path.replace(/\/?$/, '/').indexOf(target.path.replace(/\/?$/, '/')) === 0 &&
    (!target.hash || current.hash === target.hash) &&
    Object.keys(target.query).every(k => k in current.query)
})
const classes = computed(() => ({
  'router-link-exact-active': exactActive.value,
  [activeClass]: props.exact ? exactActive.value : included.value
}))
</script>
