import { computed, nextTick, onMounted, onScopeDispose, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useListSearch } from '@/composables/useListSearch.js'
import { getReducedMotionActive } from '@/composables/useUiModes.js'

const HIGHLIGHT_DURATION_MS = 4000
const flag = { default: '', enum: ['', '1'] }

export function useNotificationHistory(inbox) {
  const { items, loading, listTotal, listPageSize, loadPage, ensureInitialized, markRead } = inbox
  const route = useRoute()
  const router = useRouter()
  const { state, patchState, resetState, currentPage, goToPage, watchState } = useListSearch({
    unread: flag,
    archived: flag,
    source: { default: '' },
  })

  const ready = ref(false)
  const highlightedId = ref(null)
  const totalPages = computed(() => Math.max(1, Math.ceil(listTotal.value / listPageSize)))
  let highlightTimer
  let disposed = false

  function flagModel(key) {
    return computed({
      get: () => state.value[key] === '1',
      set: enabled => patchState({ [key]: enabled ? '1' : '' }, { immediate: true }),
    })
  }

  const showOnlyUnread = flagModel('unread')
  const showArchived = flagModel('archived')
  const sourceFilter = computed({
    get: () => state.value.source || null,
    set: source => patchState({ source: source || '' }, { immediate: true }),
  })

  // Пока обновление URL отложено, поле должно показывать весь введённый текст.
  const draft = ref(state.value.q)
  watch(() => state.value.q, q => { draft.value = q })
  const searchQuery = computed({
    get: () => draft.value,
    set: value => {
      draft.value = String(value ?? '')
      patchState({ q: draft.value.trim() })
    },
  })

  const hasSearch = computed(() => Boolean(state.value.q.trim()))
  const hasActiveFilters = computed(() =>
    Boolean(hasSearch.value || showOnlyUnread.value || showArchived.value || sourceFilter.value),
  )

  function resetFilters() {
    draft.value = ''
    return resetState()
  }

  function refresh() {
    return loadPage(currentPage.value, {
      is_read: showOnlyUnread.value ? false : null,
      source_module: sourceFilter.value || '',
      archived: showArchived.value,
      q: state.value.q,
    })
  }

  watchState(() => {
    if (ready.value) refresh()
  })

  watch([loading, ready, listTotal], () => {
    if (!ready.value || loading.value) return
    if (currentPage.value > totalPages.value) goToPage(totalPages.value)
  })

  watch(() => items.value.length, (size, previous) => {
    if (!previous || size || loading.value || !ready.value) return
    if (listTotal.value > 0 && currentPage.value <= totalPages.value) refresh()
  })

  async function openFromQuery() {
    const id = Number(route.query.open)
    if (!id) return
    const { open: _open, ...query } = route.query
    router.replace({ query })
    if (!items.value.some(item => item.id === id)) return

    highlightedId.value = id
    await markRead(id)
    await nextTick()
    if (disposed) return
    document.querySelector(`.notif-page [data-notification-id="${id}"]`)?.scrollIntoView({
      behavior: getReducedMotionActive() ? 'instant' : 'smooth',
      block: 'center',
    })
    highlightTimer = setTimeout(() => { highlightedId.value = null }, HIGHLIGHT_DURATION_MS)
  }

  onMounted(async () => {
    ready.value = true
    const signal = inbox.sessionSignal
    await Promise.all([ensureInitialized({ skipLoad: true }), refresh()])
    if (!disposed && !signal.aborted) await openFromQuery()
  })

  onScopeDispose(() => {
    disposed = true
    clearTimeout(highlightTimer)
  })

  return {
    showOnlyUnread, showArchived, sourceFilter, searchQuery, hasSearch, hasActiveFilters,
    currentPage, goToPage, totalPages, highlightedId, refresh, resetFilters,
  }
}
