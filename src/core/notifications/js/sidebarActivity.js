const SIDEBAR_ACTIVITY_DAYS_MIN = 1
const SIDEBAR_ACTIVITY_DAYS_MAX = 7
export const SIDEBAR_ACTIVITY_DAYS_DEFAULT = 3

export const SIDEBAR_ACTIVITY_DAYS = Array.from(
  { length: SIDEBAR_ACTIVITY_DAYS_MAX - SIDEBAR_ACTIVITY_DAYS_MIN + 1 },
  (_, index) => SIDEBAR_ACTIVITY_DAYS_MIN + index,
)

export function clampSidebarActivityDays(value) {
  const n = Number(value)
  if (!Number.isFinite(n)) return SIDEBAR_ACTIVITY_DAYS_DEFAULT
  return Math.min(
    SIDEBAR_ACTIVITY_DAYS_MAX,
    Math.max(SIDEBAR_ACTIVITY_DAYS_MIN, Math.round(n)),
  )
}
