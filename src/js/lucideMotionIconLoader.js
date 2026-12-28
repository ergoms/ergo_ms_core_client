/**
 * Ленивая загрузка анимированных иконок Lucide по одной
 * (dist/icons/*.js пакета @respeak/lucide-motion-vue).
 *
 * Имя то же, что у статических глифов: PascalCase, `user-round`, `lucide:Bell`.
 * Алиасы (Home → house) берутся из карты @lucide/vue. Если анимированного
 * файла нет, загрузчик возвращает null — вызывающий показывает LucideIcon.
 */

import { createLucideLoader, loadIconMapModule, normalizeLucideIconName } from './lucideShared.js'

export { normalizeLucideIconName }

/** @type {Promise<typeof import('./lucideMotionIconGlob.js')>|null} */
let iconGlobPromise = null

function loadIconGlob() {
  if (!iconGlobPromise) {
    iconGlobPromise = import('./lucideMotionIconGlob.js')
  }
  return iconGlobPromise
}

/**
 * @param {string} iconName
 * @returns {Promise<string|null>} kebab-файл в пакете анимаций
 */
async function resolveMotionFile(iconName) {
  const key = normalizeLucideIconName(iconName)
  if (!key) {
    return null
  }
  const { LUCIDE_ICON_FILES } = await loadIconMapModule()
  const file = LUCIDE_ICON_FILES[key]
  if (!file) {
    return null
  }
  const { hasMotionIconFile } = await loadIconGlob()
  return hasMotionIconFile(file) ? file : null
}

const loader = createLucideLoader(async key => {
  const file = await resolveMotionFile(key)
  if (!file) return null
  return { file, loadModule: async () => (await loadIconGlob()).loadMotionIconModule(file) }
})

export const getLucideMotionIconAsync = loader.load
export const getLucideMotionIconSync = loader.get
export const preloadLucideMotionIconNames = loader.preload
export const clearLucideMotionIconCache = loader.clear

export async function hasLucideMotionIcon(iconName) {
  return (await resolveMotionFile(iconName)) != null
}

export async function getLucideAnimateIconKeyAsync() {
  const { loadAnimateIconModule } = await loadIconGlob()
  const mod = await loadAnimateIconModule()
  return mod?.A || null
}

export async function getLucideMotionIconNames() {
  const { LUCIDE_ICON_FILES } = await loadIconMapModule()
  const { hasMotionIconFile } = await loadIconGlob()
  return Object.keys(LUCIDE_ICON_FILES)
    .filter((name) => hasMotionIconFile(LUCIDE_ICON_FILES[name]))
    .sort()
}
