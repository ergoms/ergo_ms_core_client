import assert from 'node:assert/strict'
import test from 'node:test'
import { columnName, readWorkbookSheets } from '../src/js/utils/documentViewerXlsx.js'
import { visibleSheets } from '../src/js/utils/sheetPreview.js'

test('предпросмотр оставляет видимые листы, текст формул и объединённые ячейки', () => {
  const values = [{ result: 'итог' }, null, { richText: [{ text: '1' }, { text: '2' }] }]
  const sheet = {
    name: 'Лист', rowCount: 1, columnCount: 3, model: { merges: ['A1:B1'] },
    getColumn: () => ({ width: 20 }),
    getRow: () => ({ getCell: column => ({ value: values[column - 1] }) }),
  }
  const result = visibleSheets({ worksheets: [{ state: 'hidden' }, sheet, { state: 'veryHidden' }] })
  assert.equal(result.length, 1)
  assert.deepEqual(result[0].rows[0].cells.map(cell => [cell.text, cell.colspan]), [['итог', 2], ['12', 1]])
  assert.equal(columnName(27), 'AA')
})

test('воркер завершается после ответа и после ошибки чтения', async () => {
  const original = globalThis.Worker
  let stopped = 0
  globalThis.Worker = class {
    postMessage({ task, buffer }) {
      assert.equal(task, 'preview')
      this.onmessage({ data: buffer.byteLength ? { result: [] } : { error: 'invalid' } })
    }
    terminate() { stopped++ }
  }
  try {
    assert.deepEqual(await readWorkbookSheets(new ArrayBuffer(8)), [])
    await assert.rejects(readWorkbookSheets(new ArrayBuffer(0)), /invalid/)
    assert.equal(stopped, 2)
  } finally {
    if (original === undefined) delete globalThis.Worker
    else globalThis.Worker = original
  }
})
