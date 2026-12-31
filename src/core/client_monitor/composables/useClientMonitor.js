import { buildFilterTooltip } from '@/js/utils/filterTooltip.js'
import { useLogList, useLogDetails } from '@/composables/useLogList.js'
import { ref, computed } from 'vue'
import { apiClient } from '@/js/api/manager.js'
import { useToast } from '@/js/utils/toast.js'
import { copyTextToClipboard } from '@/js/utils/clipboard.js'
import { tGlobal } from '@/i18n/index.js'
import { clientMonitorEndpoints as ep } from '@/core/client_monitor/js/endpoints.js'

export const CLIENT_MONITOR_FILTER_MAP = {
  has_errors: 'hasErrors',
  date_from: 'dateFrom',
  date_to: 'dateTo',
}

export function getClientMonitorColumns() {
  return [
    {
      key: 'last_event_at',
      label: tGlobal('admin.clientMonitor.lastEvent'),
      headerStyle: { whiteSpace: 'nowrap' },
    },
    { key: 'user_label', label: tGlobal('admin.clientMonitor.user') },
    {
      key: 'has_errors',
      label: tGlobal('admin.clientMonitor.errors'),
      headerStyle: { textAlign: 'center' },
      cellStyle: { textAlign: 'center' },
      hideBelow: 'md',
    },
    {
      key: 'event_count',
      label: tGlobal('admin.clientMonitor.events'),
      hideBelow: 'md',
    },
    {
      key: 'client_version',
      label: tGlobal('admin.clientMonitor.version'),
      hideBelow: 'lg',
    },
    {
      key: 'actions',
      label: '',
      headerStyle: { textAlign: 'right' },
      cellStyle: { textAlign: 'right' },
    },
  ]
}

/**
 * @param {object} [options]
 * @param {boolean} [options.syncRouteQuery=true]
 */
