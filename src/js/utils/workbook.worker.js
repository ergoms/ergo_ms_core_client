import ExcelJS from 'exceljs/dist/exceljs.bare.min.js'
import { visibleSheets } from './sheetPreview.js'

async function processWorkbook({ task, name, columns, example, freezeHeader, buffer }) {
  const workbook = new ExcelJS.Workbook()
  if (task === 'template') {
    const sheet = workbook.addWorksheet(name)
    sheet.columns = columns
    sheet.getRow(1).font = { bold: true }
    if (freezeHeader) sheet.views = [{ state: 'frozen', ySplit: 1 }]
    sheet.addRow(example)
    return workbook.xlsx.writeBuffer()
  }

  await workbook.xlsx.load(buffer)
  if (task === 'preview') return visibleSheets(workbook)
  const rows = []
  workbook.worksheets[0]?.eachRow({ includeEmpty: false }, (row, number) => {
    rows[number - 1] = row.values.slice(1)
  })
  return rows
}

self.onmessage = async ({ data }) => {
  try {
    self.postMessage({ result: await processWorkbook(data) })
  } catch (error) {
    self.postMessage({ error: error.message || String(error) })
  }
}
