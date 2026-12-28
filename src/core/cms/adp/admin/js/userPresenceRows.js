// Список постраничный. Вставлять людей с других страниц без проверки фильтров на сервере нельзя.
export function updatePresenceRows(rows, entries, previous, filter) {
  const filtered = filter === 'online' || filter === 'offline'
  const online = filter === 'online'
  const visible = new Set()
  const items = []
  for (const row of rows) {
    const id = row.public_id
    const status = id && entries[id]
    if (id) visible.add(id)
    const updated = status && (status.isOnline !== row.is_online || status.lastSeen !== row.last_seen)
      ? { ...row, is_online: status.isOnline, last_seen: status.lastSeen }
      : row
    if (!filtered || updated.is_online === online) items.push(updated)
  }

  // Повторный снимок или обновление lastSeen сами по себе не требуют нового запроса.
  const removed = rows.length - items.length
  const reload = filtered && (removed > 0 || Object.keys(entries).some(id =>
    !visible.has(id) && entries[id].isOnline === online && previous[id]?.isOnline !== online,
  ))
  return { items, removed, reload }
}
