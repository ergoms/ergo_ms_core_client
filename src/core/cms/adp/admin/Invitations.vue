<script setup>
import { useAppI18n } from '@/i18n/useAppI18n.js'
import { ref, computed, defineAsyncComponent } from 'vue'
import { useAdminStatusList } from '@/core/cms/adp/admin/js/useAdminStatusList.js'
import { useBreakpoint } from '@/composables/useBreakpoint.js'
import IconActionButton from '@/components/IconActionButton.vue'
import { useToast } from '@/js/utils/toast.js'
import { MailPlus, Copy, Mail, Ban, FileSpreadsheet, Trash2, Eraser, } from '@lucide/vue'
import DataTable from '@/components/DataTable.vue'
import SpinnerLoading from '@/components/SpinnerLoading.vue'
import LoadingContentArea from '@/components/LoadingContentArea.vue'
import SelectBox from '@/components/SelectBox.vue'
import Breadcrumbs from '@/components/Breadcrumbs.vue'
import SearchInput from '@/components/SearchInput.vue'
import HoverTooltip from '@/components/HoverTooltip.vue'
import { runWithConfirm, confirmAction } from '@/js/utils/confirm.js'
import { formatDateTime } from '@/js/utils/timeUtils.js'
import { tGlobal } from '@/i18n/index.js'
import { fetchInvitations, revokeInvitation, resendInvitation, clearInvitations, } from '@/core/cms/adp/admin/js/invitationService'
import { copyTextToClipboard } from '@/js/utils/clipboard.js'
import { copyInviteLink } from '@/core/cms/adp/admin/js/copyInviteLink.js'

const { t } = useAppI18n()

const InvitationCreateModal = defineAsyncComponent(() =>
  import('@/core/cms/adp/admin/InvitationsComponents/InvitationCreateModal.vue'),
)
const InvitationBulkModal = defineAsyncComponent(() =>
  import('@/core/cms/adp/admin/InvitationsComponents/InvitationBulkModal.vue'),
)

const toast = useToast()

const breadcrumbItems = computed(() => [
  { label: tGlobal('admin.users.breadcrumb'), to: { name: 'UsersPanel' } },
  { label: t('admin.invitations.management') },
])

const { isSmUp, isMdUp } = useBreakpoint()
const actionSize = computed(() => isSmUp.value ? 'sm' : 'lg')
const toolbarSize = computed(() => isMdUp.value ? 'md' : 'lg')
const totalAll = ref(0)
const inactiveCount = ref(0)
const pendingCount = ref(0)
const registrationMode = ref('open')
const {
  hasAdminAccess, isCheckingAccess, rows, totalItems, rowsPerPage, isLoading, load: loadInvitations,
  searchQuery, currentPage, statusFilter, handleSearchQuery, goToPage,
} = useAdminStatusList({
  status: { default: 'all', enum: ['all', 'pending', 'used', 'expired', 'revoked'] },
  fetchItems: fetchInvitations,
  itemsKey: 'invitations',
  loadError: 'admin.invitations.loadError',
  onGranted: () => { void import('@/core/cms/adp/admin/InvitationsComponents/InvitationCreateModal.vue') },
  onSummary(data, total) {
    totalAll.value = data.total_all ?? total
    inactiveCount.value = data.inactive_count ?? 0
    pendingCount.value = data.pending_count ?? 0
    registrationMode.value = data.registration_mode || 'open'
  },
})

const showCreateModal = ref(false)
const showBulkModal = ref(false)

const STATUS_OPTIONS = [
  { id: 'all', name: tGlobal('admin.invitations.allStatuses') },
  { id: 'pending', name: tGlobal('admin.invitations.statusPending') },
  { id: 'used', name: tGlobal('admin.invitations.statusUsed') },
  { id: 'expired', name: tGlobal('admin.invitations.statusExpired') },
  { id: 'revoked', name: tGlobal('admin.invitations.statusRevoked') },
]

const REGISTRATION_MODE_LABELS = {
  open: tGlobal('admin.invitations.regOpen'),
  invitation: tGlobal('admin.invitations.regInviteOnly'),
  closed: tGlobal('admin.invitations.regClosed'),
}

const registrationModeLabel = computed(
  () => REGISTRATION_MODE_LABELS[registrationMode.value] || registrationMode.value,
)

const tableEmptyText = computed(() => {
  if (searchQuery.value.trim() || statusFilter.value !== 'all') {
    return tGlobal('admin.invitations.notFound')
  }
  return tGlobal('admin.invitations.none')
})

