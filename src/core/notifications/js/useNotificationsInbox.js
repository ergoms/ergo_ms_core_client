import { ref, computed } from 'vue'
import { useToast } from '@/js/utils/toast.js'
import { logError } from '@/js/utils/logError.js'
import tokenService from '@/core/cms/js/tokenService'
import { connectNotificationsTransport } from '@/js/realtime/notificationsTransport.js'
import { isHttpPollingMode, isSseMode } from '@/js/realtime/config.js'
import { resetSyncNotificationCursor, setSyncLastNotificationId } from '@/js/realtime/syncPollingHub.js'
import { isRealtimeEnvelope } from '@/js/realtime/envelope.js'
import { tGlobal } from '@/i18n/index.js'
import { browserNotificationSettings, showSystemNotification } from './browserNotificationPrefs.js'
import { playNotificationSound } from './notificationSound.js'
import { clampSidebarActivityDays, SIDEBAR_ACTIVITY_DAYS_DEFAULT } from './sidebarActivity.js'
import { notificationsApi } from './notifications-api.js'
import { InboxList, matchesHistory, matchesSidebar } from './inboxList.js'

const history = new InboxList(10)
const sidebar = new InboxList(20)
const unreadCount = ref(0)
const hasUnread = computed(() => unreadCount.value > 0)
const sourceModules = ref([])
const sidebarActivityDays = ref(SIDEBAR_ACTIVITY_DAYS_DEFAULT)
const defaultFilters = { is_read: null, source_module: '', q: '', archived: false }
const filters = ref({ ...defaultFilters })
const listArchived = computed(() => filters.value.archived)

let connection = null
let session = new AbortController()
let pendingCount = null
let initialized = false
let activityDaysLoaded = false

const inboxListeners = new Set()

export function onInboxNotification(handler) {
  if (typeof handler !== 'function') return () => {}
  inboxListeners.add(handler)
  return () => inboxListeners.delete(handler)
}

function emitInboxNotification(notification) {
  if (!notification) return
  for (const handler of inboxListeners) {
    try {
      handler(notification)
    } catch {
      /* слушатель страницы не должен ломать inbox */
    }
  }
}

export function setSidebarActivityDays(days, { reload = false } = {}) {
  sidebarActivityDays.value = clampSidebarActivityDays(days)
  activityDaysLoaded = true
  if (reload) {
    return loadSidebar({ force: true })
  }
  return Promise.resolve()
}

function findNotification(id) {
  return history.find(id) || sidebar.find(id)
}

function removeFromLists(id) {
  history.remove(id)
  sidebar.remove(id)
}

function syncNotification(notification, { insertHistory = false, insertSidebar = false } = {}) {
  if (!notification?.id) return
  history.sync(notification, {
    visible: matchesHistory(notification, filters.value),
    insert: insertHistory,
  })
  sidebar.sync(notification, {
    visible: matchesSidebar(notification, sidebarActivityDays.value),
    insert: insertSidebar,
  })
}

function syncPollingCursorFromItems() {
  if (!isHttpPollingMode() && !isSseMode()) return
  let maxId = 0
  for (const list of [history, sidebar]) {
    for (const item of list.items.value) maxId = Math.max(maxId, item?.id ?? 0)
  }
  if (maxId > 0) setSyncLastNotificationId(maxId)
}

function openSocket() {
  if (!tokenService.getAccess() || connection) return
  const { signal } = session
  connection = connectNotificationsTransport({
    onAuthenticated: syncPollingCursorFromItems,
    onMessage: (event, data) => {
      if (!signal.aborted) handleSocketMessage(event, data)
    },
    onPollMeta: ({ unreadCount: count }) => {
      if (!signal.aborted) setUnreadCount(count)
    },
    onClose: (_event, intentional) => {
      if (!signal.aborted && intentional) connection = null
    },
  })
}

function setUnreadCount(count) {
  if (!Number.isFinite(count)) return
  pendingCount = null
  unreadCount.value = Math.max(0, count)
}

