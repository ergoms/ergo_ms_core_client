/**
 * СЕРВИС ДЛЯ РАБОТЫ С МЕНЮ
 * 
 * Загружает и управляет конфигурацией меню через API.
 * Поддерживает кеширование и обновление в реальном времени.
 */

import { apiClient } from '@/js/api/manager'
import { endpoints } from '@/js/api/endpoints'
import { normalizeLucideIconName, preloadMenuIconsFromData } from '@/config/icons-mapping.js'
import { logWarn } from '@/js/utils/logError.js'
import tokenService from '@/core/cms/js/tokenService.js'
import {
  collectRemovedMenuRouteNames,
  isScopeRequiredMenuRoutePrefix,
} from '@/integrations/menuExtensions.js'

// In-memory кеш меню. Прогревается в main.js до монтирования, поэтому MenuList
// может синхронно отрисовать меню с первого кадра (см. peekCachedMenu).
let menuCache = null
let cacheTimestamp = null
const CACHE_TTL = 5 * 60 * 1000 // 5 минут

let menuRequest = null

function emptyMenu() {
  return { menu_items: [], separators: [] }
}

export function peekCachedMenu() {
  return menuCache
}

export function isMenuCacheFresh() {
  return Boolean(menuCache && Date.now() - cacheTimestamp < CACHE_TTL)
}

// Смена контекста или сброс кеша отменяет публикацию старого ответа, включая загрузку иконок.
async function cacheMenu(source) {
  const request = source.then(async data => {
    await preloadMenuIconsFromData(data)
    if (menuRequest !== request) return menuCache || emptyMenu()
    menuCache = data
    cacheTimestamp = Date.now()
    return data
  })
  menuRequest = request
  try {
    return await request
  } finally {
    if (menuRequest === request) menuRequest = null
  }
}

export async function getUserMenu(forceRefresh = false) {
  if (!tokenService.getAccess()) return menuCache || emptyMenu()
  if (!forceRefresh && isMenuCacheFresh()) return menuCache

  try {
    if (!forceRefresh && menuRequest) return await menuRequest
    return await cacheMenu(menuResponse(apiClient.get(endpoints.cms.menu.userMenu), 'Ошибка загрузки меню'))
  } catch (error) {
    logError('Ошибка загрузки меню:', error)
    return emptyMenu()
  }
}

export function clearMenuCache() {
  menuRequest = null
  menuCache = null
  cacheTimestamp = null
}

export function notifyMenuUpdated() {
  clearMenuCache()
  window.dispatchEvent(new CustomEvent('menu-updated'))
}

export async function applyMenuBootstrap(menuData) {
  if (!menuData || typeof menuData !== 'object') return emptyMenu()
  return cacheMenu(Promise.resolve({
    menu_items: menuData.menu_items || [],
    separators: menuData.separators || [],
  }))
}

/**
 * Преобразует данные меню из API в формат для компонентов
 * @param {Object} menuData - Данные из API
 * @returns {Array} - Массив секций меню для отображения
 */
export function transformMenuData(menuData) {
  const { menu_items = [] } = menuData
  
  return menu_items.map(item => transformMenuItem(item))
}

/**
 * Преобразует элемент меню
 * @param {Object} item - Элемент меню из API
 * @returns {Object} - Преобразованный элемент
 */
function transformMenuItem(item) {
  const entry = {
    id: item.id,
    catalog_key: item.catalog_key,
    routeName: item.route_name,
    name: item.name,
    title: item.name,
    icon: normalizeLucideIconName(item.icon),
    order: item.order,
    item_type: item.item_type,
  }
  if (item.item_type === 'offcanvas' && item.page) {
    entry.page = item.page
    entry.isOffcanvas = true
  }
  if (item.item_type === 'external' && item.external_url) entry.externalUrl = item.external_url
  for (const child of item.children || []) {
    const key = child.children?.length ? 'children' : 'list'
    entry[key] ??= []
    entry[key].push(transformMenuItem(child))
  }
  return entry
}

