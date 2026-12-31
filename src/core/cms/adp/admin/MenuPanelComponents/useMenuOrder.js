import { computed, onMounted, onBeforeUnmount, reactive, ref } from 'vue'
import { onBeforeRouteLeave } from 'vue-router'
import { confirmAction } from '@/js/utils/confirm.js'
import { tGlobal } from '@/i18n/index.js'
import { reorderMenuItems, updateMenuSeparator, notifyMenuUpdated } from '@/core/cms/js/menuService.js'
import { orderSignature } from './menuOrder.js'

function usePositions(source, fields) {
  const changes = reactive(new Map())
  const records = computed(() => new Map(source.value.map(row => [row.id, row])))
  const rows = computed(() => source.value.map(row => {
    const next = changes.get(row.id)
    return next ? { ...row, ...next } : row
  }))
  const draft = computed(() => Array.from(changes.values()).filter(entry => {
    const row = records.value.get(entry.id)
    return row && fields.some(key => (entry[key] ?? null) !== (row[key] ?? null))
  }))

  function move(entries) {
    for (const entry of entries) changes.set(entry.id, entry)
  }

  function accept(entries) {
    for (const entry of entries) {
      const row = records.value.get(entry.id)
      if (row) Object.assign(row, entry)
      changes.delete(entry.id)
    }
  }
  return { rows, draft, move, accept, reset: () => changes.clear() }
}

export function useMenuOrder(items, separators, toast) {
  const menu = usePositions(items, ['order'])
  const dividers = usePositions(separators, ['before_order', 'before_catalog_key'])
  const isSaving = ref(false)
  const hasChanges = computed(() => Boolean(menu.draft.value.length || dividers.draft.value.length))

  function reset() {
    menu.reset()
    dividers.reset()
  }

  function reorder(changes) {
    if (isSaving.value) return
    menu.move(changes.items)
    dividers.move(changes.separators)
    // Перетаскивание обратно не должно сохранять простую перенумерацию позиций.
    if (orderSignature(items.value, separators.value) === orderSignature(menu.rows.value, dividers.rows.value)) reset()
  }

  async function save() {
    if (isSaving.value) return false
    if (!hasChanges.value) return true
    isSaving.value = true
    let updated = false
    try {
      if (menu.draft.value.length) {
        const batch = menu.draft.value
        await reorderMenuItems(batch)
        menu.accept(batch)
        updated = true
      }
      for (const entry of dividers.draft.value) {
        const { id, before_order, before_catalog_key } = entry
        await updateMenuSeparator(id, { before_order, before_catalog_key })
        dividers.accept([entry])
        updated = true
      }
      reset()
      toast.success(tGlobal('admin.menu.orderSaved'))
      return true
    } catch (error) {
      logError('Ошибка сохранения порядка меню', error)
      toast.error(tGlobal('admin.menu.orderSaveError') + error.message)
      return false
    } finally {
      if (updated) notifyMenuUpdated()
      isSaving.value = false
    }
  }

  function cancel() {
    reset()
    toast.info(tGlobal('admin.menu.orderCancelled'))
  }

  function beforeUnload(event) {
    if (!hasChanges.value) return
    event.preventDefault()
    event.returnValue = ''
  }

  onMounted(() => window.addEventListener('beforeunload', beforeUnload))
  onBeforeUnmount(() => window.removeEventListener('beforeunload', beforeUnload))
  onBeforeRouteLeave(() => !hasChanges.value || confirmAction({
    title: tGlobal('admin.menu.unsavedLeaveTitle'),
    message: tGlobal('admin.menu.unsavedLeaveMessage'),
    confirmText: tGlobal('admin.menu.leave'),
    variant: 'danger',
  }))

  return { items: menu.rows, separators: dividers.rows, isSaving, hasChanges, reorder, reset, cancel, save }
}
