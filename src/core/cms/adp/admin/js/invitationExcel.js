import { downloadWorkbookTemplate, runWorkbookTask } from '@/js/utils/workbook.js'
import { dsvFormat } from 'd3'
import { tGlobal } from '@/i18n/index.js'

const EMAIL_HEADER = 'Email'
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function normalizeCellValue(value) {
  if (value == null) {
    return ''
  }
  if (typeof value === 'object' && value.text != null) {
    return String(value.text).trim()
  }
  return String(value).trim()
}

function findEmailColumnIndex(headerRow) {
  const normalizedHeaders = headerRow.map((cell) => normalizeCellValue(cell).toLowerCase())
  const emailIndex = normalizedHeaders.findIndex(
    (header) => header === 'email' || header === 'e-mail'
    // Intentional RU Excel header aliases for import compatibility (do not i18n)
    || header === 'почта' || header === 'электронная почта',
  )
  return emailIndex >= 0 ? emailIndex : 0
}

export function isValidEmailFormat(email) {
  return EMAIL_REGEX.test(email)
}

export async function downloadInvitationTemplate() {
  return downloadWorkbookTemplate('shablon_priglashenij.xlsx', {
    name: tGlobal('admin.invitations.sheetName'),
    columns: [{ header: EMAIL_HEADER, key: 'email', width: 40 }],
    example: { email: 'user@example.com' },
  })
}

export async function parseInvitationEmailsFromFile(file) {
  const fileName = file.name.toLowerCase()
  if (fileName.endsWith('.csv')) {
    return parseCsvEmails(file)
  }
  if (fileName.endsWith('.xlsx')) {
    return parseExcelEmails(file)
  }
  throw new Error(tGlobal('admin.invitations.fileTypeError'))
}

async function parseCsvEmails(file) {
  const text = (await file.text()).replace(/^\uFEFF/, '')
  const header = text.trimStart().split(/\r?\n/, 1)[0]
  const delimiter = dsvFormat(';').parseRows(header)[0]?.length > 1 ? ';' : ','
  const rows = dsvFormat(delimiter).parseRows(text)
  return readEmailColumn(rows)
}

function readEmailColumn(rows) {
  const header = rows.findIndex((row) => row?.some((value) => normalizeCellValue(value)))
  if (header < 0) return []
  const column = findEmailColumnIndex(rows[header])
  // Сохраняем позиции пустых строк, чтобы номера в предпросмотре совпадали с файлом.
  return rows.slice(1).map((cells, index) => (
    index < header ? '' : normalizeCellValue(cells[column])
  ))
}

async function parseExcelEmails(file) {
  const rows = await runWorkbookTask('rows', { buffer: await file.arrayBuffer() })
  return readEmailColumn(rows)
}

export function buildEmailPreviewList(rawEmails) {
  const seen = new Set()
  const preview = []

  rawEmails.forEach((rawEmail, index) => {
    const email = rawEmail.trim().toLowerCase()
    if (!email) {
      return
    }

    if (seen.has(email)) {
      preview.push({
        email,
        row: index + 2,
        status: 'duplicate',
        statusLabel: tGlobal('admin.invitations.statusDuplicate'),
        canInvite: false,
      })
      return
    }
    seen.add(email)

    if (!isValidEmailFormat(email)) {
      preview.push({
        email,
        row: index + 2,
        status: 'invalid',
        statusLabel: tGlobal('admin.invitations.statusInvalidEmail'),
        canInvite: false,
      })
      return
    }

    preview.push({
      email,
      row: index + 2,
      status: 'ready',
      statusLabel: tGlobal('admin.invitations.statusReady'),
      canInvite: true,
    })
  })

  return preview
}