const statusLabels = {
  pending: tGlobal('admin.invitations.pending'),
  used: tGlobal('admin.invitations.statusUsedSingular'),
  expired: tGlobal('admin.invitations.expired'),
  revoked: tGlobal('admin.invitations.statusRevokedSingular'),
}

const statusClass = {
  pending: 'invitations-status--pending',
  used: 'invitations-status--used',
  expired: 'invitations-status--expired',
  revoked: 'invitations-status--revoked',
}

const columns = [
  { key: 'email', label: tGlobal('admin.invitations.email') },
  { key: 'status', label: tGlobal('admin.invitations.colStatus'), headerClass: 'text-center', cellClass: 'text-center' },
  { key: 'invited_by_name', label: tGlobal('admin.invitations.colInvitedBy'), hideBelow: 'md' },
  { key: 'created_at', label: tGlobal('admin.invitations.colCreated'), headerClass: 'text-center', cellClass: 'text-center', hideBelow: 'lg' },
  { key: 'expires_at', label: tGlobal('admin.invitations.colExpires'), headerClass: 'text-center', cellClass: 'text-center', hideBelow: 'md' },
  { key: 'actions', label: tGlobal('admin.invitations.colActions'), headerClass: 'text-end', cellClass: 'text-end' },
]

const getItemKey = (item) => item.id

const formatDateTimeValue = (value) => {
  if (!value) return '—'
  return formatDateTime(value)
}

const openCreateModal = () => {
  showCreateModal.value = true
}

const openBulkModal = () => {
  showBulkModal.value = true
}

const handleInvitationCreated = ({ sendEmail, emailWarning }) => {
  if (emailWarning) {
    toast.warning(tGlobal('admin.invitations.createdNoEmail'))
  } else if (sendEmail) {
    toast.success(tGlobal('admin.invitations.createdAndSent'))
  }
  loadInvitations()
}

const handleBulkCompleted = () => {
  toast.success(tGlobal('admin.invitations.listUpdated'))
  loadInvitations()
}

const copyEmail = async (email) => {
  const normalizedEmail = email?.trim()
  if (!normalizedEmail) {
    return
  }

  try {
    await copyTextToClipboard(normalizedEmail)
    toast.success(tGlobal('admin.invitations.emailCopied'))
  } catch {
    toast.error(tGlobal('admin.invitations.emailCopyFailed'))
  }
}

const handleResend = async (item) => {
  try {
    await resendInvitation(item.id)
    toast.success(tGlobal('admin.invitations.emailSent'))
  } catch (error) {
    toast.error(error.response?.data?.error || tGlobal('admin.invitations.emailSendFailed'))
  }
}

const handleRevoke = async (item) => {
  const confirmed = await confirmAction({
    title: tGlobal('admin.invitations.revokeTitle'),
    message: tGlobal('admin.invitations.revokeMessage', { email: item.email }),
    confirmText: tGlobal('admin.invitations.revokeConfirm'),
    cancelText: tGlobal('admin.invitations.cancel'),
    variant: 'danger',
  })
  if (!confirmed) {
    return
  }

  try {
    await revokeInvitation(item.id)
    toast.success(tGlobal('admin.invitations.revokedToast'))
    await loadInvitations()
  } catch (error) {
    toast.error(error.response?.data?.error || tGlobal('admin.invitations.revokeFailed'))
  }
}

const openClearConfirm = async (scope) => {
  const options = {
    title: tGlobal('admin.invitations.clearTitle'),
    confirmText: scope === 'all' ? tGlobal('admin.invitations.clearAllConfirm') : tGlobal('admin.invitations.clearInactiveConfirm'),
    variant: 'danger',
    message: scope === 'all'
      ? tGlobal('admin.invitations.clearAllMessage', { count: totalAll.value })
      : tGlobal('admin.invitations.clearInactiveMessage', { count: inactiveCount.value }),
  }

  await runWithConfirm(options, async () => {
    const result = await clearInvitations(scope)
    if (result.deleted > 0) {
      toast.success(tGlobal('admin.invitations.deletedCount', { count: result.deleted }))
    } else {
      toast.info(result.message || tGlobal('admin.invitations.nothingToDelete'))
    }
    if (currentPage.value === 1) await loadInvitations()
    else goToPage(1)
  })
}
</script>

