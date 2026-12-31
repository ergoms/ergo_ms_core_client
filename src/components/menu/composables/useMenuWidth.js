import { onScopeDispose, ref } from 'vue'

import { tGlobal } from '@/i18n/index.js'
import { getSiteWordmarkText } from '@/js/siteWordmark.js'

const MENU_ITEM_MEASURE_FONT = '14px system-ui, -apple-system, sans-serif'
const SITE_BRAND_MEASURE_FONT = 'bold 22px system-ui, -apple-system, sans-serif'
const VIEWPORT_WIDTH_CAP_FRACTION = 0.26
const MENU_WIDTH_ABSOLUTE_MAX = 280

function effectiveMaxMenuWidth() {
  if (typeof window === 'undefined') return MENU_WIDTH_ABSOLUTE_MAX
  return Math.min(
    MENU_WIDTH_ABSOLUTE_MAX,
    Math.floor(window.innerWidth * VIEWPORT_WIDTH_CAP_FRACTION)
  )
}

/**
 * Composable для управления шириной меню
 */
export function useMenuWidth({
  menuSections, userStore, getSeparator, shouldShowSeparator, onChange, isCollapsed, brandMeasureText,
}) {
  const menuWidth = ref(260)
  const minMenuWidth = 240
  let widthUpdateTimeout = null

  let context

  function toolbarWidth() {
    // Аватар, отступы, три кнопки и границы панели.
    const fixedWidth = 40 + 15 + 32 * 3 + 2 * 2 + 40 + 20
    if (!userStore.user) return fixedWidth + 60
    context.font = MENU_ITEM_MEASURE_FONT
    const name = context.measureText(tGlobal('menu.sidebar.measureNameSample')).width
    context.font = '12px system-ui, -apple-system, sans-serif'
    const status = context.measureText(tGlobal('menu.sidebar.measureOnlineStatus')).width
    return fixedWidth + Math.max(name, status) + 15
  }

  function calculateOptimalWidth() {
    context ??= document.createElement('canvas').getContext('2d')
    if (!context) return minMenuWidth
    let widest = toolbarWidth()
    const fit = (text, padding) => {
      if (text) widest = Math.max(widest, context.measureText(text).width + padding)
    }

    context.font = SITE_BRAND_MEASURE_FONT
    fit(getSiteWordmarkText(), 100)
    fit(brandMeasureText.value?.trim(), 100)
    context.font = MENU_ITEM_MEASURE_FONT
    for (const [index, section] of menuSections.value.entries()) {
      fit(section.title, 72)
      for (const item of section.list || []) fit(item.name, 64)
      if (shouldShowSeparator(index)) fit(getSeparator(index), 56)
    }
    return Math.max(minMenuWidth, Math.min(widest + 8, effectiveMaxMenuWidth()))
  }

  function measure(force = false) {
    clearTimeout(widthUpdateTimeout)
    if (typeof window === 'undefined') return
    const width = calculateOptimalWidth()
    if (!force && width === menuWidth.value) return
    menuWidth.value = width
    onChange(isCollapsed.value, width)
  }

  function updateMenuWidth() {
    clearTimeout(widthUpdateTimeout)
    widthUpdateTimeout = setTimeout(measure, 150)
  }

  onScopeDispose(() => clearTimeout(widthUpdateTimeout))
  return { menuWidth, updateMenuWidth, initializeMenuWidth: () => measure(true) }
}
