import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import test from 'node:test'
import { setImmediate } from 'node:timers/promises'

const workspace = new URL('../../../virtual_env/npm/package.json', import.meta.url)
const stub = 'data:text/javascript,' + encodeURIComponent(
  'export const notificationsApi = {}, sidebar = []; export function setSidebarActivityDays(days) { sidebar.push(days) }',
)
const hooks = registerHooks({
  resolve(specifier, context, resolve) {
    if (specifier === 'vue') return resolve(specifier, { ...context, parentURL: workspace.href })
    if (context.parentURL?.endsWith('/useNotificationSettings.js')
      && ['./notifications-api.js', './useNotificationsInbox.js'].includes(specifier)) {
      return resolve(stub, context)
    }
    return resolve(specifier, context)
  },
})
const { effectScope } = await import('vue')
const { notificationsApi, sidebar } = await import(stub)
const { useNotificationSettings } = await import('../src/core/notifications/js/useNotificationSettings.js')
hooks.deregister()

async function settingsFixture(t) {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const scope = effectScope()
  t.after(() => scope.stop())
  const calls = []
  const errors = []
  const channels = {
    in_app: { available: true, enabled: true, locked: true },
    email: { available: true, enabled: true },
  }
  sidebar.length = 0
  notificationsApi.getPreferences = async () => ({ data: {
    sidebar_activity_days: 3,
    sections: [{ module: 'test', categories: [{ events: [{ event_key: 'created', channels }] }] }],
  } })
  notificationsApi.patchPreferences = payload => {
    const request = Promise.withResolvers()
    calls.push({ payload, ...request })
    return request.promise
  }
  const settings = scope.run(() => useNotificationSettings(() => errors.push('save')))
  await settings.load()
  const toggle = channel => settings.toggleEvent({
    sourceModule: 'test', eventKey: 'created', channel, enabled: false,
  })
  return { ...settings, channels, scope, calls, errors, toggle, tick: () => t.mock.timers.tick(410) }
}

test('Сохранение настроек идёт по очереди, запоздалый ответ не затирает новый ввод', async t => {
  const view = await settingsFixture(t)
  view.sidebarActivityDays.value = 6
  view.tick()
  view.sidebarActivityDays.value = 7
  view.tick()
  assert.equal(view.calls.length, 1)
  view.calls[0].resolve({ data: { sidebar_activity_days: 5 } })
  await setImmediate()
  assert.equal(view.sidebarActivityDays.value, 7)
  assert.deepEqual(view.calls[1].payload, { sidebar_activity_days: 7 })
  view.calls[1].reject(new Error('offline'))
  await setImmediate()
  assert.equal(view.sidebarActivityDays.value, 5)
  assert.deepEqual(sidebar, [3, 5])
  assert.equal(view.saving.value, false)
})

test('После двух отказов восстанавливаются подтверждённые значения, в том числе по каналам', async t => {
  const view = await settingsFixture(t)
  view.toggle('email')
  view.autoArchiveDays.value = 29
  view.tick()
  assert.deepEqual(view.calls[0].payload, {
    auto_archive_days: 30,
    items: [{ source_module: 'test', event_key: 'created', channel: 'email', enabled: false }],
  })
  view.autoArchiveDays.value = 60
  view.calls[0].reject(new Error('offline'))
  await setImmediate()
  assert.equal(view.channels.email.enabled, true)
  assert.equal(view.autoArchiveDays.value, 60)
  view.tick()
  view.calls[1].reject(new Error('offline'))
  await setImmediate()
  assert.equal(view.autoArchiveDays.value, 14)
  assert.equal(view.errors.length, 2)
})

test('Обязательные, недоступные и глобально отключённые каналы не попадают в запрос', async t => {
  const view = await settingsFixture(t)
  view.toggle('in_app')
  view.channels.email.available = false
  view.toggle('email')
  view.tick()
  assert.equal(view.calls.length, 0)
  view.channels.email.available = true
  view.toggleGlobal('email', false)
  view.toggle('email')
  view.scope.stop()
  assert.equal(view.calls.length, 1)
  assert.deepEqual(view.calls[0].payload, { global: { email: false } })
  view.calls[0].resolve({ data: {} })
  await setImmediate()
  assert.equal(view.channels.email.enabled, true)
})
