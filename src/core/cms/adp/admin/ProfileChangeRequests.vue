<script setup>
import { useAppI18n } from '@/i18n/useAppI18n.js'
import { ref, computed } from 'vue'
import AdminStatusList from './AdminStatusList.vue'
import { useAdminStatusList } from '@/core/cms/adp/admin/js/useAdminStatusList.js'
import { useBreakpoint } from '@/composables/useBreakpoint.js'
import IconActionButton from '@/components/IconActionButton.vue'
import { Check, X, AlertCircle } from '@lucide/vue'
import UserAvatar from '@/components/UserAvatar.vue'
import { formatDateTime } from '@/js/utils/timeUtils.js'
import {
  fetchAdminProfileChangeRequests,
  approveProfileChangeRequest,
  rejectProfileChangeRequest,
} from '@/core/cms/adp/admin/js/profileChangeRequestService.js'

const { t } = useAppI18n()

const { isSmUp } = useBreakpoint()
const pendingCount = ref(0)
const profileSelfEditEnabled = ref(true)
const list = useAdminStatusList({
  status: { default: 'pending', enum: ['all', 'pending', 'approved', 'rejected'] },
  fetchItems: fetchAdminProfileChangeRequests,
  itemsKey: 'requests',
  loadError: 'admin.profileChange.loadError',
  onSummary(data) {
    pendingCount.value = data.pending_count ?? 0
    profileSelfEditEnabled.value = data.profile_self_edit_enabled !== false
  },
})

const { totalItems, runItemAction, pendingId } = list

const statuses = computed(() => [
  { id: 'all', name: t('admin.profileChange.allStatuses') },
  { id: 'pending', name: t('admin.profileChange.pending') },
  { id: 'approved', name: t('admin.profileChange.approved') },
  { id: 'rejected', name: t('admin.profileChange.rejected') },
])

const profileEditModeLabel = computed(() => (
  profileSelfEditEnabled.value ? t('admin.profileChange.modeSelf') : t('admin.profileChange.modeRequests')
))

const summary = computed(() => [
  { label: t('admin.profileChange.editMode'), value: profileEditModeLabel.value },
  { label: t('admin.profileChange.totalLabel'), value: totalItems.value },
  { label: t('admin.profileChange.pendingLabel'), value: pendingCount.value },
])

const changeFields = computed(() => [
  {
    before: 'current_email', after: 'email',
    currentLabel: t('admin.profileChange.colCurrentEmail'), newLabel: t('admin.profileChange.colNewEmail'),
    describe: value => 'email «' + value + '»',
  },
  {
    before: 'current_full_name', after: 'requested_full_name', hideBelow: 'md',
    currentLabel: t('admin.profileChange.colCurrentFio'), newLabel: t('admin.profileChange.colNewFio'),
    describe: value => t('admin.profileChange.detailFio', { value }),
  },
  {
    before: 'current_phone', after: 'phone', hideBelow: 'md',
    currentLabel: t('admin.profileChange.colCurrentPhone'), newLabel: t('admin.profileChange.colNewPhone'),
    describe: value => t('admin.profileChange.detailPhone', { value }),
  },
])

const columns = computed(() => [
  { key: 'user', label: t('admin.profileChange.colUser') },
  ...changeFields.value.flatMap(field => [
    { key: field.before, label: field.currentLabel, hideBelow: 'lg' },
    { key: field.after, label: field.newLabel, hideBelow: field.hideBelow },
  ]),
  { key: 'comment', label: t('admin.profileChange.colComment'), hideOnCompact: true },
  { key: 'status', label: t('admin.profileChange.colStatus'), headerClass: 'text-center', cellClass: 'text-center' },
  { key: 'created_at', label: t('admin.profileChange.colCreated'), headerClass: 'text-center', cellClass: 'text-center', hideBelow: 'md' },
  { key: 'actions', label: t('admin.profileChange.colActions'), headerClass: 'text-end', cellClass: 'text-end' },
])

const formatValue = (value) => {
  const normalized = typeof value === 'string' ? value.trim() : value
  return normalized ? normalized : '—'
}

const isChanged = (currentValue, newValue) => {
  const current = typeof currentValue === 'string' ? currentValue.trim() : currentValue
  const next = typeof newValue === 'string' ? newValue.trim() : newValue
  return Boolean(next) && current !== next
}

function handleApprove(item) {
  const details = changeFields.value
    .filter(field => isChanged(item[field.before], item[field.after]))
    .map(field => field.describe(item[field.after]))

  return runItemAction(item, {
    confirm: {
      title: t('admin.profileChange.approve'),
      message: t('admin.profileChange.approveMessageQ', {
        details: details.join(', ') || t('admin.profileChange.changesFallback'),
        username: item.username,
      }),
      confirmText: t('admin.profileChange.approveConfirm'),
      variant: 'primary',
    },
    request: approveProfileChangeRequest,
    success: t('admin.profileChange.approvedToast'),
    failure: t('admin.profileChange.approveError'),
  })
}

