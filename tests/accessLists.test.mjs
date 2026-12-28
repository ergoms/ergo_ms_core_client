import assert from 'node:assert/strict'
import test from 'node:test'
import {
  buildPolicyPayloads, createPolicyBatch, defaultUserRoleId, parsePolicyPriority,
} from '../src/core/cms/adp/admin/js/policyDraft.js'
import { updatePresenceRows } from '../src/core/cms/adp/admin/js/userPresenceRows.js'
import { runRouteGuard } from '../src/js/runRouteGuard.js'
import { clampSidebarActivityDays } from '../src/core/notifications/js/sidebarActivity.js'

const draft = {
  resources: [
    { policy_type: 'url', path: '/profile', is_pattern: false },
    { policy_type: 'api', path: '/api/profile/**', is_pattern: true },
  ],
  action: 'deny',
  priority: -1,
  targetType: 'role',
  targetId: 7,
  suggest: resource => resource.policy_type.toUpperCase(),
}

test('создание и изменение политики сохраняют тип, режим, приоритет и только одну цель', () => {
  const [url, api] = buildPolicyPayloads(draft)
  assert.deepEqual(url, {
    name: 'URL', policy_type: 'url', resource_path: '/profile', is_pattern: false,
    action: 'deny', priority: -1, role: 7, role_group: null,
  })
  assert.equal(api.name, 'API')
  const [edit] = buildPolicyPayloads({
    ...draft, name: '  Пример ', resources: [draft.resources[1]], targetType: 'role_group', action: 'allow',
  })
  assert.deepEqual(edit, {
    ...api, name: 'Пример', action: 'allow', role: null, role_group: 7,
  })
})

test('частичная ошибка пакета сохраняет индексы и исходные имена всех неудачных запросов', async () => {
  const resources = [...draft.resources, { path: '/reports', policy_type: 'url' }]
  const payloads = buildPolicyPayloads({ ...draft, resources, name: ' Отчёты ' })
  const error = new Error('test')
  const result = await createPolicyBatch(payloads, payload => {
    if (payload.policy_type === 'url') throw error
  })
  assert.deepEqual(result, { failed: [0, 2], created: 1, error })
  const retry = result.failed.map(index => payloads[index])
  assert.deepEqual(retry.map(item => item.name), ['Отчёты — /profile', 'Отчёты — /reports'])
  const saved = await createPolicyBatch(retry, async () => {})
  assert.equal(saved.created, 2)
  assert.deepEqual(saved.failed, [])
})

test('роль по умолчанию определяется по типу, приоритет допускает отрицательные целые', () => {
  assert.equal(defaultUserRoleId([]), null)
  assert.equal(defaultUserRoleId([{ id: 8, name: 'Пользователь' }]), 8)
  assert.equal(defaultUserRoleId([
    { id: 2, name: 'Пользователь' },
    { id: 3, is_system: true, role_type: 'user' },
  ]), 3)
  for (const n of [-2147483648, -5, 0, 2147483647]) assert.equal(parsePolicyPriority(String(n)), n)
  for (const n of [null, '', 'abc', 1.5, 2147483648, -2147483649]) assert.equal(parsePolicyPriority(n), null)
})

const users = [
  { public_id: 'a', is_online: true, last_seen: 'before' },
  { public_id: 'b', is_online: false, last_seen: null },
]

test('статус меняет только затронутую строку, включая false и null', () => {
  const entries = { a: { isOnline: false, lastSeen: null } }
  const { items, removed, reload } = updatePresenceRows(users, entries, {}, '')
  assert.deepEqual(items[0], { public_id: 'a', is_online: false, last_seen: null })
  assert.equal(users[0].is_online, true)
  assert.equal(items[1], users[1])
  assert.equal(removed, 0)
  assert.equal(reload, false)
})

for (const filter of ['online', 'offline']) {
  test(`Фильтр ${filter} обновляет выдачу при переходе, повторный снимок не вызывает цикл`, () => {
    const online = filter === 'online'
    const row = users.find(user => user.is_online === online)
    const entries = { [row.public_id]: { isOnline: !online } }
    const change = updatePresenceRows([row], entries, {}, filter)
    assert.deepEqual(change, { items: [], removed: 1, reload: true })
    const outside = { c: { isOnline: online, lastSeen: 'now' } }
    assert.equal(updatePresenceRows([row], outside, {}, filter).reload, true)
    assert.equal(updatePresenceRows([row], outside, { c: { isOnline: online } }, filter).reload, false)
  })
}

test('маршрутизатор обрабатывает next и результат функции с приоритетом отмены', async () => {
  const redirect = { name: 'Home' }
  const run = guard => runRouteGuard(guard, { name: 'A' }, { name: 'B' })
  assert.equal(await run((to, from, next) => next()), null)
  assert.equal(await run(() => true), null)
  assert.equal(await run(async (to, from, next) => next(redirect)), redirect)
  assert.equal(await run(() => '/home'), '/home')
  assert.equal(await run((to, from, next) => { next(false); return redirect }), false)
  assert.equal(await run((to, from, next) => { next(redirect); return false }), false)
})

test('настройки и список уведомлений ограничивают окно активности одной неделей', () => {
  assert.deepEqual([0, '2.7', 7, 8, undefined].map(clampSidebarActivityDays), [1, 3, 7, 7, 3])
})
