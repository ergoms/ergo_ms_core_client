import { runWorkbookTask } from './workbook.js'

export { SHEET_MAX_ROWS, SHEET_MAX_COLS } from './sheetPreview.js'

/** Буквенное имя столбца Excel: 1 → A, 27 → AA. */
export function columnName(index) {
  let name = ''
  let rest = index
  while (rest > 0) {
    const mod = (rest - 1) % 26
    name = String.fromCharCode(65 + mod) + name
    rest = Math.floor((rest - 1) / 26)
  }
  return name
}

/**
 * @param {ArrayBuffer} buffer
 * @returns {Promise<Array<{ name: string, columns: number, widths: number[], rows: Array, truncated: boolean }>>}
 */
export async function readWorkbookSheets(buffer) {
  return runWorkbookTask('preview', { buffer })
}
