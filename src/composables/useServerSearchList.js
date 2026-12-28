import { ref, onMounted, onScopeDispose, unref, watch } from 'vue'
import { useListSearch } from '@/composables/useListSearch.js'

function defaultMapMeta(data) {
  if (Array.isArray(data)) {
    return {
      items: data,
      total: data.length,
      page: 1,
      page_size: data.length,
    }
  }
  return {
    items: data.items
      ?? data.users
      ?? data.invitations
      ?? data.requests
      ?? data.results
      ?? [],
    total: data.total ?? data.count ?? 0,
    page: data.page ?? 1,
    page_size: data.page_size,
  }
}

// Общий загрузчик для списков с разными схемами фильтров и формами ответа API.
export function useServerPage({
  state,
  patchState,
  pageSize,
  fetchPage,
  mapMeta = defaultMapMeta,
  mapRows = (items) => items,
  clearOnError = false,
  onError,
}) {
  const rows = ref([])
  const total = ref(0)
  const isLoading = ref(false)
  const isRefreshing = ref(false)
  let lastRequest = 0
  onScopeDispose(() => { lastRequest += 1 })

  const load = async ({ spinRefresh = false } = {}) => {
    isRefreshing.value = spinRefresh
    const request = ++lastRequest
    isLoading.value = true
    try {
      const pageSizeValue = Number(unref(pageSize)) || 12
      const query = state.value
      const data = await fetchPage(query, pageSizeValue)
      if (request !== lastRequest) return
      const meta = mapMeta(data)
      const lastPage = Math.max(1, Math.ceil(meta.total / (meta.page_size || pageSizeValue)))
      if (!meta.items.length && query.page > lastPage) {
        await patchState({ page: lastPage }, { immediate: true })
        return
      }
      rows.value = mapRows(meta.items)
      total.value = meta.total
      if (meta.page && meta.page !== state.value.page) {
        await patchState({ page: meta.page }, { immediate: true, silent: true })
      }
    } catch (error) {
      if (request !== lastRequest) return
      if (clearOnError) {
        rows.value = []
        total.value = 0
      }
      onError(error)
    } finally {
      if (request === lastRequest) {
        isLoading.value = false
        isRefreshing.value = false
      }
    }
  }

  return { rows, total, isLoading, isRefreshing, load }
}

/**
 * Серверный list с поиском: route state → fetch → rows/total.
 *
 * @param {object} options
 * @param {(params: object) => Promise<unknown>} options.fetchItems
 * @param {Record<string, object>} [options.extraSchema]
 * @param {object} [options.routeOptions]
 * @param {import('vue').Ref<number>|number} [options.pageSize]
 * @param {(items: unknown[]) => unknown[]} [options.mapRows]
 * @param {(data: unknown) => { items: unknown[], total: number, page?: number, page_size?: number }} [options.mapMeta]
 * @param {(state: object, pageSize: number) => object} [options.buildParams]
 * @param {(error: unknown) => void} [options.onError]
 * @param {boolean} [options.immediate=true]
 */
export function useServerSearchList({
  fetchItems,
  extraSchema = {},
  routeOptions = {},
  pageSize = 12,
  mapRows,
  mapMeta,
  buildParams = (state, pageSizeValue) => {
    const q = String(state.q || '').trim()
    return {
      q: q || undefined,
      page: state.page,
      page_size: pageSizeValue,
    }
  },
  immediate = true,
  onError = error => logError('useServerSearchList: ошибка загрузки списка', error),
} = {}) {
  const isQueryWatchReady = ref(false)
  const listSearch = useListSearch(extraSchema, routeOptions)
  const { watchState, state, patchState } = listSearch
  const { rows, total, isLoading, load } = useServerPage({
    state, patchState, pageSize, mapMeta, mapRows,
    fetchPage: (query, size) => fetchItems(buildParams(query, size)),
    clearOnError: true,
    onError,
  })

  watch(
    () => unref(pageSize),
    () => {
      if (!isQueryWatchReady.value) {
        return
      }
      load()
    },
  )

  watchState(() => {
    if (!isQueryWatchReady.value) {
      return
    }
    load()
  })

  onMounted(() => {
    isQueryWatchReady.value = true
    if (immediate) return load()
  })

  return {
    ...listSearch,
    rows,
    total,
    isLoading,
    isQueryWatchReady,
    load,
    pageSize,
  }
}
