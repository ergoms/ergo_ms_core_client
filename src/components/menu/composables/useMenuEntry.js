import { computed, inject } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAppI18n } from '@/i18n/useAppI18n.js'
import { resolveMenuItemTitle } from '@/i18n/resolveMenuItemTitle.js'
import { prefetchRouteByName } from '@/js/utils/prefetchRoute.js'
import { MENU_ICON_SIZES_KEY, getDefaultMenuIconSizes } from './useMenuIconSizes'
import { isMenuItemActive } from './isMenuItemActive.js'
import { canNavigateToRoute, isSameMenuRoutePath } from './safeMenuNavigate.js'
import { menuChildren } from './useMenuNavigation.js'

export function useMenuEntry(getItem, { isOpen, toggle, navigate }) {
  const router = useRouter()
  const route = useRoute()
  const { locale } = useAppI18n()
  const sizes = inject(MENU_ICON_SIZES_KEY, null)
  const iconSizes = computed(() => sizes?.value ?? getDefaultMenuIconSizes())
  const iconName = computed(() => typeof getItem().icon === 'string' ? getItem().icon : '')
  const displayTitle = computed(() => {
    void locale.value
    return resolveMenuItemTitle(getItem(), router)
  })
  const children = computed(() => menuChildren(getItem()))
  const isGroup = computed(() => children.value.length > 0)

  function active(item) {
    return isMenuItemActive(item, { route, router }) || item.list?.some(active) || item.children?.some(active)
  }
  const isActive = computed(() => Boolean(active(getItem())))

  function prefetch() {
    const { routeName } = getItem()
    if (routeName) prefetchRouteByName(router, routeName)
  }

  function handleClick(event) {
    event.preventDefault()
    const item = getItem()
    if (!isGroup.value || (item.item_type === 'external' && item.externalUrl)) {
      navigate(item)
      return
    }

    const wasOpen = isOpen()
    toggle()
    if (wasOpen || !canNavigateToRoute(router, item.routeName)) return
    const target = router.resolve({ name: item.routeName })
    if (!isSameMenuRoutePath(route.path, target.path)) navigate(item)
  }

  return { children, isGroup, isActive, iconName, iconSizes, displayTitle, prefetch, handleClick }
}
