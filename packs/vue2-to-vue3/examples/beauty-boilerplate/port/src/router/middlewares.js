import { pinia, useUserStore } from '../store'
import { AuthService } from '@/services/auth.service'

// Guards return their result instead of calling next() (router.05).

/**
 * Current user state initialization
 * @WARN Must be always first in middleware chain
 */
export async function initCurrentUserStateMiddleware (to, from) {
  const userStore = useUserStore(pinia)
  const currentUserId = userStore.currentUser.id

  if (AuthService.hasRefreshToken() && !currentUserId) {
    try {
      await AuthService.debounceRefreshTokens()
      await userStore.getCurrent()
    } catch (e) {
      console.log(e)
      // Vue Router 3: the guard never called next(), so the navigation stopped where it was (router.06)
      return false
    }
  }
}

/**
 * Check access permission to auth routes
 */
export function checkAccessMiddleware (to, from) {
  const currentUserId = useUserStore(pinia).currentUser.id
  const isAuthRoute = to.matched.some(item => item.meta.isAuth)

  if (isAuthRoute && currentUserId) return
  if (isAuthRoute) return { name: 'login' }
}

export function setPageTitleMiddleware (to, from) {
  const pageTitle = to.matched.find(item => item.meta.title)

  if (pageTitle) window.document.title = pageTitle.meta.title
}