function handleReject(item) {
  return runItemAction(item, {
    confirm: {
      title: t('admin.profileChange.reject'),
      message: t('admin.profileChange.rejectMessageQ', { username: item.username }),
      confirmText: t('admin.profileChange.rejectConfirm'),
      variant: 'danger',
    },
    request: rejectProfileChangeRequest,
    success: t('admin.profileChange.rejectedToast'),
    failure: t('admin.profileChange.rejectError'),
  })
}
</script>

<template>
  <AdminStatusList
    :list="list"
    id-prefix="profile-change-requests"
    :title="t('admin.profileChange.title')"
    :subtitle="t('admin.profileChange.subtitleAlt')"
    :breadcrumb="t('admin.profileChange.breadcrumb')"
    :summary="summary"
    :statuses="statuses"
    :columns="columns"
    :search-placeholder="t('admin.profileChange.searchPlaceholder')"
    :status-tooltip="t('admin.profileChange.statusTooltip')"
    :empty-text="t('admin.profileChange.none')"
    :not-found-text="t('admin.profileChange.notFound')"
  >
    <template #notice>
      <div v-if="profileSelfEditEnabled" class="profile-change-alert">
        <AlertCircle :size="18" class="flex-shrink-0" aria-hidden="true" />
        <div>
          <span v-html="t('admin.profileChange.envHint')"></span>
        </div>
      </div>
    </template>
    <template #cell-user="{ item }">
      <div class="d-flex align-items-center gap-3">
        <UserAvatar :user-ref="item.public_id" :title="item.current_full_name || item.username" :size="32"/>
        <div class="d-flex flex-column min-w-0">
          <span class="fw-semibold">{{ item.current_full_name || item.username }}</span>
          <small class="text-muted">{{ item.username }} — {{ item.user_email || '—' }}</small>
        </div>
      </div>
    </template>

    <template v-for="field in changeFields" :key="field.before" #[`cell-${field.before}`]="{ item }">
      {{ formatValue(item[field.before]) }}
    </template>
    <template v-for="field in changeFields" :key="field.after" #[`cell-${field.after}`]="{ item }">
      <span :class="{ 'profile-change-value--changed': isChanged(item[field.before], item[field.after]) }">
        {{ formatValue(item[field.after]) }}
      </span>
    </template>
    <template #cell-comment="{ item }">
      <span v-if="item.comment">{{ item.comment }}</span>
      <span v-else-if="item.admin_comment" class="text-muted">{{ item.admin_comment }}</span>
      <span v-else class="text-muted">—</span>
    </template>
    <template #status-detail="{ item }">
      <small v-if="item.status !== 'pending' && item.reviewed_by_name" class="profile-change-reviewed">
        {{ item.reviewed_by_name }}
        <template v-if="item.reviewed_at"> — {{ formatDateTime(item.reviewed_at) }}</template>
      </small>
    </template>
    <template #cell-actions="{ item }">
      <div v-if="item.status === 'pending'" class="d-flex justify-content-end gap-1">
        <IconActionButton
          :icon="Check"
          :disabled="pendingId != null"
          :size="isSmUp ? 'sm' : 'lg'"
          :text="t('admin.profileChange.approve')"
          :aria-label="[t('admin.profileChange.approve'), item.username].join(' ')"
          @click="handleApprove(item)"
        />
        <IconActionButton
          :icon="X"
          :disabled="pendingId != null"
          :size="isSmUp ? 'sm' : 'lg'"
          :text="t('admin.profileChange.reject')"
          :aria-label="[t('admin.profileChange.reject'), item.username].join(' ')"
          variant="danger"
          @click="handleReject(item)"
        />
      </div>
      <span v-else class="text-muted">—</span>
    </template>
  </AdminStatusList>
</template>

<style scoped lang="scss">
.profile-change-alert {
  display: flex;
  align-items: flex-start;
  gap: 0.625rem;
  padding: 0.75rem 1rem;
  border: 1px solid color-mix(in srgb, var(--bs-warning, #ffc107) 35%, var(--color-border));
  border-radius: 0.5rem;
  font-size: 0.875rem;
  color: var(--color-primary-text);
  background: color-mix(in srgb, var(--bs-warning, #ffc107) 10%, var(--color-primary-background));

  code {
    font-size: 0.8125rem;
  }
}

.profile-change-value--changed {
  font-weight: 600;
  color: var(--color-primary-text);
}

.profile-change-reviewed {
  color: var(--color-secondary-text);
  font-size: 0.75rem;
  line-height: 1.2;
  text-align: center;
}

.min-w-0 {
  min-width: 0;
}
</style>
