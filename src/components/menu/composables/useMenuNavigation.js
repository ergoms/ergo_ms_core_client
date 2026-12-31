import { ref, watch } from 'vue'
import { useRoute } from 'vue-router'

export function getMenuGroupKey(section) {
  if (!section) return null
  if (section.id != null) return `id:${section.id}`
  if (section.routeName) return `route:${section.routeName}`
  const label = section.title || section.name
  return label ? `name:${label}` : null
}

export function buildMenuItemGroupId(item, level) {
  return `${item.routeName || item.page || item.name}_${level}`
}

export function menuChildren(item) {
  const rows = [...(item.list || []), ...(item.children || [])]
  const order = row => row.order ?? (row.list || row.children ? 0 : Number.MAX_SAFE_INTEGER)
  return rows.sort((a, b) => order(a) - order(b))
}

// За один обход находим раздел и все группы, которые нужно раскрыть для маршрута.
function findRoutePath(items, routeName) {
  for (const item of items) {
    if (item.routeName === routeName) return [item]
    const path = findRoutePath(item.list || [], routeName) || findRoutePath(item.children || [], routeName)
    if (path) return [item, ...path]
  }
  return null
}

/**
 * Composable для управления навигацией в меню
 */
export function useMenuNavigation(menuSections) {
  const route = useRoute()
  const openGroupKey = ref(null)
  const manuallyCollapsedGroups = ref(new Set())
  const nestedOpenStates = ref({})
  const manuallyCollapsedNested = ref(new Set())

  const syncOpenGroupForRoute = (currentRouteName) => {
    if (!menuSections.value?.length || !currentRouteName) {
      return
    }

    const rootRoute = route.matched[0]?.name
    const path = findRoutePath(menuSections.value, currentRouteName)
      || (rootRoute && rootRoute !== currentRouteName && findRoutePath(menuSections.value, rootRoute))
    const parentGroupKey = getMenuGroupKey(path?.[0])

    if (!parentGroupKey) {
      manuallyCollapsedGroups.value.clear()
      return
    }

    for (const collapsedKey of [...manuallyCollapsedGroups.value]) {
      if (collapsedKey !== parentGroupKey) {
        manuallyCollapsedGroups.value.delete(collapsedKey)
      }
    }

    if (!manuallyCollapsedGroups.value.has(parentGroupKey)) {
      openGroupKey.value = parentGroupKey
    }

    for (let index = 1; index < path.length - 1; index++) {
      const groupId = buildMenuItemGroupId(path[index], index - 1)
      if (!manuallyCollapsedNested.value.has(groupId)) nestedOpenStates.value[groupId] = true
    }
  }

  const toggleGroup = (groupKey) => {
    if (!groupKey) return

    if (openGroupKey.value === groupKey) {
      manuallyCollapsedGroups.value.add(groupKey)
      openGroupKey.value = null
      return
    }

    manuallyCollapsedGroups.value.delete(groupKey)
    openGroupKey.value = groupKey
  }

  const toggleNestedGroup = (groupId) => {
    if (nestedOpenStates.value[groupId]) {
      manuallyCollapsedNested.value.add(groupId)
      nestedOpenStates.value[groupId] = false
      return
    }

    manuallyCollapsedNested.value.delete(groupId)
    nestedOpenStates.value[groupId] = true
  }

  watch(
    [() => route.matched, menuSections],
    () => syncOpenGroupForRoute(route.name || route.matched[0]?.name),
    { immediate: true },
  )

  return {
    getMenuGroupKey,
    openGroupKey,
    nestedOpenStates,
    toggleGroup,
    toggleNestedGroup,
    syncOpenGroupForRoute,
  }
}
