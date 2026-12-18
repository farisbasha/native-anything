// components/LazyWrapper.vue of the original, a Vue 2 functional component with a render function. A Vue 3 functional
// component is a plain function (props, { slots }); `children` became `slots.default()`.
import { h } from 'vue'
import Spinner from '~/components/Spinner.vue'

const LazyWrapper = (props, { slots }) =>
  props.loading ? h('div', { style: { 'text-align': 'center' } }, [h(Spinner, { show: true })]) : slots.default?.()

LazyWrapper.props = {
  loading: {
    type: Boolean,
    default: false,
  },
}

export default LazyWrapper
