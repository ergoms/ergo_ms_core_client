import { downloadBlob } from '@/js/utils/file-helpers.js'
import { buildFilterTooltip } from '@/js/utils/filterTooltip.js'
import { useLogList, useLogDetails } from '@/composables/useLogList.js'
import { ref, computed, watch, unref } from 'vue'
import { apiClient } from '@/js/api/manager'
import { auditEndpoints } from '@/core/audit/js/endpoints.js'
import { useToast } from '@/js/utils/toast.js'
import { buildActorNameVariants, parseErgoFullNameParts } from '@/js/userAvatar.js'
import { tGlobal } from '@/i18n/index.js'

export const AUDIT_FILTER_MAP = {
  module: 'module',
  action: 'action',
  severity: 'severity',
  actor: 'actor',
  date_from: 'dateFrom',
  date_to: 'dateTo',
}

export function getSeverityMetaMap() {
  return {
    info: { label: tGlobal('admin.audit.severityInfo'), cls: 'audit-severity--info' },
    security: { label: tGlobal('admin.audit.severitySecurity'), cls: 'audit-severity--security' },
    critical: { label: tGlobal('admin.audit.severityCritical'), cls: 'audit-severity--critical' },
  }
}

export function getAuditColumns() {
  return [
    { key: 'created_at', label: tGlobal('admin.audit.time'), headerStyle: { whiteSpace: 'nowrap' } },
    { key: 'action', label: tGlobal('admin.audit.action') },
    { key: 'actor_label', label: tGlobal('admin.audit.initiator') },
    { key: 'entity_label', label: tGlobal('admin.audit.object'), hideBelow: 'md' },
    {
      key: 'severity',
      label: tGlobal('admin.audit.severity'),
      headerStyle: { textAlign: 'center' },
      cellStyle: { textAlign: 'center' },
      hideBelow: 'md',
    },
    { key: 'ip_address', label: 'IP', hideBelow: 'lg' },
    { key: 'actions', label: '', headerStyle: { textAlign: 'right' }, cellStyle: { textAlign: 'right' } },
  ]
}

function resolveActorQueryParams(actorValue) {
  const value = (actorValue || '').trim()
  if (!value) return {}
  if (value.startsWith('label:')) {
    try {
      return { actor_label: decodeURIComponent(value.slice(6)) }
    } catch {
      return { actor_label: value.slice(6) }
    }
  }
  return { actor_ref: value }
}

function formatActorFilterLabel(fullLabel) {
  const label = (fullLabel || '').trim()
  if (!label) return ''
  const variants = buildActorNameVariants({
    ...parseErgoFullNameParts(label),
    fallbackLabel: label,
  })
  return variants.compactDisplay || variants.expandedDisplay || label
}

/**
 * @param {object} options
 * @param {import('vue').Ref<object|null>|object|null} [options.scopeParams]
 *   Доменный scope-фильтр журнала: объект query-параметров (например,
 *   { my_scope_id: 5 }). Ядро не знает конкретных ключей — их задаёт
 *   модуль-владелец домена.
 * @param {boolean} [options.syncRouteQuery=true]
 */
