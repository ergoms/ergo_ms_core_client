import { computed, onMounted, ref } from 'vue'
import { useListSearch } from '@/composables/useListSearch.js'
import { useServerPage } from '@/composables/useServerSearchList.js'
import { checkAccessToAdminPanel } from '@/core/cms/adp/admin/js/adminAccessApi.js'
import { accessDeniedState } from '@/js/accessDeniedState'
import { handleApiError, useToast } from '@/js/utils/toast.js'
import { confirmAction } from '@/js/utils/confirm.js'
import { extractApiError } from '@/js/utils/apiErrorMessage.js'
import { tGlobal } from '@/i18n/index.js'

export function useAdminStatusList({ status, fetchItems, itemsKey, onSummary, onGranted, loadError }) {
  const toast = useToast()
  const hasAdminAccess = ref(false)
  const isCheckingAccess = ref(true)
  const rowsPerPage = 12
  const list = useListSearch({ status })
  const { state, patchState, watchState } = list
  const statusFilter = computed({
    get: () => state.value.status,
    set: value => patchState({ status: value }, { immediate: true }),
  })

  const { rows, total, isLoading, load } = useServerPage({
    state, patchState, pageSize: rowsPerPage,
    fetchPage: (query, size) => fetchItems({
      page: query.page,
      page_size: size,
      q: query.q.trim() || undefined,
      status: query.status === 'all' ? undefined : query.status,
    }),
    mapMeta: data => {
      const items = data[itemsKey] ?? []
      const total = data.total ?? items.length
      onSummary(data, total)
      return { items, total, page: data.page, page_size: data.page_size }
    },
    onError: error => handleApiError(error, tGlobal(loadError)),
  })

  const pendingId = ref(null)

  async function runItemAction(item, { confirm, request, success, failure, refresh = true }) {
    if (pendingId.value != null) return
    pendingId.value = item.id
    try {
      if (confirm && !(await confirmAction(confirm))) return
      await request(item.id)
      toast.success(success)
      if (refresh) await load()
    } catch (error) {
      logError(failure, error)
      toast.error(extractApiError(error, failure))
    } finally {
      pendingId.value = null
    }
  }

  onMounted(async () => {
    try {
      const access = await checkAccessToAdminPanel()
      hasAdminAccess.value = Boolean(access.access_to_panel)
      if (!hasAdminAccess.value) {
        toast.error(tGlobal('admin.users.noAdminAccess'))
        accessDeniedState.message = tGlobal('admin.access.adminRequired')
      }
    } catch (error) {
      logError('Ошибка проверки прав доступа:', error)
      toast.error(tGlobal('admin.users.accessCheckError'))
      accessDeniedState.message = tGlobal('admin.users.accessCheckFailed')
    }
    if (!hasAdminAccess.value) {
      accessDeniedState.title = tGlobal('admin.access.deniedTitle')
      accessDeniedState.active = true
      return
    }
    isCheckingAccess.value = false
    onGranted?.()
    await load()
  })

  watchState(() => {
    if (hasAdminAccess.value) load()
  })

  return {
    ...list, pendingId, runItemAction, hasAdminAccess, isCheckingAccess, rows, totalItems: total, rowsPerPage, isLoading, load, statusFilter,
  }
}
