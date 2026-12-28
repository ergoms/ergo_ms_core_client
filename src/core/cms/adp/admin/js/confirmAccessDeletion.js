import { tGlobal } from '@/i18n/index.js'
import { confirmDelete } from '@/js/utils/confirm.js'
import { handleApiError } from '@/js/utils/toast.js'

export async function confirmAccessDeletion(name, remove) {
  const confirmed = await confirmDelete(
    tGlobal('components.confirm.deleteTitle'),
    tGlobal('admin.access.deleteConfirm', { name }),
  )
  if (!confirmed) return false
  try {
    await remove()
    return true
  } catch (error) {
    await handleApiError(error, tGlobal('admin.access.deleteFailed', { name }))
    return false
  }
}
