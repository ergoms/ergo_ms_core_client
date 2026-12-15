import { createApp } from 'vue'
import { createPinia } from 'pinia'

import { bootLocalesPromise, i18n } from '@/i18n/index.js'
import { clientEnv } from '@/js/clientEnv.js'
import { preloadRouteLayout } from './routeLayouts.js'

/**
 * Откладывает некритичную работу после первого paint (не конкурирует с layout/session на 3G).
 * @param {() => void} fn
 */
function runWhenIdle(fn) {
  if (typeof window !== 'undefined' && typeof window.requestIdleCallback === 'function') {
    window.requestIdleCallback(() => fn(), { timeout: 4000 })
    return
  }
  setTimeout(fn, 1)
}

/**
 * @typedef {object} RunClientBootOptions
 * @property {HTMLElement|string} [mount='#app']
 * @property {boolean} [enableIdlePostBoot=false]
 * @property {(ctx: { app: import('vue').App, pinia: import('pinia').Pinia, i18n: typeof i18n }) => Promise<void>|void} [beforeMount]
 */

/**
 * Общие шаги boot клиента (main.js и bootstrapErgoClient.js).
 * initUiPreferences вызывает caller до runClientBoot при необходимости.
 *
 * @param {RunClientBootOptions} [options]
 * @returns {Promise<{ app: import('vue').App, router: import('vue-router').Router }>}
 */
export async function runClientBoot(options = {}) {
  const {
    mount = '#app',
    enableIdlePostBoot = false,
    beforeMount,
  } = options

  // Карта загрузчиков не исполняет модули. Начинаем её загрузку вместе с языком.
  await Promise.all([
    bootLocalesPromise,
    import('@/modules/core/ModuleLoader.js').then(({ ensureSharedGlobs }) => ensureSharedGlobs()),
  ])

  // Здесь только загрузка кода. Сессию и маршруты запускаем после установки
  // Pinia и регистрации манифестов standalone-клиента.
  const [
    appModule,
    autoAnimateModule,
    cspStyleModule,
    wordmarkModule,
    { bootstrapAppSession },
    { initEndpoints },
    routersModule,
    { installStaleClientGuards },
    { authRoutes },
  ] = await Promise.all([
    import('@/App.vue'),
    import('@/js/utils/autoAnimatePlugin.js'),
    import('@/js/cspInlineStyle.js'),
    import('@/js/siteWordmark.js'),
    import('@/js/bootstrapSession.js'),
    import('@/js/api/endpoints.js'),
    import('@/js/routers.js'),
    import('@/js/staleClientGuard.js'),
    import('@/config/routes.js'),
    import('@/core/cms/js/uiSettings.js'),
    import('@/js/bootstrapMask.js'),
  ])

  const app = createApp(appModule.default)
  const pinia = createPinia()

  app.use(pinia)
  app.use(i18n)
  app.use(autoAnimateModule.gatedAutoAnimatePlugin)
  app.use(cspStyleModule.cspStyleDirectivePlugin)

  if (typeof document !== 'undefined') {
    document.title = wordmarkModule.DEFAULT_SITE_NAME
  }

  const ctx = { app, pinia, i18n }

  if (beforeMount) {
    await beforeMount(ctx)
  }

  // Формам входа достаточно переводов ядра. При прямом входе в модуль
  // сохраняем раннюю загрузку его переводов параллельно с сессией.
  const isAuthPage = (path) => authRoutes.some((route) => route.path === path)
  const deferLocales = typeof window !== 'undefined' && isAuthPage(window.location.pathname)
  const loadModuleLocales = () => {
    void import('@/modules/i18n/LocaleManager.js')
      .then(({ preloadModuleLocales }) => preloadModuleLocales())
      .catch(() => {})
  }
  if (!deferLocales) {
    loadModuleLocales()
  }

  await initEndpoints()
  void bootstrapAppSession()
  const router = await routersModule.initRouter()
  if (deferLocales) {
    const unregister = router.beforeEach((to) => {
      if (!isAuthPage(to.path)) {
        unregister()
        loadModuleLocales()
      }
    })
  }
  // После проверок доступа загружаем разметку параллельно с самой страницей.
  router.beforeEach(preloadRouteLayout)
  app.use(router)

  installStaleClientGuards({ app, router })

  app.mount(mount)

  if (enableIdlePostBoot) {
    runWhenIdle(() => {
      if (clientEnv.monitoringEnabled) {
        void import('@/core/client_monitor/loadCollector.js')
          .then(({ loadCollector }) => loadCollector())
          .then(({ initClientMonitor }) => {
            void import('@/js/api/manager.js').then(({ apiClient }) => {
              initClientMonitor({ app, router, axiosInstance: apiClient.client })
            })
          })
          .catch(() => {})
      }

      void import('@/js/theme-service.js')
        .then(({ syncSiteThemeFromApi }) => syncSiteThemeFromApi())
        .catch(() => {})

      void import('@/modules/themes/ThemeDefaultsManager.js')
        .then(({ preloadModuleThemeManifests }) => preloadModuleThemeManifests())
        .catch(() => {})
    })
  }

  return { app, router }
}
