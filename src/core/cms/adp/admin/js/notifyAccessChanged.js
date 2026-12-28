import { invalidatePermissionsSnapshot } from '@/core/cms/adp/js/accessControl.js'
import { clearMenuCache } from '@/core/cms/js/menuService.js'

export function notifyAccessChanged() {
  invalidatePermissionsSnapshot()
  clearMenuCache()
  window.dispatchEvent(new CustomEvent('menu-updated'))
}
