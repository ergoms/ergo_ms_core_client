import { defineAsyncComponent } from 'vue'

function layout(load) {
  return { load, component: defineAsyncComponent(load) }
}

const start = layout(() => import('@/LayoutStart.vue'))
const publicPage = layout(() => import('@/LayoutPublic.vue'))
const menu = layout(() => import('@/LayoutMenu.vue'))

export function routeLayout(route) {
  if (route.meta?.startRoute === true || route.matched.some((record) => record.meta?.startRoute === true)) {
    return start
  }
  return route.meta?.public === true ? publicPage : menu
}

export function preloadRouteLayout(to, from) {
  const next = routeLayout(to)
  if (!from.matched.length || next !== routeLayout(from)) {
    // При сбое обычный рендер повторит импорт с обработкой ошибки Vue.
    void next.load().catch(() => {})
  }
}