export function useClientMonitor(options = {}) {
  const toast = useToast()
  const syncRouteQuery = options.syncRouteQuery !== false

  const pageSize = ref(50)

  const events = ref([])
  const intervals = ref([])
  const eventsLoading = ref(false)
  const eventsPage = ref(1)
  const eventsTotal = ref(0)
  const eventsHasNext = ref(false)
  const eventsPageSize = 100

  const {
    state: listState, filters: monitorFilters, searchQuery, currentPage, rows: sessions, total: totalSessions,
    isLoading, isRefreshing, initialize, refresh: refreshSessions, handleSearchQuery, handlePageChange,
  } = useLogList({
    filterMap: CLIENT_MONITOR_FILTER_MAP,
    schema: { has_errors: { default: '', enum: ['', '1'] } },
    syncRouteQuery,
    pageSize,
    endpoint: ep.clientMonitor.sessions,
    buildParams: buildListParams,
    loadError: 'admin.clientMonitor.loadError',
  })

  const monitorFilterFields = computed(() => [
    { type: 'heading', label: tGlobal('admin.clientMonitor.filtersHeading') },
    {
      type: 'select',
      key: 'hasErrors',
      label: tGlobal('admin.clientMonitor.errorsFilter'),
      options: [
        { id: '', name: tGlobal('admin.clientMonitor.allSessions') },
        { id: '1', name: tGlobal('admin.clientMonitor.withErrors') },
      ],
      valueKey: 'id',
      labelKey: 'name',
      includeAllOption: false,
    },
    { type: 'heading', label: tGlobal('admin.clientMonitor.period') },
    { type: 'date', key: 'dateFrom', label: tGlobal('admin.clientMonitor.dateFrom') },
    { type: 'date', key: 'dateTo', label: tGlobal('admin.clientMonitor.dateTo') },
  ])

  const monitorFiltersTooltip = computed(() =>
    buildFilterTooltip(monitorFilterFields.value, monitorFilters.value),
  )

  const getItemKey = (item) => item.public_id

  function buildListParams() {
    const params = {
      page: currentPage.value,
      page_size: pageSize.value,
    }
    if (searchQuery.value.trim()) {
      params.q = searchQuery.value.trim()
    }
    if (listState.value.has_errors === '1') {
      params.has_errors = 'true'
    }
    if (listState.value.date_from) {
      params.date_from = `${listState.value.date_from}T00:00:00`
    }
    if (listState.value.date_to) {
      params.date_to = `${listState.value.date_to}T23:59:59`
    }
    return params
  }

  let sessionRevision = 0
  let eventsRequest = 0
  const {
    selected: selectedSession, showDetailsModal, open: openSession, close: closeSession,
  } = useLogDetails({
    getItemKey,
    loadError: 'admin.clientMonitor.detailsLoadError',
    reset: resetSession,
    async request(id) {
      const [detail] = await Promise.all([
        apiClient.get(ep.clientMonitor.session(id)), loadEvents(), loadIntervals(),
      ])
      return detail
    },
  })

  function resetSession() {
    sessionRevision += 1
    eventsRequest += 1
    eventsLoading.value = false
    events.value = []
    intervals.value = []
    eventsPage.value = 1
    eventsTotal.value = 0
    eventsHasNext.value = false
  }

  async function loadEvents() {
    const request = ++eventsRequest
    eventsLoading.value = true
    try {
      const response = await apiClient.get(
        ep.clientMonitor.events(selectedSession.value.public_id),
        { page: eventsPage.value, page_size: eventsPageSize },
      )
      if (request !== eventsRequest) return
      const data = response.data || {}
      events.value = data.results || []
      eventsTotal.value = data.count || 0
      eventsHasNext.value = Boolean(data.has_next)
    } catch (error) {
      if (request !== eventsRequest) return
      logError(tGlobal('admin.clientMonitor.eventsLoadError'), error)
      toast.error(tGlobal('admin.clientMonitor.eventsLoadError'))
    } finally {
      if (request === eventsRequest) eventsLoading.value = false
    }
  }

  async function handleEventsPageChange(page) {
    const nextPage = Number(page)
    if (!Number.isFinite(nextPage) || nextPage < 1 || nextPage === eventsPage.value) {
      return
    }
    if (!selectedSession.value) return
    eventsPage.value = nextPage
    await loadEvents()
  }

  async function loadIntervals() {
    const revision = sessionRevision
    if (!selectedSession.value) {
      return
    }
    try {
      const response = await apiClient.get(
        ep.clientMonitor.intervals(selectedSession.value.public_id),
      )
      if (revision !== sessionRevision) return
      intervals.value = response.data?.results || []
    } catch (error) {
      if (revision !== sessionRevision) return
      logError(tGlobal('admin.clientMonitor.intervalsLoadError'), error)
      toast.error(tGlobal('admin.clientMonitor.intervalsLoadError'))
    }
  }

  async function copyDebugPack(params = {}) {
    if (!selectedSession.value) {
      return
    }
    try {
      const response = await apiClient.get(
        ep.clientMonitor.debugPack(selectedSession.value.public_id),
        params,
      )
      const markdown = response.data?.markdown
      if (!markdown) {
        toast.error(tGlobal('admin.clientMonitor.copyEmpty'))
        return
      }
      await copyTextToClipboard(markdown)
      toast.success(tGlobal('admin.clientMonitor.copySuccess'))
    } catch (error) {
      logError(tGlobal('admin.clientMonitor.copyError'), error)
      toast.error(tGlobal('admin.clientMonitor.copyError'))
    }
  }

  return {
    isLoading,
    isRefreshing,
    sessions,
    totalSessions,
    pageSize,
    searchQuery,
    currentPage,
    monitorFilters,
    monitorFilterFields,
    monitorFiltersTooltip,
    selectedSession,
    showDetailsModal,
    events,
    intervals,
    eventsLoading,
    eventsPage,
    eventsTotal,
    eventsHasNext,
    eventsPageSize,
    getItemKey,
    initialize,
    openSession,
    closeSession,
    handleEventsPageChange,
    copyDebugPack,
    refreshSessions,
    handleSearchQuery,
    handlePageChange,
  }
}
