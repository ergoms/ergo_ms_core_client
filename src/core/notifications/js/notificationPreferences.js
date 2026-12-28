export const AUTO_ARCHIVE_DAYS = [7, 14, 30, 60, 90]
export const AUTO_ARCHIVE_DEFAULT = 14

export function clampAutoArchiveDays(value) {
  const days = Number(value)
  if (!Number.isFinite(days)) return AUTO_ARCHIVE_DEFAULT
  return AUTO_ARCHIVE_DAYS.reduce((best, preset) =>
    Math.abs(preset - days) < Math.abs(best - days) ? preset : best,
  )
}

export function notificationChannels(t) {
  return [
    { key: 'email', label: t('settings.notifications.channelEmail'), hint: t('settings.notifications.channelEmailHint') },
    { key: 'in_app', label: t('settings.notifications.channelInApp'), hint: t('settings.notifications.channelInAppHint') },
  ]
}

export function channelEditable(state, globalEnabled) {
  return Boolean(state?.available && !state.locked && globalEnabled !== false)
}
