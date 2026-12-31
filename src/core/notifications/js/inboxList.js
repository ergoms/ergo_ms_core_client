import { ref } from 'vue'
import { notificationsApi } from './notifications-api.js'
import { clampSidebarActivityDays } from './sidebarActivity.js'

const MS_PER_DAY = 24 * 60 * 60 * 1000
const SIDEBAR_READ_GRACE_MS = 60 * 60 * 1000

export class InboxList {
  items = ref([])
  total = ref(0)
  loading = ref(false)
  page = 1
  #request = 0

  constructor(pageSize) {
    this.pageSize = pageSize
  }

  async load(params, fetchExtra, onLoaded) {
    const request = ++this.#request
    this.loading.value = true
    try {
      const [response, extra] = await Promise.all([
        notificationsApi.list({ ...params, limit: this.pageSize, offset: (this.page - 1) * this.pageSize }),
        fetchExtra(),
      ])
      if (request !== this.#request) return
      const data = response?.data
      const rows = Array.isArray(data) ? data : data?.results
      this.items.value = Array.isArray(rows) ? rows : []
      this.total.value = Number(data?.count ?? this.items.value.length)
      onLoaded(extra)
      return this.page
    } catch {
      if (request !== this.#request) return
      this.items.value = []
      this.total.value = 0
      return this.page
    } finally {
      if (request === this.#request) this.loading.value = false
    }
  }

  reset() {
    this.#request += 1
    this.loading.value = false
    this.page = 1
    this.items.value = []
    this.total.value = 0
  }

  find(id) {
    return this.items.value.find(item => item.id === id)
  }

  remove(id) {
    const index = this.items.value.findIndex(item => item.id === id)
    if (index < 0) return
    this.items.value.splice(index, 1)
    this.total.value = Math.max(0, this.total.value - 1)
  }

  removeRead() {
    const unread = this.items.value.filter(item => !item.is_read)
    const removed = this.items.value.length - unread.length
    if (!removed) return
    this.items.value = unread
    this.total.value = Math.max(0, this.total.value - removed)
  }

  sync(notification, { visible, insert }) {
    if (!visible) {
      this.remove(notification.id)
      return
    }
    const row = this.find(notification.id)
    if (row) {
      Object.assign(row, notification)
    } else if (insert) {
      this.total.value += 1
      if (this.page !== 1) return
      this.items.value.unshift(notification)
      if (this.items.value.length > this.pageSize) this.items.value.pop()
    }
  }
}

export function matchesHistory(notification, filters) {
  if (notification.deleted_at || Boolean(notification.archived_at) !== filters.archived) return false
  if (filters.is_read === false && notification.is_read) return false
  if (filters.source_module && notification.source_module !== filters.source_module) return false
  if (!filters.q) return true
  const query = filters.q.toLowerCase()
  return [notification.title, notification.body, JSON.stringify(notification.meta)]
    .some(field => String(field ?? '').toLowerCase().includes(query))
}

export function matchesSidebar(notification, days) {
  if (notification.sidebar_hidden_at || notification.archived_at || notification.deleted_at) return false
  if (!notification.is_read) return true

  const now = Date.now()
  const readAt = Date.parse(notification.read_at)
  if (now - readAt <= SIDEBAR_READ_GRACE_MS) return true
  return now - Date.parse(notification.created_at) <= clampSidebarActivityDays(days) * MS_PER_DAY
}
