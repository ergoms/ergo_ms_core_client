/**
 * Ленивая загрузка иконок Lucide по одной (dist/esm/icons/*.mjs),
 * без import всего barrel @lucide/vue в критический путь.
 *
 * Канонический формат имени — Lucide PascalCase (`User`, `MessageSquareText`).
 * Модули и API передают строку; рендер — через LucideIcon / getLucideIconAsync.
 */

import { CORE_ICON_LOADERS } from '@/js/lucideCoreIcons.generated.js'

import { createLucideLoader, loadIconMapModule, normalizeLucideIconName } from './lucideShared.js'

export { normalizeLucideIconName }

/** @type {Promise<typeof import('./lucideIconGlob.js')>|null} */
let iconGlobPromise = null

function loadIconGlob() {
  if (!iconGlobPromise) {
    iconGlobPromise = import('./lucideIconGlob.js')
  }
  return iconGlobPromise
}

/** @type {Promise<{ MENU_ICON_LOADERS: Record<string, () => Promise<unknown>> }>|null} */
let menuLoadersPromise = null

function loadMenuIconLoaders() {
  if (!menuLoadersPromise) {
    menuLoadersPromise = import('./lucideMenuIcons.generated.js')
  }
  return menuLoadersPromise
}

const loader = createLucideLoader(async key => {
  const core = CORE_ICON_LOADERS[key]
  if (core) return { file: key, loadModule: core }
  const { MENU_ICON_LOADERS } = await loadMenuIconLoaders()
  if (MENU_ICON_LOADERS[key]) return { file: key, loadModule: MENU_ICON_LOADERS[key] }
  const { LUCIDE_ICON_FILES } = await loadIconMapModule()
  const file = LUCIDE_ICON_FILES[key]
  if (!file) return null
  return { file, loadModule: async () => (await loadIconGlob()).loadIconModule(file) }
})

/** @deprecated больше не тянет весь barrel; no-op для совместимости IconManager */
export function preloadLucideIcons() {
  return Promise.resolve()
}

export const getLucideIconAsync = loader.load
export const getLucideIconSync = loader.get
export const preloadLucideIconNames = loader.preload
export const getLoadedLucideIconMapping = loader.snapshot
export const clearLucideIconCache = loader.clear

export async function getLucideIconNames() {
  const { LUCIDE_ICON_NAMES } = await loadIconMapModule()
  return [...LUCIDE_ICON_NAMES]
}