<template>
  <div v-if="isCheckingAccess" class="d-flex justify-content-center align-items-center loading-container">
    <SpinnerLoading color="primary" />
  </div>

  <div v-else-if="hasAdminAccess" class="admin-page">
    <div class="page-header">
      <h1 class="page-title">{{ t('admin.invitations.management') }}</h1>
      <p class="page-subtitle">
        {{ t('admin.invitations.subtitle') }}
      </p>
    </div>

    <div class="invitations-shell">
      <Breadcrumbs :items="breadcrumbItems" class="invitations-breadcrumbs" />

      <div class="content-card">
      <div class="invitations-stats">
        <span class="invitations-stat">
          {{ t('admin.invitations.regMode') }} <strong>{{ registrationModeLabel }}</strong>
        </span>
        <span class="invitations-stat">
          {{ t('admin.invitations.totalLabel') }} <strong>{{ totalAll }}</strong>
        </span>
        <span class="invitations-stat">
          {{ t('admin.invitations.pendingLabel') }} <strong>{{ pendingCount }}</strong>
        </span>
        <span v-if="inactiveCount > 0" class="invitations-stat">
          {{ t('admin.invitations.inactiveLabel') }} <strong>{{ inactiveCount }}</strong>
        </span>
      </div>

      <div class="table-header invitations-toolbar">
        <div class="filters-wrapper">
          <SearchInput id="invitations-search" :model-value="searchQuery" layout="fixed" :placeholder="t('admin.invitations.searchPlaceholder')" :show-icon="true" background="primary" focus-border="primary" @update:model-value="handleSearchQuery"/>
          <div class="status-filter">
            <HoverTooltip :text="t('admin.invitations.statusTooltip')">
              <SelectBox id="invitations-status" v-model="statusFilter" :options="STATUS_OPTIONS" value-key="id" label-key="name" :include-all-option="false" :aria-label="t('admin.invitations.statusTooltip')"/>
            </HoverTooltip>
          </div>
        </div>

        <div class="actions-wrapper">
          <IconActionButton
            :icon="MailPlus"
            :size="toolbarSize"
            :text="t('admin.invitations.oneInvitation')"
            :disabled="isLoading"
            @click="openCreateModal"
          />
          <IconActionButton
            :icon="FileSpreadsheet"
            :size="toolbarSize"
            :text="t('admin.invitations.importExcel')"
            :disabled="isLoading"
            @click="openBulkModal"
          />
          <IconActionButton
            :icon="Eraser"
            :size="toolbarSize"
            :text="t('admin.invitations.clearInactive')"
            :disabled="isLoading || inactiveCount === 0"
            @click="openClearConfirm('inactive')"
          />
          <IconActionButton
            :icon="Trash2"
            :size="toolbarSize"
            variant="danger"
            :text="t('admin.invitations.clearAll')"
            :disabled="isLoading || totalAll === 0"
            @click="openClearConfirm('all')"
          />
        </div>
      </div>

      <LoadingContentArea :loading="isLoading">
        <DataTable :items="rows" :columns="columns" :items-per-page="rowsPerPage" :current-page="currentPage" :total-items="totalItems" :empty-text="tableEmptyText" :get-item-key="getItemKey" :enable-pagination="true" @update:current-page="goToPage">
        <template #cell-email="{ item }">
          <div class="invitations-email-cell">
            <div class="d-flex align-items-center gap-2">
              <span class="invitations-email-text">{{ item.email }}</span>
              <IconActionButton
                :icon="Copy"
                :size="actionSize"
                :text="t('admin.invitations.copyEmail')"
                @click="copyEmail(item.email)"
              />
            </div>
            <small v-if="item.note" class="invitations-email-note">{{ item.note }}</small>
          </div>
        </template>

        <template #cell-status="{ item }">
          <span class="invitations-status" :class="statusClass[item.status] || 'invitations-status--expired'">
            {{ statusLabels[item.status] || item.status }}
          </span>
        </template>

        <template #cell-invited_by_name="{ item }">
          {{ item.invited_by_name || '—' }}
        </template>

        <template #cell-created_at="{ item }">
          {{ formatDateTimeValue(item.created_at) }}
        </template>

        <template #cell-expires_at="{ item }">
          {{ formatDateTimeValue(item.expires_at) }}
        </template>

        <template #cell-actions="{ item }">
          <div class="actions-cell">
            <IconActionButton
              :icon="Copy"
              :size="actionSize"
              :disabled="item.status === 'revoked'"
              :text="item.status === 'revoked' ? t('admin.invitations.linkRevokedTitle') : t('admin.invitations.copyLinkTitle')"
              :aria-label="[t('admin.invitations.copyLink'), item.email].join(' ')"
              @click="copyInviteLink(item)"
            />
            <template v-if="item.status === 'pending'">
              <IconActionButton
                :icon="Mail"
                :size="actionSize"
                :text="t('admin.invitations.sendEmailTitle')"
                :aria-label="[t('admin.invitations.sendEmail'), item.email].join(' ')"
                @click="handleResend(item)"
              />
              <IconActionButton
                :icon="Ban"
                variant="danger"
                :size="actionSize"
                :text="t('admin.invitations.revokeTitle')"
                :aria-label="[t('admin.invitations.revoke'), item.email].join(' ')"
                @click="handleRevoke(item)"
              />
            </template>
          </div>
        </template>
        </DataTable>
      </LoadingContentArea>

      <InvitationCreateModal v-if="showCreateModal" :visible="showCreateModal" @close="showCreateModal = false" @created="handleInvitationCreated"/>
      <InvitationBulkModal v-if="showBulkModal" :visible="showBulkModal" @close="showBulkModal = false" @completed="handleBulkCompleted"/>
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss">
@import './admin-page.scss';

