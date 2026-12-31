<script setup>
import { computed, onScopeDispose, ref } from 'vue'
import SettingsCard from '@/components/SettingsCard.vue'
import SettingsCardRow from '@/components/SettingsCardRow.vue'
import SessionList from '@/core/cms/adp/user/account/component/settings-panels/SessionList.vue'
import { useAppI18n } from '@/i18n/useAppI18n.js'
import { validatePasswordValue } from '@/js/passwordPolicy.js'
import { extractApiError } from '@/js/utils/apiErrorMessage.js'
import { confirmAction } from '@/js/utils/confirm.js'
import { useToast } from '@/js/utils/toast.js'
import {
  resetAdminUserPassword,
  setAdminUserStatus,
  fetchAdminUserDevices,
  revokeAdminUserDevice,
  revokeAdminUserSessions,
} from '@/core/cms/adp/admin/js/adminUserService.js'
import AdminUserSection from './AdminUserSection.vue'

const props = defineProps({
  userRef: { type: String, required: true },
  username: { type: String, default: '' },
  passwordResetMode: { type: String, default: 'system' },
  isActive: { type: Boolean, default: true },
  isCurrentUser: { type: Boolean, default: false },
})

const emit = defineEmits(['status-changed'])
const { t } = useAppI18n()
const toast = useToast()
const sessions = ref(null)
const pending = ref(null)
const busy = computed(() => pending.value != null || sessions.value?.busy === true)
const newPassword = ref('')
const passwordError = ref('')
const isManualMode = computed(() => props.passwordResetMode === 'manual')
const userLabel = computed(() => props.username || t('admin.users.ofUser'))
const statusHint = computed(() => {
  if (props.isCurrentUser) return t('admin.users.cannotSuspendSelf')
  return props.isActive ? t('admin.users.suspendHint') : t('admin.users.suspendHintActive')
})

let disposed = false
onScopeDispose(() => { disposed = true })

async function performAction({ name, confirmation, request, onSuccess, errorMessage }) {
  if (busy.value || disposed || !props.userRef) return
  const userRef = props.userRef
  pending.value = name
  try {
    if (confirmation && !(await confirmAction(confirmation))) return
    if (disposed) return
    const result = await request(userRef)
    if (disposed) return
    toast.success(onSuccess(result))
    await sessions.value?.reload()
  } catch (error) {
    if (disposed) return
    logError(errorMessage, error)
    const data = error.response?.data
    if (name === 'password') {
      const fieldError = data?.new_password || data?.confirm_password
      passwordError.value = Array.isArray(fieldError) ? fieldError.join(' ') : fieldError || ''
      if (passwordError.value && !data.error) return
    }
    toast.error(extractApiError(error, errorMessage))
  } finally {
    pending.value = null
  }
}

function requestSystemReset() {
  return performAction({
    name: 'reset',
    confirmation: {
      title: t('admin.users.resetPasswordTitle'),
      message: t('admin.users.resetPasswordMessage', { name: userLabel.value }),
      confirmText: t('admin.users.resetPasswordConfirm'),
      variant: 'danger',
    },
    request: resetAdminUserPassword,
    onSuccess: () => t('admin.users.resetPasswordSuccess'),
    errorMessage: t('admin.users.resetPasswordError'),
  })
}

function handleManualSet() {
  const password = newPassword.value
  passwordError.value = password ? validatePasswordValue(password) : t('admin.users.newPasswordRequired')
  if (passwordError.value) return

  return performAction({
    name: 'password',
    request: userRef => resetAdminUserPassword(userRef, { new_password: password, confirm_password: password }),
    onSuccess: result => {
      newPassword.value = ''
      return result.message || t('admin.users.passwordSetSuccess')
    },
    errorMessage: t('admin.users.passwordSetError'),
  })
}

function toggleAccountStatus() {
  if (props.isCurrentUser) return
  const nextActive = !props.isActive
  return performAction({
    name: 'status',
    confirmation: {
      title: nextActive ? t('admin.users.resumeTitle') : t('admin.users.suspendTitle'),
      message: nextActive
        ? t('admin.users.resumeMessage', { name: userLabel.value })
        : t('admin.users.suspendMessage', { name: userLabel.value }),
      confirmText: nextActive ? t('admin.users.resumeConfirm') : t('admin.users.suspendConfirm'),
      variant: nextActive ? 'primary' : 'warning',
    },
    request: userRef => setAdminUserStatus(userRef, nextActive),
    onSuccess: result => {
      const active = result.is_active !== false
      emit('status-changed', active)
      return active ? t('admin.users.accountResumed') : t('admin.users.accountSuspended')
    },
    errorMessage: t('admin.users.accountStatusError'),
  })
}