function refreshUnreadCount() {
  // При одновременном открытии истории и колокольчика нужен один запрос.
  // Ответ на действие пользователя имеет приоритет над начатым до него запросом.
  if (pendingCount) return pendingCount
  const request = notificationsApi.unreadCount()
    .then(response => {
      if (pendingCount === request) setUnreadCount(Number(response?.data?.count) || 0)
    })
    .catch(() => {
      if (pendingCount === request) pendingCount = null
    })
  pendingCount = request
  return request
}

async function loadPage(page = 1, patch = {}) {
  history.page = Math.max(1, Number(page) || 1)
  const current = filters.value
  filters.value = {
    is_read: Object.hasOwn(patch, 'is_read') ? patch.is_read : current.is_read,
    source_module: patch.source_module ?? current.source_module,
    q: Object.hasOwn(patch, 'q') ? String(patch.q || '').trim() : current.q,
    archived: Object.hasOwn(patch, 'archived') ? Boolean(patch.archived) : current.archived,
  }
  const { is_read, source_module, q, archived } = filters.value
  const params = {}
  if (is_read === false) params.is_read = 'false'
  if (source_module) params.source_module = source_module
  if (q) params.q = q
  if (archived) params.archived = '1'

  const pageRequest = history.load(
    params,
    () => notificationsApi.sourceModules().catch(() => null),
    modules => {
      if (Array.isArray(modules?.data?.results)) sourceModules.value = modules.data.results
      syncPollingCursorFromItems()
    },
  )
  const [pageNumber] = await Promise.all([pageRequest, refreshUnreadCount()])
  return pageNumber
}

async function loadSidebar({ force = false } = {}) {
  if (sidebar.loading.value && !force) return
  await sidebar.load(
    { inbox: 'sidebar' },
    () => activityDaysLoaded ? null : notificationsApi.getPreferences().catch(() => null),
    preferences => {
      if (!activityDaysLoaded && preferences) {
        setSidebarActivityDays(preferences.data?.sidebar_activity_days ?? SIDEBAR_ACTIVITY_DAYS_DEFAULT)
      }
      syncPollingCursorFromItems()
    },
  )
}

async function runMutation(request, onSuccess, errorLabel) {
  const { signal } = session
  try {
    const response = await request()
    if (signal.aborted) return { success: false }
    const data = response?.data ?? response
    if (!(data?.success ?? response?.success)) return data ?? { success: false }
    setUnreadCount(data.unread_count)
    onSuccess(data)
    return { ...data, success: true }
  } catch (error) {
    if (errorLabel) logError(errorLabel, error)
    return { success: false }
  }
}

export function executeNotificationAction(id, actionId) {
  return runMutation(
    () => notificationsApi.executeAction(id, actionId),
    ({ envelope }) => {
      if (isRealtimeEnvelope(envelope)) syncNotification(envelope.payload)
    },
    'executeAction:',
  )
}

function applyReadState(matches) {
  const readAt = new Date().toISOString()
  for (const list of [history, sidebar]) {
    for (const row of list.items.value) {
      if (row.is_read || !matches(row)) continue
      row.is_read = true
      row.read_at = readAt
    }
  }
  if (filters.value.is_read === false) history.removeRead()
}

async function markRead(id) {
  const target = findNotification(id)
  if (!target || target.is_read) return false
  const result = await runMutation(() => notificationsApi.markRead(id), data => {
    if (typeof data.unread_count !== 'number' && !target.is_read) {
      setUnreadCount(unreadCount.value - 1)
    }
    applyReadState(row => row.id === id)
  })
  return Boolean(result.success)
}

async function markAllRead({ source_module: source } = {}) {
  const payload = source ? { source_module: source } : {}
  const result = await runMutation(() => notificationsApi.markAllRead(payload), data => {
    applyReadState(row => !row.archived_at && (!source || row.source_module === source))
    const query = filters.value
    if (!query.archived && query.is_read === false && (!source || query.source_module === source)) {
      history.total.value = 0
    }
    if (typeof data.unread_count !== 'number' && !source) setUnreadCount(0)
  })
  return Boolean(result.success)
}

