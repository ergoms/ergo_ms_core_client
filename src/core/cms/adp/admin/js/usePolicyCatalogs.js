import { computed, ref } from 'vue'
import { useAppI18n } from '@/i18n/useAppI18n.js'
import { useToast } from '@/js/utils/toast.js'
import { buildModulePageGroups, formatPageOptionLabel, resolvePageTitle } from '@/core/cms/js/adminSelectOptions.js'
import {
  getPages, getApiEndpoints, getModuleCatalog, syncPages, syncApiEndpoints,
} from '@/core/cms/adp/admin/js/adminAccessApi.js'

function endpointAsPage(endpoint) {
  const moduleName = endpoint.module_name || endpoint.module || 'core'
  return {
    id: endpoint.id,
    path: endpoint.path,
    title: endpoint.title || endpoint.name || endpoint.path,
    name: endpoint.name || '',
    module_name: moduleName,
    module: moduleName,
  }
}

function resourceCatalog(pages, modules) {
  const byPath = computed(() => new Map(pages.value.map(page => [page.path, page])))
  const catalog = computed(() => ({
    pages: pages.value,
    moduleCatalog: modules.value,
    modulePageGroups: buildModulePageGroups(pages.value, modules.value),
  }))
  return { byPath, catalog }
}

export function usePolicyCatalogs() {
  const { t } = useAppI18n()
  const toast = useToast()
  const isCatalogLoading = ref(false)
  const isCatalogSyncing = ref(false)
  const pages = ref([])
  const endpoints = ref([])
  const modules = ref([])
  const endpointModules = ref([])

  const url = resourceCatalog(pages, modules)
  const apiModules = computed(() => endpointModules.value.length ? endpointModules.value : modules.value)
  const api = resourceCatalog(endpoints, apiModules)

  function resolveResourceLabel(path) {
    const endpoint = api.byPath.value.get(path)
    const label = endpoint && formatPageOptionLabel(endpoint)
    if (label && label !== path) return label
    const page = url.byPath.value.get(path)
    return page ? formatPageOptionLabel(page) : path || ''
  }

  function resolveResourceTitle(path) {
    return resolvePageTitle(url.byPath.value.get(path), '') || resolvePageTitle(api.byPath.value.get(path))
  }

  async function loadModules() {
    try {
      const data = await getModuleCatalog()
      modules.value = Array.isArray(data?.modules) ? data.modules : []
    } catch (error) {
      logError('Ошибка загрузки каталога модулей', error)
    }
  }

  async function loadPages() {
    const data = await getPages()
    pages.value = Array.isArray(data?.pages) ? data.pages : []
  }

  async function loadEndpoints() {
    const data = await getApiEndpoints()
    endpoints.value = Array.isArray(data?.endpoints) ? data.endpoints.map(endpointAsPage) : []
    endpointModules.value = Array.isArray(data?.modules) ? data.modules : []
  }

  async function runRequest(request, errorMessage) {
    try {
      await request()
      return true
    } catch (error) {
      logError(errorMessage, error)
      if (!isCatalogSyncing.value) toast.error(errorMessage)
      return false
    }
  }

  async function loadCatalogs({ routes = true, apiEndpoints = true } = {}) {
    isCatalogLoading.value = true
    try {
      const [pagesLoaded, endpointsLoaded] = await Promise.all([
        !routes || runRequest(loadPages, t('admin.policies.catalogLoadToast')),
        !apiEndpoints || runRequest(loadEndpoints, t('admin.policies.apiCatalogLoadToast')),
        loadModules(),
      ])
      return pagesLoaded && endpointsLoaded
    } finally {
      isCatalogLoading.value = false
    }
  }

  async function syncCatalogs() {
    isCatalogSyncing.value = true
    try {
      const errorMessage = t('admin.policies.catalogSyncError')
      const [routes, apiEndpoints] = await Promise.all([
        runRequest(syncPages, errorMessage),
        runRequest(syncApiEndpoints, errorMessage),
      ])
      const changed = routes || apiEndpoints
      const loaded = changed && await loadCatalogs({ routes, apiEndpoints })
      return { changed, success: routes && apiEndpoints && loaded }
    } finally {
      isCatalogSyncing.value = false
    }
  }

  return {
    urlCatalog: url.catalog,
    apiCatalog: api.catalog,
    isCatalogLoading, isCatalogSyncing, loadCatalogs, syncCatalogs, resolveResourceLabel, resolveResourceTitle,
  }
}