export function useAuditLog(options = {}) {
  const toast = useToast()

  const scopeParamsOption = options.scopeParams ?? null
  const fixedFiltersOption = options.fixedFilters ?? null
  const syncRouteQuery = options.syncRouteQuery !== false

  const resolveFixedFilters = () => resolveParams(fixedFiltersOption)
  const resolveScopeParams = () => resolveParams(scopeParamsOption)

  const isReady = ref(false)

  const rowsPerPage = ref(12)

  const modules = ref([])
  const actionsCatalog = ref([])
  const severities = ref([])
  const actors = ref([])

  const {
    state: listState, patchState, filters: auditFilters, searchQuery, currentPage,
    rows: events, total: totalEvents, isLoading, isRefreshing, load: loadEvents,
    initialize: initializeList, refresh: refreshEvents, handleSearchQuery, handlePageChange,
  } = useLogList({
    filterMap: AUDIT_FILTER_MAP,
    syncRouteQuery,
    pageSize: rowsPerPage,
    endpoint: auditEndpoints.audit.events,
    buildParams: buildListParams,
    loadError: 'admin.audit.loadError',
  })

  const moduleOptions = computed(() =>
    modules.value.map((m) => ({ value: m.module, label: m.module_label })),
  )

  const actionOptions = computed(() => {
    const fixed = resolveFixedFilters()
    const excluded = new Set(
      String(fixed.exclude_actions || '')
        .split(',')
        .map((item) => item.trim())
        .filter(Boolean),
    )
    let list = auditFilters.value.module
      ? actionsCatalog.value.filter((a) => a.module === auditFilters.value.module)
      : actionsCatalog.value
    if (excluded.size) {
      list = list.filter((a) => !excluded.has(a.action))
    }
    // Уникальные action (undo.performed может быть в нескольких секциях каталога).
    const seen = new Set()
    const unique = []
    for (const item of list) {
      if (seen.has(item.action)) continue
      seen.add(item.action)
      unique.push(item)
    }
    return unique.map((a) => ({ value: a.action, label: a.label }))
  })

  const severityOptions = computed(() =>
    severities.value.map((s) => ({ value: s.value, label: s.label })),
  )

  const actorOptions = computed(() =>
    actors.value.map((actor) => {
      const fullLabel = (actor.label || '').trim()
      const nameParts = parseErgoFullNameParts(fullLabel)
      const isOrphan = String(actor.value || '').startsWith('label:')
      return {
        value: actor.value,
        label: formatActorFilterLabel(fullLabel),
        searchLabel: fullLabel,
        userRef: isOrphan ? null : actor.value,
        firstName: nameParts.firstName,
        lastName: nameParts.lastName,
      }
    }),
  )

  const auditFilterFields = computed(() => {
    const fixed = resolveFixedFilters()
    const fields = [
      { type: 'heading', label: tGlobal('admin.audit.event') },
      {
        type: 'select',
        key: 'module',
        label: tGlobal('admin.audit.module'),
        options: moduleOptions.value,
        valueKey: 'value',
        labelKey: 'label',
        includeAllOption: true,
        allLabel: tGlobal('admin.audit.allModules'),
        searchable: true,
      },
    ]
    if (!fixed.action && !fixed.actions) {
      fields.push({
        type: 'select',
        key: 'action',
        label: tGlobal('admin.audit.action'),
        options: actionOptions.value,
        valueKey: 'value',
        labelKey: 'label',
        includeAllOption: true,
        allLabel: tGlobal('admin.audit.allActions'),
        searchable: true,
      })
    }
    fields.push(
      {
        type: 'select',
        key: 'severity',
        label: tGlobal('admin.audit.severity'),
        options: severityOptions.value,
        valueKey: 'value',
        labelKey: 'label',
        includeAllOption: true,
        allLabel: tGlobal('admin.audit.anySeverity'),
      },
      {
        type: 'select',
        key: 'actor',
        label: tGlobal('admin.audit.initiator'),
        options: actorOptions.value,
        valueKey: 'value',
        labelKey: 'label',
        includeAllOption: true,
        allLabel: tGlobal('admin.audit.allInitiators'),
        searchable: true,
        showOptionAvatars: true,
      },
      { type: 'heading', label: tGlobal('admin.audit.period') },
      { type: 'date', key: 'dateFrom', label: tGlobal('admin.audit.dateFrom') },
      { type: 'date', key: 'dateTo', label: tGlobal('admin.audit.dateTo') },
    )
    return fields
  })

  const auditFiltersTooltip = computed(() =>
    buildFilterTooltip(auditFilterFields.value, auditFilters.value),
  )

  watch(
    () => listState.value.module,
    (nextModule, prevModule) => {
      if (nextModule === prevModule || !listState.value.action) return
      patchState({ action: '' }, { immediate: true })
    },
  )

  function resolveParams(source) {
    const raw = unref(source)
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {}
    const params = {}
    for (const [key, value] of Object.entries(raw)) {
      if (value == null || value === '') continue
      if (typeof value === 'object') continue
      params[key] = value
    }
    return params
  }

  function buildListParams() {
    const fixed = resolveFixedFilters()
    const params = {
      page: currentPage.value,
      page_size: rowsPerPage.value,
      ...resolveScopeParams(),
    }
    if (auditFilters.value.module) params.source_module = auditFilters.value.module
    if (fixed.actions) {
      params.actions = fixed.actions
    } else if (fixed.action) {
      params.action = fixed.action
    } else if (auditFilters.value.action) {
      params.action = auditFilters.value.action
    }
    if (fixed.exclude_actions) {
      params.exclude_actions = fixed.exclude_actions
    }
    if (auditFilters.value.severity) params.severity = auditFilters.value.severity
    Object.assign(params, resolveActorQueryParams(auditFilters.value.actor))
    if (searchQuery.value.trim()) params.q = searchQuery.value.trim()
    if (auditFilters.value.dateFrom) params.date_from = auditFilters.value.dateFrom
    if (auditFilters.value.dateTo) params.date_to = auditFilters.value.dateTo
    return params
  }

  function severityMeta(value) {
    const map = getSeverityMetaMap()
    return map[value] || map.info
  }

  function hasDetails(event) {
    return Boolean(event?.id)
  }

  function ipLocationTooltip(item) {
    const ip = (item?.ip_address || '').trim()
    if (!ip) return ''
    const location = (item?.ip_location || '').trim()
    return location || tGlobal('admin.audit.locationUnknown')
  }

  function hasIpLocationTooltip(item) {
    return Boolean((item?.ip_address || '').trim())
  }

  const getItemKey = (item) => item.id

  async function loadCatalog() {
    try {
      const result = await apiClient.get(
        auditEndpoints.audit.catalog,
        resolveScopeParams(),
        true,
      )
      const data = result?.data || {}
      modules.value = data.modules || []
      actionsCatalog.value = data.actions || []
      severities.value = data.severities || []
    } catch (error) {
      logError('Аудит: не удалось загрузить каталог', error)
    }
  }

  async function loadActors() {
    try {
      const result = await apiClient.get(
        auditEndpoints.audit.actors,
        resolveScopeParams(),
        true,
      )
      actors.value = result?.data?.actors || []
    } catch (error) {
      logError('Аудит: не удалось загрузить инициаторов', error)
    }
  }

  const {
    selected: selectedEvent, showDetailsModal, open: openDetails, close: closeDetails,
  } = useLogDetails({
    getItemKey,
    request: id => apiClient.get(`${auditEndpoints.audit.events}${id}/`, {}, true),
    loadError: 'admin.audit.detailsLoadError',
  })

  async function exportCsv() {
    try {
      const result = await apiClient.downloadFile(
        auditEndpoints.audit.export,
        buildListParams(),
        'GET',
        true,
      )
      if (!result?.success || !(result.data instanceof Blob)) {
        toast.error(tGlobal('admin.audit.exportError'))
        return
      }
      downloadBlob(result.data, 'audit_log.csv')
    } catch (error) {
      logError('Аудит: ошибка экспорта', error)
      toast.error(tGlobal('admin.audit.exportError'))
    }
  }

  async function initialize() {
    // Таблица + лёгкий каталог параллельно. Инициаторы (до 500) — после первого
    // экрана, кроме случая когда фильтр actor уже в URL и нужен для подписи.
    const needsActorsUpfront = Boolean(listState.value.actor)
    if (needsActorsUpfront) {
      await Promise.all([loadCatalog(), initializeList(), loadActors()])
    } else {
      await Promise.all([loadCatalog(), initializeList()])
      loadActors()
    }
    isReady.value = true
  }

  return {
    isLoading,
    isRefreshing,
    isReady,
    events,
    totalEvents,
    rowsPerPage,
    searchQuery,
    currentPage,
    auditFilters,
    auditFilterFields,
    auditFiltersTooltip,
    selectedEvent,
    showDetailsModal,
    severityMeta,
    hasDetails,
    ipLocationTooltip,
    hasIpLocationTooltip,
    getItemKey,
    loadCatalog,
    loadActors,
    loadEvents,
    initialize,
    openDetails,
    refreshEvents,
    handleSearchQuery,
    handlePageChange,
    closeDetails,
    exportCsv,
  }
}
