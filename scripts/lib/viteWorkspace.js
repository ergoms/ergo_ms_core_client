import fs from 'node:fs'
import path from 'node:path'
import { createRequire, isBuiltin } from 'node:module'
import { clientProjectRoot as projectRoot } from './parse-disabled-modules.js'

export const npmRoot = path.resolve(projectRoot, 'virtual_env/npm')
export const npmModules = path.join(npmRoot, 'node_modules')
export const requireFromNpm = createRequire(path.join(npmModules, '_ergo_resolve.js'))

// Отрисовщик графиков не должен попадать целиком в код компонента LiveRateChart.
export const chartRendererGroup = {
  name: 'vendor_zrender',
  test: /[\\/]node_modules[\\/]zrender[\\/]/,
  includeDependenciesRecursively: false,
}

// Каталоги приложения и модулей не являются потомками npm workspace.
export function resolveFromNpmRootPlugin({ external = [], remote = false } = {}) {
  const npmImporter = path.join(npmRoot, 'package.json')
  return {
    name: 'resolve-from-npm-root',
    enforce: 'pre',
    async resolveId(id, _importer, options) {
      if (
        !id ||
        id.startsWith('\0') ||
        id.startsWith('.') ||
        id.startsWith('/') ||
        id.startsWith('@/') ||
        id.startsWith('@modules/') ||
        path.isAbsolute(id) ||
        external.includes(id) ||
        (remote && id.startsWith('ergo-shared/')) ||
        isBuiltin(id)
      ) {
        return null
      }
      const bare = id.startsWith('@')
        ? id.split('/').slice(0, 2).join('/')
        : id.split('/')[0]
      if (!bare || !fs.existsSync(path.join(npmModules, bare))) {
        return null
      }
      // Vite resolve из npm-root — корректные package exports (browser)
      const resolved = await this.resolve(id, npmImporter, { ...options, skipSelf: true })
      if (resolved || remote) {
        return resolved
      }
      // CSS/@import и прочие пути, которые default resolve не поднял
      try {
        const abs = requireFromNpm.resolve(id)
        if (abs && abs !== id && !isBuiltin(abs) && fs.existsSync(abs)) {
          return abs
        }
      } catch {
        /* пакет есть, но субпуть не резолвится через require */
      }
      return null
    },
  }
}

export function warnLucideVueNextImportPlugin() {
  const warned = new Set()
  return {
    name: 'warn-lucide-vue-next',
    enforce: 'pre',
    resolveId(id, importer) {
      if (id !== 'lucide-vue-next' && !id.startsWith('lucide-vue-next/')) {
        return null
      }
      const key = importer || id
      if (!warned.has(key)) {
        warned.add(key)
        const where = importer
          ? path.relative(projectRoot, importer).replaceAll('\\', '/')
          : id
        this.warn(`Импорт lucide-vue-next устарел (${where}). Замените на @lucide/vue.`)
      }
      return null
    },
  }
}
