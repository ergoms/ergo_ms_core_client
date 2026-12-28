import { downloadWorkbookTemplate } from '@/js/utils/workbook.js'
import { tGlobal } from '@/i18n/index.js'

function getColumns() {
  return [
    { header: tGlobal('admin.importUsers.colLastName'), key: 'last_name', width: 22 },
    { header: tGlobal('admin.importUsers.colFirstName'), key: 'first_name', width: 18 },
    { header: tGlobal('admin.importUsers.colMiddleName'), key: 'middle_name', width: 22 },
    { header: tGlobal('admin.importUsers.colUsername'), key: 'username', width: 20 },
    { header: 'E-mail', key: 'email', width: 32 },
  ]
}

export async function downloadImportUsersTemplate() {
  return downloadWorkbookTemplate('shablon_zagruzki_polzovatelej.xlsx', {
    name: tGlobal('admin.importUsers.sheetName'),
    columns: getColumns(),
    freezeHeader: true,
    example: {
      last_name: 'Ivanov',
      first_name: 'Ivan',
      middle_name: 'Ivanovich',
      username: 'ivanov.ii',
      email: 'ivanov@example.com',
    },
  })
}