function shouldHideMenuRouteWithoutSessionScope(routeName, resolveRouteMeta) {
  if (!routeName || typeof resolveRouteMeta !== 'function') {
    return false
  }

  if (tokenService.hasActiveSessionScope()) {
    return false
  }

  const meta = resolveRouteMeta(routeName)
  if (!meta) {
    return isScopeRequiredMenuRoutePrefix(routeName)
  }

  if (meta.menuVisibleWithoutSessionScope === true) {
    return false
  }

  if (meta.hideInMenuWithoutSessionScope === true) {
    return true
  }

  if (meta.requiresActiveSessionScope === true || meta.requiresSessionScope === true) {
    return true
  }

  return false
}

function filterMenuListItem(item, resolveRouteMeta, removed) {
  if (removed.has(item.routeName)) {
    return null
  }
  if (shouldHideMenuRouteWithoutSessionScope(item.routeName, resolveRouteMeta)) {
    return null
  }
  return item
}

function filterMenuSection(section, resolveRouteMeta, removed) {
  if (!section.list?.length && !section.children?.length) {
    return filterMenuListItem(section, resolveRouteMeta, removed)
  }
  const next = { ...section }

  if (Array.isArray(next.list)) {
    next.list = next.list
      .map((item) => filterMenuListItem(item, resolveRouteMeta, removed))
      .filter(Boolean)
  }

  if (Array.isArray(next.children)) {
    next.children = next.children
      .map((child) => filterMenuSection(child, resolveRouteMeta, removed))
      .filter(Boolean)
  }

  if (next.list?.length || next.children?.length) return next
  return next.routeName ? filterMenuListItem(next, resolveRouteMeta, removed) : null
}

/**
 * Скрывает пункты меню, недоступные без активного session-scope в JWT.
 * @param {Array} sections - результат transformMenuData
 * @param {(routeName: string) => object|null} resolveRouteMeta
 */
export function filterMenuSectionsForSessionScope(sections, resolveRouteMeta) {
  if (!Array.isArray(sections) || sections.length === 0) {
    return sections
  }

  const removed = collectRemovedMenuRouteNames()
  return sections
    .map((section) => filterMenuSection(section, resolveRouteMeta, removed))
    .filter(Boolean)
}

/**
 * Получает разделители в формате для компонентов
 * @param {Array} separators - Разделители из API
 * @param {Array} menuItems - Элементы меню из API (для вычисления индексов)
 * @returns {Object} - Объект {byOrderIndex: {index: name}, separatorsList: [...]}
 */
export function transformSeparators(separators, menuItems = []) {
  const byOrderIndex = {}
  
  // Сортируем разделители по before_order (layout материализован на сервере)
  const sortedSeparators = [...separators]
    .filter(sep => sep.is_active)
    .sort((a, b) => a.before_order - b.before_order)
  
  sortedSeparators.forEach(sep => {
    let index = -1
    // Предпочтительно якорь catalog_key — не плывёт при sync
    if (sep.before_catalog_key) {
      index = menuItems.findIndex(item => item.catalog_key === sep.before_catalog_key)
    }
    if (index === -1) {
      index = menuItems.findIndex(item => item.order >= sep.before_order)
    }
    
    if (index !== -1) {
      byOrderIndex[index] = sep.name
    } else if (menuItems.length > 0) {
      byOrderIndex[menuItems.length] = sep.name
    }
  })
  
  return { byOrderIndex, separatorsList: sortedSeparators }
}

/**
 * Проверяет, нужно ли показывать разделитель перед элементом
 * @param {number} index - Индекс элемента
 * @param {Object} separatorsConfig - Конфигурация разделителей
 * @returns {boolean}
 */
export function shouldShowSeparatorAt(index, separatorsConfig) {
  return separatorsConfig.byOrderIndex && 
         separatorsConfig.byOrderIndex[index] !== undefined
}

