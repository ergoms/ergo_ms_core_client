import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import test from 'node:test'
import { setImmediate } from 'node:timers/promises'

// Вне Vite разрешаем те же импорты из src и рабочего каталога npm.
const workspace = new URL('../../../virtual_env/npm/package.json', import.meta.url)
const hooks = registerHooks({
  resolve(specifier, context, resolve) {
    if (specifier.startsWith('@/')) {
      return resolve(new URL('../src/' + specifier.slice(2), import.meta.url).href, context)
    }
    if (specifier === 'vue' || specifier === 'vue-router') {
      return resolve(specifier, { ...context, parentURL: workspace.href })
    }
    return resolve(specifier, context)
  },
})
const { createApp, effectScope, nextTick } = await import('vue')
const { createMemoryHistory, createRouter } = await import('vue-router')
const { useListSearch } = await import('../src/composables/useListSearch.js')
const { useServerPage } = await import('../src/composables/useServerSearchList.js')
hooks.deregister()

async function listFixture(t, { syncRouteQuery = true, fetchPage, url = '/items' } = {}) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/items', component: {} }],
  })
  await router.replace(url)
  const app = createApp({})
  app.use(router)
  const scope = effectScope()
  t.after(() => scope.stop())
  return app.runWithContext(() => scope.run(() => {
    const list = useListSearch({ status: { default: '' } }, {
      preserveKeys: ['tab'], debounceMs: 20, syncRouteQuery,
    })
    const errors = []
    const page = useServerPage({
      ...list, fetchPage, pageSize: 50, onError: (error) => errors.push(error),
    })
    list.watchState(() => page.load())
    return { ...list, ...page, scope, router, errors }
  }))
}

test('Очистка и закрытие списка отменяют ожидающий ввод и завершают промисы', async (t) => {
  const list = await listFixture(t)
  const first = list.patchState({ q: 'a' })
  const second = list.patchState({ q: 'ab' })
  await list.patchState({ q: '' })
  await Promise.all([first, second])
  const third = list.patchState({ q: 'abc' })
  list.scope.stop()
  await third
  assert.equal(list.router.currentRoute.value.fullPath, '/items')
  assert.deepEqual(list.errors, [])
})

test('Немедленный фильтр сохраняет введённый текст и вкладку', async (t) => {
  const list = await listFixture(t, {
    url: '/items?tab=logs&page=3',
    fetchPage: async () => ({ items: ['new'], total: 1 }),
  })
  const pending = list.patchState({ q: 'new' })
  await list.patchState({ status: 'active' }, { immediate: true })
  await pending
  assert.deepEqual(list.router.currentRoute.value.query, { tab: 'logs', q: 'new', status: 'active' })
  assert.equal(list.currentPage.value, 1)
  assert.deepEqual(list.rows.value, ['new'])
})

test('Уточнение страницы старого запроса не подавляет новый поиск', async (t) => {
  const initial = Promise.withResolvers()
  const list = await listFixture(t, {
    url: '/items?page=9',
    fetchPage: ({ q }) => q ? { results: [q], count: 1, page: 1 } : initial.promise,
  })
  const old = list.load()
  const pending = list.patchState({ q: 'new' })
  initial.resolve({ results: ['old'], count: 51, page: 2 })
  await Promise.all([old, pending])
  await setImmediate()
  assert.equal(list.router.currentRoute.value.fullPath, '/items?q=new')
  assert.deepEqual(list.rows.value, ['new'])
})

test('Поздний ответ и ошибка не меняют данные и индикатор нового запроса', async (t) => {
  const requests = Array.from({ length: 3 }, () => Promise.withResolvers())
  let index = 0
  const list = await listFixture(t, { fetchPage: () => requests[index++].promise })
  const first = list.load()
  const second = list.load()
  const third = list.load()
  requests[1].reject(new Error('stale'))
  await second
  assert.equal(list.isLoading.value, true)
  requests[2].resolve({ items: ['new'], total: 1 })
  await third
  requests[0].resolve({ items: ['old'], total: 10 })
  await first
  assert.deepEqual(list.errors, [])
  assert.deepEqual(list.rows.value, ['new'])
  assert.equal(list.total.value, 1)
  assert.equal(list.isLoading.value, false)
})

for (const syncRouteQuery of [true, false]) {
  for (const empty of [true, false]) {
    const mode = syncRouteQuery ? 'URL' : 'встроенная панель'
    const response = empty ? 'страница пуста' : 'сервер уже вернул последнюю страницу'
    test(mode + ', ' + response, async (t) => {
      const calls = []
      const list = await listFixture(t, {
        syncRouteQuery,
        url: '/items?tab=logs&page=9',
        fetchPage: async ({ page }) => {
          calls.push(page)
          if (empty && page === 9) return { results: [], count: 51, page }
          return { results: [51], count: 51, page: 2 }
        },
      })
      if (!syncRouteQuery) await list.patchState({ page: 9 }, { silent: true })
      await list.load()
      await nextTick()
      await setImmediate()
      assert.deepEqual(list.errors, [])
      assert.deepEqual(calls, empty ? [9, 2] : [9])
      assert.deepEqual(list.rows.value, [51])
      assert.equal(list.currentPage.value, 2)
      assert.equal(list.router.currentRoute.value.query.page, syncRouteQuery ? '2' : '9')
    })
  }
}
