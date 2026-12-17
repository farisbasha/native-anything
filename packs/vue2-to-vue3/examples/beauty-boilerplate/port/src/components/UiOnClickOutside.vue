<!-- https://codesandbox.io/s/qvow6lvp64 -->
<script>
import { cloneVNode, onMounted, onUnmounted, ref } from 'vue'

// A wrapper without an element of its own: it renders its first slot node and watches clicks outside that element.
// Vue 2 used this.$el and this.$once('hook:destroyed', ...); here a ref on the slot node and onUnmounted (comp.09, comp.11).
export default {
  name: 'UiOnClickOutside',
  props: ['do'],
  setup (props, { slots }) {
    const el = ref(null)
    const listener = e => {
      if (e.target !== el.value && !el.value.contains(e.target)) {
        props.do()
      }
    }
    onMounted(() => {
      document.addEventListener('click', listener, true)
    })
    onUnmounted(() => {
      document.removeEventListener('click', listener, true)
    })
    return () => cloneVNode(slots.default()[0], { ref: el })
  }
}
</script>