async function changeVisibility(id, action) {
  const result = await runMutation(
    () => notificationsApi[action](id),
    ({ notification }) => {
      if (notification) {
        const restoring = action === 'unarchive'
        syncNotification(notification, { insertHistory: restoring, insertSidebar: restoring })
      } else if (action === 'hideFromSidebar') {
        sidebar.remove(id)
      } else {
        const movingToArchive = action === 'archive'
        if (movingToArchive !== listArchived.value) removeFromLists(id)
      }
    },
    action + ' notification:',
  )
  return Boolean(result.success)
}

const archive = id => changeVisibility(id, 'archive')
const unarchive = id => changeVisibility(id, 'unarchive')
const hideFromSidebar = id => changeVisibility(id, 'hideFromSidebar')

const TOAST_METHOD_BY_LEVEL = {
  info: 'info',
  success: 'success',
  warning: 'warning',
  error: 'error',
}

function alertIncoming(notification) {
  playNotificationSound()
  const { enabled, privacy } = browserNotificationSettings()
  if (!enabled) return
  const privateBody = tGlobal('settings.browserNotifications.privateBody')
  if (document.hidden) {
    showSystemNotification({
      title: notification.title, body: notification.body, tag: 'inbox:' + notification.id,
    }, privateBody)
    return
  }
  const method = TOAST_METHOD_BY_LEVEL[notification.level] || 'info'
  useToast()[method](privacy ? privateBody : notification.title, {
    timeout: 6000, id: 'inbox:' + notification.id,
  })
}

function handleSocketMessage(_event, data) {
  if (!isRealtimeEnvelope(data)) {
    return
  }
  if (data.type === 'workspace_signal') {
    emitInboxNotification(data.payload || {})
    return
  }
  if (data.type === 'notification_revoked') {
    const id = data.payload?.id
    if (id != null) {
      const wasUnread = findNotification(id)?.is_read === false
      removeFromLists(id)
      if (wasUnread && unreadCount.value > 0) {
        setUnreadCount(unreadCount.value - 1)
      }
    }
    return
  }
  if (data.type === 'notification_new' || data.type === 'notification_updated') {
    applyIncomingNotification(data.payload, data.type === 'notification_new')
  }
}

function applyIncomingNotification(notification, isNew) {
  if (!notification?.id) {
    return
  }
  if (notification.deleted_at) {
    removeFromLists(notification.id)
    return
  }
  const previous = findNotification(notification.id)
  const incoming = isNew && !previous && !notification.archived_at
  if (previous && !previous.is_read && notification.is_read) {
    setUnreadCount(unreadCount.value - 1)
  }
  syncNotification(notification, {
    insertHistory: isNew || Boolean(notification.archived_at),
    insertSidebar: true,
  })
  if (incoming) {
    emitInboxNotification(notification)
    if (!notification.is_read) {
      setUnreadCount(unreadCount.value + 1)
      try {
        alertIncoming(notification)
      } catch {
        // Отказ браузера не должен прерывать обработку события.
      }
    }
  }
  connection?.setLastNotificationId?.(notification.id)
}

async function ensureInitialized(options = {}) {
  if (initialized || !tokenService.getAccess()) return
  const { signal } = session
  initialized = true
  if (options.skipLoad) await refreshUnreadCount()
  else await loadPage(1)
  if (!signal.aborted) openSocket()
}

export function resetNotificationsInbox() {
  session.abort()
  session = new AbortController()
  connection?.close()
  connection = null
  resetSyncNotificationCursor()
  history.reset()
  sidebar.reset()
  setUnreadCount(0)
  sourceModules.value = []
  filters.value = { ...defaultFilters }
  sidebarActivityDays.value = SIDEBAR_ACTIVITY_DAYS_DEFAULT
  activityDaysLoaded = false
  initialized = false
}

export function useNotificationsInbox() {
  return {
    get sessionSignal() { return session.signal },
    items: history.items,
    sidebarItems: sidebar.items,
    unreadCount,
    loading: history.loading,
    sidebarLoading: sidebar.loading,
    listTotal: history.total,
    sourceModules,
    listArchived,
    sidebarActivityDays,
    hasUnread,
    listPageSize: history.pageSize,
    ensureInitialized,
    loadPage,
    loadSidebar,
    setSidebarActivityDays,
    markRead,
    markAllRead,
    archive,
    unarchive,
    hideFromSidebar,
  }
}
