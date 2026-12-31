import { tGlobal } from '@/i18n/index.js'
import { systemDayStamp, systemParts } from '@/js/utils/timeUtils.js'

const DAY_MS = 86400000

function notificationDay(item) {
  const created = new Date(item?.created_at || NaN)
  return Number.isNaN(created.getTime()) ? NaN : systemDayStamp(created)
}

export function sidebarDateStyle(item) {
  return notificationDay(item) >= systemDayStamp(new Date()) - DAY_MS ? 'time' : 'weekday'
}

export function groupNotificationsByDate(items) {
  if (!Array.isArray(items) || items.length === 0) return []

  const now = new Date()
  const today = systemDayStamp(now)
  const weekStart = today - systemParts(now).weekdayMon0 * DAY_MS
  const groups = {
    today: { key: 'today', label: tGlobal('settings.inbox.today'), dateStyle: 'time', items: [] },
    yesterday: { key: 'yesterday', label: tGlobal('settings.inbox.yesterday'), dateStyle: 'time', items: [] },
    week: { key: 'week', label: tGlobal('settings.inbox.thisWeek'), dateStyle: 'weekday', items: [] },
    earlier: { key: 'earlier', label: tGlobal('settings.inbox.earlier'), dateStyle: 'full', items: [] },
  }

  for (const item of items) {
    const day = notificationDay(item)
    if (day >= today) groups.today.items.push(item)
    else if (day >= today - DAY_MS) groups.yesterday.items.push(item)
    else if (day >= weekStart) groups.week.items.push(item)
    else groups.earlier.items.push(item)
  }

  return Object.values(groups).filter(group => group.items.length)
}
