import { datetime } from './config'

/**
 * Were the global mixins `jumpTo` and `formatDateTime` (Vue.mixin). No page of the application uses them; they stay
 * available to templates as global properties (app.03). The global event bus (Vue.prototype.$bus = new Vue()) had no
 * listener and no emitter anywhere, so it is not ported (app.04).
 */
export default {
  install (app) {
    app.config.globalProperties.$FORMAT_DATETIME = {
      DATE: datetime.FORMAT_DATE,
      TIME: datetime.FORMAT_TIME,
      DATETIME: datetime.FORMAT_DATETIME
    }
    app.config.globalProperties.$jumpTo = function (selector) {
      const el = document.querySelectorAll(selector)[0]
      if (el) {
        el.scrollIntoView({ behavior: 'smooth' })
      } else {
        throw new Error('Element not supplied.')
      }
    }
  }
}
