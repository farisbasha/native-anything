import { createApp } from 'vue'

import App from './App.vue'
import router from './router'
import { pinia } from './store'
import plugins from './plugins'

import './scss/style.scss'
import './assets/fonts/bebasneue.css'

// was new Vue({ router, store, render }).$mount('#app') (app.01). Vue.config.productionTip is gone (app.05).
const app = createApp(App)
app.use(pinia).use(router).use(plugins)

// Vue 2's $mount('#app') REPLACED <div id="app"> with the layout's root, itself <div id="app">. Vue 3 mounts INSIDE the
// container, which would nest two #app elements under the same CSS. Mount into a detached element, then put the
// rendered root where the placeholder was (app.09).
const host = document.createElement('div')
app.mount(host)
document.getElementById('app').replaceWith(...host.childNodes)