function handleRevokeAllSessions() {
  return performAction({
    name: 'sessions',
    confirmation: {
      title: t('admin.users.revokeSessionsTitle'),
      message: props.isCurrentUser
        ? t('admin.users.revokeSessionsOthers', { name: userLabel.value })
        : t('admin.users.revokeSessionsAll', { name: userLabel.value }),
      confirmText: t('admin.users.revokeSessionsConfirm'),
      variant: 'warning',
    },
    request: revokeAdminUserSessions,
    onSuccess: result => result.message || t('admin.users.sessionsRevoked'),
    errorMessage: t('admin.users.sessionsRevokeError'),
  })
}
</script>

<template>
  <AdminUserSection :title="t('admin.users.security')">
    <SettingsCard class="mb-3">
      <SettingsCardRow :label="t('admin.users.accountStatus')" :hint="statusHint" control-size="auto">
        <div class="d-flex align-items-center flex-wrap gap-2">
          <span class="account-status-badge" :class="{ 'account-status-badge--active': isActive }">
            {{ isActive ? t('admin.users.active') : t('admin.users.suspended') }}
          </span>
          <button type="button" class="ui-btn ui-btn--secondary" :disabled="busy || isCurrentUser" @click="toggleAccountStatus">
            {{ pending === 'status' ? t('common.loading') : isActive ? t('admin.users.suspend') : t('admin.users.resume') }}
          </button>
        </div>
      </SettingsCardRow>

      <SettingsCardRow
        v-if="isManualMode"
        :label="t('admin.users.password')"
        label-for="admin-user-new-password"
        :hint="t('admin.users.passwordSetHint')"
        last
      >
        <input
          id="admin-user-new-password"
          v-model="newPassword"
          type="password"
          class="form-control form-control-sm"
          :class="{ 'is-invalid': passwordError }"
          :placeholder="t('admin.users.newPassword')"
          autocomplete="new-password"
          :disabled="busy"
        />
        <div v-if="passwordError" class="invalid-feedback d-block">{{ passwordError }}</div>
        <div class="d-flex flex-wrap gap-2 mt-2">
          <button type="button" class="ui-btn ui-btn--secondary" :disabled="busy" @click="handleManualSet">
            {{ pending === 'password' ? t('common.loading') : t('admin.users.change') }}
          </button>
          <button type="button" class="ui-btn ui-btn--secondary" :disabled="busy" @click="requestSystemReset">
            {{ t('admin.users.resetPasswordActionShort') }}
          </button>
        </div>
      </SettingsCardRow>
      <SettingsCardRow v-else :label="t('admin.users.password')" control-size="auto" last>
        <template #hint>
          <span class="text-muted small">
            {{ t('admin.users.resetPasswordSideHint') }} {{ t('admin.users.resetPasswordSideHint2') }}
          </span>
        </template>
        <button type="button" class="ui-btn ui-btn--secondary" :disabled="busy" @click="requestSystemReset">
          {{ pending === 'reset' ? t('admin.users.resetPasswordEllipsis') : t('admin.users.resetPasswordAction') }}
        </button>
      </SettingsCardRow>
    </SettingsCard>

    <SessionList
      ref="sessions"
      :fetch-devices="() => fetchAdminUserDevices(userRef)"
      :revoke-device="id => revokeAdminUserDevice(userRef, id)"
      :disabled="busy"
    >
      <template #actions="{ count }">
        <button
          type="button"
          class="ui-btn ui-btn--secondary"
          :disabled="busy || !count"
          @click="handleRevokeAllSessions"
        >
          <span v-if="pending === 'sessions'">{{ t('admin.users.revoking') }}</span>
          <span v-else>{{ isCurrentUser ? t('admin.users.revokeOthers') : t('admin.users.revokeAll') }}</span>
        </button>
      </template>
    </SessionList>
  </AdminUserSection>
</template>

<style scoped lang="scss">
.account-status-badge {
  display: inline-flex;
  align-items: center;
  padding: 0.125rem 0.5rem;
  border-radius: 999px;
  font-size: 0.6875rem;
  font-weight: 600;
  letter-spacing: 0.02em;
  text-transform: uppercase;
  color: var(--color-secondary-text);
  background: var(--color-secondary-background);

  &--active {
    color: var(--color-accent);
    background: color-mix(in srgb, var(--color-accent) 12%, transparent);
  }
}
</style>
