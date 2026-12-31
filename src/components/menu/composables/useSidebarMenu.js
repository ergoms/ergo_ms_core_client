import { onBeforeUnmount, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useAppI18n } from '@/i18n/useAppI18n.js'
import { resolveMenuSeparatorTitle } from '@/i18n/resolveMenuItemTitle.js'
import { useToast } from '@/js/utils/toast.js'
import { whenSessionReady } from '@/js/sessionReady.js'
import tokenService from '@/core/cms/js/tokenService.js'
import {
  getUserMenu, peekCachedMenu, isMenuCacheFresh, transformMenuData,
  filterMenuSectionsForSessionScope, transformSeparators, shouldShowSeparatorAt, getSeparatorTextAt,
} from '@/core/cms/js/menuService.js'

export function useSidebarMenu(userStore, onRefresh) {
  const router = useRouter()
  const toast = useToast()
  const { t, locale } = useAppI18n()
  const menuSections = ref([])
  const separators = ref({ byOrderIndex: {} })
  const isMenuReady = ref(false)
  let current = null
  let revision = 0
  let disposed = false
  let warned = false

  function getSeparator(index) {
    void locale.value
    return resolveMenuSeparatorTitle(getSeparatorTextAt(index, separators.value))
  }

  function resolveMeta(name) {
    if (!name) return null
    try {
      const route = router.resolve({ name })
      return route.matched.length ? route.meta : null
    } catch {
      return null
    }
  }

  function apply(data) {
    if (!data?.menu_items?.length) {
      current = null
      menuSections.value = []
      separators.value = { byOrderIndex: {} }
      return
    }
    warned = false
    current = data
    menuSections.value = filterMenuSectionsForSessionScope(transformMenuData(data), resolveMeta)
    separators.value = transformSeparators(data.separators || [], menuSections.value)
  }

  async function load(force = false) {
    const request = ++revision
    const data = await getUserMenu(force)
    if (disposed || request !== revision) return
    // Успешный пустой ответ снимает старые пункты. При сетевой ошибке оставляем последнее меню.
    if (force && !data?.menu_items?.length && peekCachedMenu() !== data && current) return
    apply(data)
    if (!current && tokenService.getAccess() && !warned) {
      warned = true
      toast.warning(t('menu.sidebar.notConfigured'))
    }
    if (force && current) onRefresh()
  }

  function onUpdate(event) {
    if (!event.detail?.fromCache) return load(true)
    revision++
    apply(peekCachedMenu())
    onRefresh()
  }

  function onScopeChange() {
    // Перефильтровываем пункты сразу, пока сервер готовит меню для нового контекста.
    if (current) {
      apply(current)
      onRefresh()
    }
    return load(true)
  }

  apply(peekCachedMenu())
  isMenuReady.value = Boolean(current)

  onMounted(() => {
    window.addEventListener('menu-updated', onUpdate)
    window.addEventListener('session-scope-changed', onScopeChange)
  })
  onBeforeUnmount(() => {
    disposed = true
    window.removeEventListener('menu-updated', onUpdate)
    window.removeEventListener('session-scope-changed', onScopeChange)
  })

  async function initialize() {
    await whenSessionReady()
    if (disposed) return
    if (!userStore.isInitialized) await userStore.ensureUserReady()
    if (disposed) return
    if (tokenService.getAccess() && (!current || !isMenuCacheFresh())) await load()
    isMenuReady.value = true
  }

  return {
    menuSections, isMenuReady, getSeparator, initialize,
    shouldShowSeparator: index => shouldShowSeparatorAt(index, separators.value),
  }
}
