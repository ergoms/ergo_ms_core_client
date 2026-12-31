import { ref } from 'vue'
import { useAppI18n } from '@/i18n/useAppI18n.js'
import { clientEnv } from '@/js/clientEnv.js'
import { showUndoableSuccess, useToast } from '@/js/utils/toast.js'

const ARCHIVE_UNDO_GROUP = 'notifications.inbox.archive'

async function applyToIds(ids, action, signal) {
  const succeeded = []
  const failed = []
  for (const id of ids) {
    if (signal.aborted) break
    if (await action(id)) succeeded.push(id)
    else failed.push(id)
  }
  return { succeeded, failed }
}

export function useNotificationActions(inbox) {
  const { markRead, archive, unarchive } = inbox
  const { t } = useAppI18n()
  const toast = useToast()
  const busyGroup = ref(null)
  const actions = {
    read: { run: markRead, label: 'settings.inbox.read' },
    archive: { run: archive, label: 'settings.inbox.archived' },
    unarchive: { run: unarchive, label: 'settings.inbox.unarchived' },
  }

  function showArchiveUndo(message, ids, grouped) {
    const kind = grouped ? 'notifications.archived.group' : 'notifications.archived'
    const signal = inbox.sessionSignal
    let pending = ids
    showUndoableSuccess(message, {
      group: ARCHIVE_UNDO_GROUP,
      kind,
      stackMax: clientEnv.toastUndoStackMax,
      undoAudit: {
        kind,
        label: t('settings.inbox.undoArchiveKind'),
        entityType: 'notification',
        sourceModule: 'core.notifications',
      },
      onUndo: async () => {
        const { failed } = await applyToIds(pending, unarchive, signal)
        signal.throwIfAborted()
        pending = failed
        if (!failed.length) return
        toast.error(t('settings.inbox.undoArchiveFailed'))
        throw new Error('notifications.unarchive_undo_failed')
      },
    })
  }

  async function runAction(action, ids, groupKey = null) {
    if (groupKey && busyGroup.value) return
    const signal = inbox.sessionSignal
    const { run, label } = actions[action]
    if (groupKey) busyGroup.value = { key: groupKey, action }
    try {
      const { succeeded } = await applyToIds(ids, run, signal)
      if (signal.aborted) return
      if (!succeeded.length) {
        toast.error(t('settings.inbox.actionFailed'))
        return
      }
      const message = groupKey ? `${t(label)}: ${succeeded.length}` : t(label)
      if (action === 'archive') showArchiveUndo(message, succeeded, Boolean(groupKey))
      else if (groupKey) toast.success(message)
    } finally {
      if (groupKey) busyGroup.value = null
    }
  }

  function runGroupAction(group, action) {
    // Во время запросов строки могут исчезнуть из отфильтрованного списка.
    const ids = group.items.filter(item => action !== 'read' || !item.is_read).map(item => item.id)
    if (ids.length) return runAction(action, ids, group.key)
  }

  return {
    busyGroup,
    runGroupAction,
    archiveItem: id => runAction('archive', [id]),
    unarchiveItem: id => runAction('unarchive', [id]),
  }
}