/**
 * Получает текст разделителя по индексу
 * @param {number} index - Индекс элемента
 * @param {Object} separatorsConfig - Конфигурация разделителей
 * @returns {string|null}
 */
export function getSeparatorTextAt(index, separatorsConfig) {
  if (separatorsConfig.byOrderIndex && separatorsConfig.byOrderIndex[index]) {
    return separatorsConfig.byOrderIndex[index]
  }
  return null
}

async function menuResponse(request, fallback, invalidate = false) {
  const response = await request
  if (!response.success) throw new Error(response.error || response.message || fallback)
  if (invalidate) clearMenuCache()
  return response.data
}

export async function getMenuItems({ parentId, includeInactive } = {}) {
  const query = new URLSearchParams()
  if (parentId !== undefined) query.append('parent_id', parentId)
  if (includeInactive) query.append('include_inactive', 'true')
  return menuResponse(apiClient.get(`${endpoints.cms.menu.items}?${query}`), 'Ошибка загрузки элементов меню')
}

export function createMenuItem(data) {
  return menuResponse(apiClient.post(endpoints.cms.menu.items, data), 'Ошибка создания элемента меню', true)
}

export function updateMenuItem(id, data) {
  return menuResponse(apiClient.put(endpoints.cms.menu.itemDetail(id), data), 'Ошибка обновления элемента меню', true)
}

export async function deleteMenuItem(id) {
  await menuResponse(apiClient.delete(endpoints.cms.menu.itemDetail(id)), 'Ошибка удаления элемента меню', true)
}

export async function reorderMenuItems(items) {
  await menuResponse(apiClient.post(endpoints.cms.menu.reorder, { items }), 'Ошибка изменения порядка', true)
}

export function getMenuSeparators() {
  return menuResponse(apiClient.get(endpoints.cms.menu.separators), 'Ошибка загрузки разделителей')
}

export function createMenuSeparator(data) {
  return menuResponse(apiClient.post(endpoints.cms.menu.separators, data), 'Ошибка создания разделителя', true)
}

export function updateMenuSeparator(id, data) {
  return menuResponse(apiClient.put(endpoints.cms.menu.separatorDetail(id), data), 'Ошибка обновления разделителя', true)
}

export async function deleteMenuSeparator(id) {
  await menuResponse(apiClient.delete(endpoints.cms.menu.separatorDetail(id)), 'Ошибка удаления разделителя', true)
}

export function getAvailableIcons() {
  return menuResponse(apiClient.get(endpoints.cms.menu.availableIcons), 'Ошибка загрузки иконок')
}

export function restoreMenuFromMigrations() {
  return menuResponse(apiClient.post(endpoints.cms.menu.restore, {}), 'Ошибка восстановления меню', true)
}

export function undoRestoreMenu(undoToken) {
  return menuResponse(apiClient.post(endpoints.cms.menu.restoreUndo, { undo_token: undoToken }), 'Ошибка отмены восстановления меню', true)
}

/**
 * Записывает лог доступа к элементу меню
 * @param {number} menuItemId - ID элемента меню
 * @returns {Promise<void>}
 */
export async function logMenuAccess(menuItemId) {
  try {
    await apiClient.post(endpoints.cms.menu.accessLog, { menu_item_id: menuItemId })
  } catch (error) {
    // Логирование не критично, но пишем безопасно (без сырого объекта ошибки)
    logWarn('Ошибка логирования доступа к меню', error)
  }
}

export default {
  getUserMenu,
  applyMenuBootstrap,
  peekCachedMenu,
  clearMenuCache,
  transformMenuData,
  filterMenuSectionsForSessionScope,
  transformSeparators,
  shouldShowSeparatorAt,
  getSeparatorTextAt,
  getMenuItems,
  createMenuItem,
  updateMenuItem,
  deleteMenuItem,
  reorderMenuItems,
  getMenuSeparators,
  createMenuSeparator,
  updateMenuSeparator,
  deleteMenuSeparator,
  getAvailableIcons,
  logMenuAccess
}