.loading-container {
  min-height: min(400px, 50dvh);
}

.invitations-shell {
  display: flex;
  flex-direction: column;
  gap: 0.375rem;
}

:deep(.invitations-breadcrumbs) {
  margin-bottom: 0;
}

.invitations-stats {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem 0.75rem;
}

.invitations-stat {
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
  padding: 0.25rem 0.625rem;
  border: 1px solid var(--color-border);
  border-radius: 999px;
  font-size: 0.8125rem;
  color: var(--color-secondary-text);
  background: var(--color-secondary-background);

  strong {
    color: var(--color-primary-text);
    font-weight: 600;
  }
}

.filters-wrapper {
  display: flex;
  align-items: flex-end;
  flex-wrap: wrap;
  gap: 0.75rem;
  flex: 1 1 auto;
  min-width: 0;
}

.invitations-toolbar {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: end;
  gap: 0.75rem;

  .filters-wrapper {
    display: grid;
    grid-template-columns: minmax(180px, 1fr) 220px;
    gap: 0.75rem;
    min-width: 0;
  }

  .status-filter {
    width: 220px;
  }

  .actions-wrapper {
    flex-shrink: 0;

    :deep(.hover-tooltip) {
      flex: 0 0 auto;
    }
  }

  @media (width < $ui-bp-md) {
    grid-template-columns: 1fr;

    .filters-wrapper {
      grid-template-columns: 1fr;
    }

    .status-filter {
      width: 100%;
      max-width: none;
    }

    .actions-wrapper {
      width: 100%;
      justify-content: flex-start;
    }
  }
}

.status-filter {
  width: 220px;
  max-width: 220px;
  box-sizing: border-box;

  @media (width < $ui-bp-md) {
    width: 100%;
    max-width: none;
  }

  :deep(.hover-tooltip) {
    display: contents;
  }

  :deep(.select-box),
  :deep(.dropdown) {
    width: 100%;
    max-width: 100%;
    box-sizing: border-box;
  }

  :deep(.select-trigger) {
    display: flex;
    width: 100%;
    max-width: 100%;
    min-height: 38px;
    box-sizing: border-box;
  }
}

.invitations-email-cell {
  min-width: 0;
}

.invitations-email-text {
  user-select: text;
  cursor: text;
  word-break: break-all;
  color: var(--color-primary-text);
}

.invitations-email-note {
  display: block;
  margin-top: 0.125rem;
  color: var(--color-secondary-text);
}

.invitations-status {
  display: inline-flex;
  align-items: center;
  padding: 0.2rem 0.55rem;
  border-radius: 999px;
  font-size: 0.75rem;
  font-weight: 600;
  line-height: 1.2;

  &--pending {
    background: color-mix(in srgb, var(--color-accent, #0d6efd) 14%, transparent);
    color: var(--color-accent, #0d6efd);
  }

  &--used {
    background: color-mix(in srgb, var(--bs-success, #198754) 14%, transparent);
    color: var(--bs-success, #198754);
  }

  &--expired {
    background: var(--color-secondary-background);
    color: var(--color-secondary-text);
  }

  &--revoked {
    background: color-mix(in srgb, var(--bs-danger, #dc3545) 12%, transparent);
    color: var(--bs-danger, #dc3545);
  }
}
</style>
