import { createRouter, createWebHashHistory } from 'vue-router'
export const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    { path: '/', component: () => import('./views/Home.vue') },
    { path: '/article/:slug', component: () => import('./views/Article.vue') },
    { path: '/login', component: () => import('./views/Login.vue') },
  ],
})
