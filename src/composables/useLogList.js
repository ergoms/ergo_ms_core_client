import { computed, onScopeDispose, ref } from 'vue'
import { useListSearch } from '@/composables/useListSearch.js'
import { useServerPage } from '@/composables/useServerSearchList.js'
import { filtersObjectFromState, filtersObjectToPatch } from '@/composables/useRouteQueryState.js'
import { apiClient } from '@/js/api/manager.js'
import { useToast } from '@/js/utils/toast.js'
import { tGlobal } from '@/i18n/index.js'

export function useLogList({ filterMap, schema = {}, syncRouteQuery, pageSize, endpoint, buildParams, loadError }) {
  const toast = useToast()
  const fields = Object.fromEntries(Object.keys(filterMap).map(key => [key, { default: '' }]))
  const { state, patchState, watchState, searchQuery, currentPage, handleSearchQuery, goToPage } = useListSearch(
    { ...fields, ...schema },
    { syncRouteQuery, debounceKeys: syncRouteQuery ? ['q'] : [], preserveKeys: ['tab'] },
  )
  const filters = computed({
    get: () => filtersObjectFromState(state.value, filterMap),
    set: values => patchState(filtersObjectToPatch(values, filterMap), { immediate: true }),
  })

  const page = useServerPage({
    state, patchState, pageSize,
    fetchPage: async () => {
      const response = await apiClient.get(endpoint, buildParams())
      return response.data || {}
    },
    onError: error => {
      logError(tGlobal(loadError), error)
      toast.error(tGlobal(loadError))
    },
  })

  let initialized = false
  function initialize() {
    initialized = true
    return page.load()
  }

  watchState(() => {
    if (initialized) void page.load()
  })

  function handlePageChange(value) {
    const next = Number(value)
    if (Number.isInteger(next) && next > 0 && next !== currentPage.value) goToPage(next)
  }

  return {
    ...page, state, patchState, filters, searchQuery, currentPage, handleSearchQuery, handlePageChange,
    initialize, refresh: () => page.load({ spinRefresh: true }),
  }
}

export function useLogDetails({ getItemKey, request, loadError, reset }) {
  const toast = useToast()
  const selected = ref(null)
  const showDetailsModal = computed(() => selected.value != null)
  let revision = 0

  function close() {
    revision += 1
    selected.value = null
    reset?.()
  }
  onScopeDispose(close)

  async function open(item) {
    const key = item && getItemKey(item)
    if (!key) return
    const current = ++revision
    reset?.()
    selected.value = item
    try {
      const result = await request(key)
      if (current === revision && result?.data) selected.value = result.data
    } catch (error) {
      if (current !== revision) return
      logError(tGlobal(loadError), error)
      toast.error(tGlobal(loadError))
      close()
    }
  }

  return { selected, showDetailsModal, open, close }
}
