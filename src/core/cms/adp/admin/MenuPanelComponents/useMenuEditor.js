import { computed, onMounted, ref } from 'vue'
import { useAppI18n } from '@/i18n/useAppI18n.js'
import { useToast } from '@/js/utils/toast.js'
import { initEndpoints } from '@/js/api/endpoints'
import {
  getMenuItems, createMenuItem, updateMenuItem, deleteMenuItem,
  getMenuSeparators, createMenuSeparator, updateMenuSeparator, deleteMenuSeparator,
  notifyMenuUpdated,
} from '@/core/cms/js/menuService.js'
import { getRoles, getRoleGroups } from '../js/adminAccessApi.js'
import { runRestoreMenuFromMigrations } from './menuRestoreActions.js'
import { menuTree, menuParentOptions } from './menuOrder.js'
import { useMenuOrder } from './useMenuOrder.js'

export function useMenuEditor() {
  const { t } = useAppI18n()
  const toast = useToast()
  const roles = ref([])
  const roleGroups = ref([])
  const isLoading = ref(true)
  const isRestoring = ref(false)
  const pending = ref(false)
  const editor = ref(null)
  const deletion = ref(null)

  const item = {
    rows: ref([]),
    load: () => getMenuItems({ includeInactive: true }),
    create: createMenuItem, update: updateMenuItem, remove: deleteMenuItem,
    created: 'admin.menu.itemCreated', updated: 'admin.menu.itemUpdated',
    loadError: 'admin.menu.loadError', visibilityError: 'admin.menu.visibilityError',
  }
  const separator = {
    rows: ref([]),
    load: getMenuSeparators,
    create: createMenuSeparator, update: updateMenuSeparator, remove: deleteMenuSeparator,
    created: 'admin.menu.separatorCreated', updated: 'admin.menu.separatorUpdated',
    loadError: 'admin.menu.separatorsLoadError', visibilityError: 'admin.menu.separatorVisibilityError',
  }
  const resources = { item, separator }
  const order = useMenuOrder(item.rows, separator.rows, toast)
  const busy = computed(() => isLoading.value || pending.value || isRestoring.value || order.isSaving.value)
  const menuItems = computed(() => menuTree(order.items.value, deletion.value?.itemId))
  const separators = computed(() => order.separators.value.filter(row => !deletion.value?.ids.has(row.id)))
  const parentOptions = computed(() => [
    { id: null, name: t('admin.menu.noParent'), depth: 0 },
    ...menuParentOptions(menuItems.value, editor.value?.record?.id),
  ])

  function report(key, error) {
    logError(t(key), error)
    toast.error(t(key) + error.message)
  }

  async function load(resource) {
    try {
      resource.rows.value = await resource.load()
    } catch (error) {
      report(resource.loadError, error)
    }
  }

  async function reload() {
    isLoading.value = true
    try {
      await Promise.all([load(item), load(separator)])
    } finally {
      isLoading.value = false
    }
  }

  function restore() {
    if (busy.value || deletion.value) return
    return runRestoreMenuFromMigrations({
      isRestoring, toast,
      async reloadMenuPanel() {
        order.reset()
        notifyMenuUpdated()
        await reload()
      },
    })
  }

  function reorder(changes) {
    if (!busy.value && !deletion.value) order.reorder(changes)
  }

  async function open(kind, record = null, parent = null) {
    if (busy.value || deletion.value) return
    if (!record && !(await order.save())) return
    editor.value = { kind, record, parent }
  }

  async function saveRecord(data) {
    if (busy.value || !editor.value) return
    const resource = resources[editor.value.kind]
    pending.value = true
    try {
      if (data.id) {
        const previous = resource.rows.value.find(row => row.id === data.id)
        // Изменение подписи не подтверждает несохранённый порядок.
        const position = resource === item ? 'order' : 'before_order'
        await resource.update(data.id, { ...data, [position]: previous?.[position] ?? data[position] })
      } else {
        await resource.create(data)
      }
      toast.success(t(data.id ? resource.updated : resource.created))
      editor.value = null
      await load(resource)
      notifyMenuUpdated()
    } catch (error) {
      report('admin.menu.saveError', error)
    } finally {
      pending.value = false
    }
  }

  async function setVisibility(kind, id, active) {
    if (busy.value) return
    const resource = resources[kind]
    pending.value = true
    try {
      await resource.update(id, { is_active: active })
      const row = resource.rows.value.find(entry => entry.id === id)
      if (row) row.is_active = active
      notifyMenuUpdated()
    } catch (error) {
      report(resource.visibilityError, error)
    } finally {
      pending.value = false
    }
  }

  function askDelete(kind, row) {
    if (busy.value) return
    if (!deletion.value) deletion.value = { kind, ids: new Set() }
    const queue = deletion.value
    if (kind !== queue.kind || (kind === 'item' && queue.ids.size)) return
    queue.ids.add(row.id)
    if (kind === 'item') queue.itemId = row.id
  }

  const deletePrompt = computed(() => {
    const queue = deletion.value
    if (!queue) return null
    if (queue.kind === 'item') return {
      title: t('admin.menu.deleteItemTitle'), description: t('admin.menu.deleteItemConfirm'),
      success: t('admin.menu.itemDeleted'),
    }
    const count = queue.ids.size
    return count === 1 ? {
      title: t('admin.menu.deleteSeparatorTitle'), description: t('admin.menu.deleteSeparatorConfirm'),
      success: t('admin.menu.separatorDeleted'),
    } : {
      title: t('admin.menu.deleteSeparatorsTitle'), description: t('admin.menu.deleteSeparatorsConfirm', { count }),
      success: t('admin.menu.separatorsDeleted', { count }),
    }
  })

  async function remove() {
    if (busy.value || !deletion.value) return
    const { ids, kind } = deletion.value
    const message = deletePrompt.value.success
    const resource = resources[kind]
    const count = ids.size
    pending.value = true
    try {
      for (const id of ids) {
        await resource.remove(id)
        ids.delete(id)
      }
      deletion.value = null
      toast.success(message)
    } catch (error) {
      report('admin.menu.deleteError', error)
    } finally {
      if (count !== ids.size) {
        await load(resource)
        notifyMenuUpdated()
      }
      pending.value = false
    }
  }

  onMounted(async () => {
    try {
      await initEndpoints()
    } catch (error) {
      isLoading.value = false
      report(item.loadError, error)
      return
    }
    const [roleList, groups] = await Promise.allSettled([getRoles(), getRoleGroups(), reload()])
    if (roleList.status === 'fulfilled') roles.value = roleList.value
    else logError('Ошибка загрузки ролей', roleList.reason)
    if (groups.status === 'fulfilled') roleGroups.value = groups.value
    else logError('Ошибка загрузки групп ролей', groups.reason)
  })

  return {
    menuItems, separators, roles, roleGroups, parentOptions, isLoading, isRestoring, busy, editor, deletion,
    deletePrompt, open, saveRecord, setVisibility, askDelete, remove, restore,
    hasChanges: order.hasChanges, saveOrder: order.save, cancelOrder: order.cancel, reorder,
  }
}
