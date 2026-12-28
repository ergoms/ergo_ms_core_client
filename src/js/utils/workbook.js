import { downloadBlob } from './file-helpers.js'

// Одна операция на воркер. После ответа освобождаем модель книги и ресурсы распаковки.
export async function runWorkbookTask(task, payload) {
  const worker = new Worker(new URL('./workbook.worker.js', import.meta.url), { type: 'module' })
  try {
    return await new Promise((resolve, reject) => {
      worker.onmessage = ({ data }) => {
        if (data.error != null) reject(new Error(data.error))
        else resolve(data.result)
      }
      worker.onerror = event => reject(new Error(event.message))
      worker.onmessageerror = () => reject(new Error('DataCloneError'))
      worker.postMessage({ task, ...payload })
    })
  } finally {
    worker.terminate()
  }
}

export async function downloadWorkbookTemplate(filename, options) {
  const buffer = await runWorkbookTask('template', options)
  downloadBlob(new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  }), filename)
}
