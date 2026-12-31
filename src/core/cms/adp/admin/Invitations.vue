<script setup>
import { useAppI18n } from '@/i18n/useAppI18n.js'
import { ref, computed, defineAsyncComponent } from 'vue'
import AdminStatusList from './AdminStatusList.vue'
import { useAdminStatusList } from '@/core/cms/adp/admin/js/useAdminStatusList.js'
import { useBreakpoint } from '@/composables/useBreakpoint.js'
import IconActionButton from '@/components/IconActionButton.vue'
import { useToast } from '@/js/utils/toast.js'
import { MailPlus, Copy, Mail, Ban, FileSpreadsheet, Trash2, Eraser, } from '@lucide/vue'
import { runWithConfirm } from '@/js/utils/confirm.js'
import { formatDateTime } from '@/js/utils/timeUtils.js'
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

const { isSmUp, isMdUp } = useBreakpoint()
const actionSize = computed(() => isSmUp.value ? 'sm' : 'lg')
const toolbarSize = computed(() => isMdUp.value ? 'md' : 'lg')
const totalAll = ref(0)
const inactiveCount = ref(0)
const pendingCount = ref(0)
const registrationMode = ref('open')
const list = useAdminStatusList({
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

const { isLoading, load: loadInvitations, currentPage, goToPage, runItemAction, pendingId } = list

const statuses = computed(() => [
  { id: 'all', name: t('admin.invitations.allStatuses') },
  { id: 'pending', name: t('admin.invitations.statusPending'), label: t('admin.invitations.pending') },
  { id: 'used', name: t('admin.invitations.statusUsed'), label: t('admin.invitations.statusUsedSingular') },
  { id: 'expired', name: t('admin.invitations.statusExpired'), label: t('admin.invitations.expired') },
  { id: 'revoked', name: t('admin.invitations.statusRevoked'), label: t('admin.invitations.statusRevokedSingular') },
])

const registrationModeLabel = computed(() => ({
  open: t('admin.invitations.regOpen'),
  invitation: t('admin.invitations.regInviteOnly'),
  closed: t('admin.invitations.regClosed'),
})[registrationMode.value] || registrationMode.value)

const summary = computed(() => [
  { label: t('admin.invitations.regMode'), value: registrationModeLabel.value },
  { label: t('admin.invitations.totalLabel'), value: totalAll.value },
  { label: t('admin.invitations.pendingLabel'), value: pendingCount.value },
  ...(inactiveCount.value ? [{ label: t('admin.invitations.inactiveLabel'), value: inactiveCount.value }] : []),
])

const columns = computed(() => [
  { key: 'email', label: t('admin.invitations.email') },
  { key: 'status', label: t('admin.invitations.colStatus'), headerClass: 'text-center', cellClass: 'text-center' },
  { key: 'invited_by_name', label: t('admin.invitations.colInvitedBy'), hideBelow: 'md' },
  { key: 'created_at', label: t('admin.invitations.colCreated'), headerClass: 'text-center', cellClass: 'text-center', hideBelow: 'lg' },
  { key: 'expires_at', label: t('admin.invitations.colExpires'), headerClass: 'text-center', cellClass: 'text-center', hideBelow: 'md' },
  { key: 'actions', label: t('admin.invitations.colActions'), headerClass: 'text-end', cellClass: 'text-end' },
])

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
    toast.warning(t('admin.invitations.createdNoEmail'))
  } else if (sendEmail) {
    toast.success(t('admin.invitations.createdAndSent'))
  }
  loadInvitations()
}

const handleBulkCompleted = () => {
  toast.success(t('admin.invitations.listUpdated'))
  loadInvitations()
}

const copyEmail = async (email) => {
  const normalizedEmail = email?.trim()
  if (!normalizedEmail) {
    return
  }

  try {
    await copyTextToClipboard(normalizedEmail)
    toast.success(t('admin.invitations.emailCopied'))
  } catch {
    toast.error(t('admin.invitations.emailCopyFailed'))
  }
}

function handleResend(item) {
  return runItemAction(item, {
    request: resendInvitation,
    success: t('admin.invitations.emailSent'),
    failure: t('admin.invitations.emailSendFailed'),
    refresh: false,
  })
}

function handleRevoke(item) {
  return runItemAction(item, {
    confirm: {
      title: t('admin.invitations.revokeTitle'),
      message: t('admin.invitations.revokeMessage', { email: item.email }),
      confirmText: t('admin.invitations.revokeConfirm'),
      cancelText: t('admin.invitations.cancel'),
      variant: 'danger',
    },
    request: revokeInvitation,
    success: t('admin.invitations.revokedToast'),
    failure: t('admin.invitations.revokeFailed'),
  })
}

const openClearConfirm = async (scope) => {
  const options = {
    title: t('admin.invitations.clearTitle'),
    confirmText: scope === 'all' ? t('admin.invitations.clearAllConfirm') : t('admin.invitations.clearInactiveConfirm'),
    variant: 'danger',
    message: scope === 'all'
      ? t('admin.invitations.clearAllMessage', { count: totalAll.value })
      : t('admin.invitations.clearInactiveMessage', { count: inactiveCount.value }),
  }

  await runWithConfirm(options, async () => {
    const result = await clearInvitations(scope)
    if (result.deleted > 0) {
      toast.success(t('admin.invitations.deletedCount', { count: result.deleted }))
    } else {
      toast.info(result.message || t('admin.invitations.nothingToDelete'))
    }
    if (currentPage.value === 1) await loadInvitations()
    else goToPage(1)
  })
}
</script>

<template>
  <AdminStatusList
    :list="list"
    id-prefix="invitations"
    :title="t('admin.invitations.management')"
    :subtitle="t('admin.invitations.subtitle')"
    :summary="summary"
    :statuses="statuses"
    :columns="columns"
    :search-placeholder="t('admin.invitations.searchPlaceholder')"
    :status-tooltip="t('admin.invitations.statusTooltip')"
    :empty-text="t('admin.invitations.none')"
    :not-found-text="t('admin.invitations.notFound')"
  >
    <template #actions>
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
    </template>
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
    <template #cell-invited_by_name="{ item }">
      {{ item.invited_by_name || '—' }}
    </template>
    <template #cell-expires_at="{ item }">
      {{ formatDateTimeValue(item.expires_at) }}
    </template>

    <template #cell-actions="{ item }">
      <div class="d-flex justify-content-end gap-1">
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
            :disabled="pendingId != null"
            :size="actionSize"
            :text="t('admin.invitations.sendEmailTitle')"
            :aria-label="[t('admin.invitations.sendEmail'), item.email].join(' ')"
            @click="handleResend(item)"
          />
          <IconActionButton
            :icon="Ban"
            :disabled="pendingId != null"
            variant="danger"
            :size="actionSize"
            :text="t('admin.invitations.revokeTitle')"
            :aria-label="[t('admin.invitations.revoke'), item.email].join(' ')"
            @click="handleRevoke(item)"
          />
        </template>
      </div>
    </template>
    <template #dialogs>
      <InvitationCreateModal v-if="showCreateModal" :visible="showCreateModal" @close="showCreateModal = false" @created="handleInvitationCreated"/>
      <InvitationBulkModal v-if="showBulkModal" :visible="showBulkModal" @close="showBulkModal = false" @completed="handleBulkCompleted"/>
    </template>
  </AdminStatusList>
</template>

<style scoped lang="scss">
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
</style>
