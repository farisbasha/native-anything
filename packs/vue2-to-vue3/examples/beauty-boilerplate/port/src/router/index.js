import { createRouter, createWebHistory } from 'vue-router'

import { initCurrentUserStateMiddleware, checkAccessMiddleware, setPageTitleMiddleware } from './middlewares'
import { routes } from './routes'

// was new Router({ mode: 'history', linkActiveClass }) (router.01, router.03)
const router = createRouter({
  linkActiveClass: 'is-active',
  history: createWebHistory(),
  routes
})

router.beforeEach(initCurrentUserStateMiddleware)
router.beforeEach(checkAccessMiddleware)
router.beforeEach(setPageTitleMiddleware)

export default router
