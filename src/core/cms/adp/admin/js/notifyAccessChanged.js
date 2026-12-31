import { invalidatePermissionsSnapshot } from '@/core/cms/adp/js/accessControl.js'
import { notifyMenuUpdated } from '@/core/cms/js/menuService.js'

export function notifyAccessChanged() {
  invalidatePermissionsSnapshot()
  notifyMenuUpdated()
}
