/**
 * Приводит произвольную строку к каноническому Lucide PascalCase.
 * Принимает: `User`, `user`, `user-round`, `UserIcon`, `lucide:Bell`.
 * Компоненты Vue и пустые значения → null.
 *
 * @param {unknown} name
 * @returns {string|null}
 */
export function normalizeLucideIconName(name) {
  if (typeof name !== 'string') {
    return null
  }
  let s = name.trim()
  if (!s) {
    return null
  }
  if (s.startsWith('lucide:')) {
    s = s.slice(7).trim()
  }
  if (!s) {
    return null
  }
  if (s.endsWith('Icon') && s.length > 4 && s[s.length - 5] !== '-') {
    const without = s.slice(0, -4)
    if (/^[A-Za-z]/.test(without)) {
      s = without
    }
  }
  if (s.includes('-') || s.includes('_')) {
    s = s
      .split(/[-_]/)
      .filter(Boolean)
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
      .join('')
  } else if (s.charAt(0) === s.charAt(0).toLowerCase()) {
    s = s.charAt(0).toUpperCase() + s.slice(1)
  }
  return s || null
}

let iconMapPromise

export function loadIconMapModule() {
  iconMapPromise ??= import('@/js/lucideIconFiles.generated.js')
  return iconMapPromise
}

// Статические и анимированные глифы имеют разные реализации и независимые кэши.
export function createLucideLoader(resolve) {
  const components = new Map()
  const byFile = new Map()
  const pending = new Map()

  async function load(name) {
    const key = normalizeLucideIconName(name)
    if (!key) return null
    if (components.has(key)) return components.get(key)
    if (pending.has(key)) return pending.get(key)

    const result = (async () => {
      const source = await resolve(key)
      if (!source) return null
      const { file, loadModule } = source
      const component = byFile.get(file) || (await loadModule())?.default || null
      if (component && pending.get(key) === result) {
        byFile.set(file, component)
        components.set(key, component)
      }
      return component
    })()
    pending.set(key, result)
    try {
      return await result
    } finally {
      if (pending.get(key) === result) pending.delete(key)
    }
  }

  return {
    load,
    get: name => components.get(normalizeLucideIconName(name)) || null,
    snapshot: () => Object.fromEntries(components),
    async preload(names) {
      if (!Array.isArray(names)) return
      const unique = new Set(names.map(normalizeLucideIconName).filter(Boolean))
      await Promise.all([...unique].map(load))
    },
    clear() {
      components.clear()
      byFile.clear()
      pending.clear()
    },
  }
}

export function lucideSize(value) {
  const text = String(value ?? '').trim()
  const pixels = /^\d+(\.\d+)?$/.test(text) ? Math.round(Number(text)) : null
  if (pixels !== null && pixels >= 10 && pixels <= 64) return { pixels, style: undefined }
  const size = pixels === null ? text || '1em' : pixels + 'px'
  return { pixels: null, style: { width: size, height: size } }
}
