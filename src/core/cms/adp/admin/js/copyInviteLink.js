import { tGlobal } from '@/i18n/index.js'
import { copyTextToClipboard } from '@/js/utils/clipboard.js'
import { showError, showSuccess, showWarning } from '@/js/utils/toast.js'

export async function copyInviteLink(item, { created = false } = {}) {
  if (item.status === 'revoked') return
  const link = item.invite_url?.trim()
  if (!link && !created) {
    showError(tGlobal('admin.invitations.linkUnavailable'))
    return
  }
  try {
    await copyTextToClipboard(link)
    showSuccess(tGlobal(created ? 'admin.invitations.createdLinkCopied' : 'admin.invitations.linkCopied'))
  } catch {
    if (created) showWarning(tGlobal('admin.invitations.createdCopyFailed'))
    else showError(tGlobal('admin.invitations.linkCopyFailed'))
  }
}
