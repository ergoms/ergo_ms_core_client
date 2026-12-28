import assert from 'node:assert/strict'
import test from 'node:test'
import { createLucideLoader, lucideSize } from '../src/js/lucideShared.js'

test('Одинаковые иконки загружаются один раз, анимация не меняет обычную иконку', async () => {
  const files = []
  const create = kind => createLucideLoader(name => ({
    file: name,
    loadModule: async () => {
      files.push(name)
      return { default: { kind } }
    },
  }))
  const regular = create('regular')
  const motion = create('motion')
  await Promise.all([
    regular.preload(['lucide:user-round', 'UserRoundIcon', null]),
    regular.load('user_round'),
    motion.load('UserRound'),
  ])
  assert.deepEqual(files, ['UserRound', 'UserRound'])
  assert.equal(regular.get('UserRound').kind, 'regular')
  assert.equal(motion.get('user-round').kind, 'motion')
  regular.clear()
  assert.equal(regular.get('UserRound'), null)
  assert.equal(motion.get('UserRound').kind, 'motion')
})

test('Запоздалая загрузка не восстанавливает очищенный кэш', async () => {
  const request = Promise.withResolvers()
  const loader = createLucideLoader(() => ({ file: 'bell', loadModule: () => request.promise }))
  const pending = loader.load('Bell')
  loader.clear()
  request.resolve({ default: {} })
  await pending
  assert.deepEqual(loader.snapshot(), {})
})

test('Размеры Lucide поддерживают классы, произвольные пиксели и единицы CSS', () => {
  assert.deepEqual(lucideSize('15.7'), { pixels: 16, style: undefined })
  assert.deepEqual(lucideSize(80).style, { width: '80px', height: '80px' })
  assert.deepEqual(lucideSize('1.5em').style, { width: '1.5em', height: '1.5em' })
})
