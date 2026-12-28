// В HTTP-окружении Web Locks недоступны. Короткая транзакция IndexedDB
// атомарно выбирает вкладку. В хранилище нет данных сеанса.
function openLocks() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('ergo-tab-locks', 1)
    request.onupgradeneeded = () => request.result.createObjectStore('leases')
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

function changeLease(db, name, owner, duration) {
  return new Promise((resolve, reject) => {
    const transaction = db.transaction('leases', 'readwrite')
    const leases = transaction.objectStore('leases')
    const read = leases.get(name)
    let granted = false
    read.onsuccess = () => {
      const current = read.result
      const now = Date.now()
      if (!duration) {
        if (current?.owner === owner) leases.delete(name)
      } else if (!current || current.owner === owner || current.until <= now || current.until > now + duration) {
        leases.put({ owner, until: now + duration }, name)
        granted = true
      }
    }
    transaction.oncomplete = () => resolve(granted)
    transaction.onabort = () => reject(transaction.error)
  })
}

export async function withTabLock(name, run, { signal, onLost } = {}) {
  if (typeof navigator !== 'undefined' && navigator.locks?.request) {
    return navigator.locks.request(name, signal ? { signal } : {}, run)
  }
  const duration = onLost ? 90000 : 15000
  let db, owner, heartbeat
  try {
    db = await openLocks()
    owner = crypto.getRandomValues(new Uint32Array(4)).join('-')
    while (!signal?.aborted && !(await changeLease(db, name, owner, duration))) {
      await new Promise(resolve => setTimeout(resolve, onLost ? 2000 : 100))
    }
  } catch {
    // При запрете хранилища остаётся прежняя работа одной вкладки.
    db?.close()
    return signal?.aborted ? undefined : run()
  }
  try {
    if (signal?.aborted) return
    if (onLost) {
      heartbeat = setInterval(async () => {
        const renewed = await changeLease(db, name, owner, duration).catch(() => false)
        if (!renewed) onLost()
      }, duration / 4)
    }
    return await run()
  } finally {
    clearInterval(heartbeat)
    await changeLease(db, name, owner, 0).catch(() => {})
    db.close()
  }
}
