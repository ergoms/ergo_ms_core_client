<script setup>
import { useAppI18n } from '@/i18n/useAppI18n.js'
import { ref, computed, watch } from 'vue'
import { useToast } from '@/js/utils/toast.js'
import { extractApiError } from '@/js/utils/apiErrorMessage.js'
import LoadingContentArea from '@/components/LoadingContentArea.vue'
import { getRoles, getRoleGroupOptions } from '@/core/cms/adp/admin/js/adminAccessApi.js'
import ModalCenter from '@/components/ModalCenter.vue'
import FormCard from '@/components/FormCard.vue'
import FormField from '@/components/FormField.vue'
import { useAdminUserForm } from '@/core/cms/adp/admin/js/useAdminUserForm.js'
import AdminUserSection from './AdminUserSection.vue'
import AdminUserFields from './AdminUserFields.vue'
import { createAdminUser, fetchAdminUserTarget } from '@/core/cms/adp/admin/js/adminUserService.js'
import {
  USER_PROFILE_MAIN_FIELDS,
  buildUserProfilePayload,
} from '@/core/cms/adp/js/userProfileForm.js'
import { validatePasswordValue } from '@/js/passwordPolicy.js'

const { t } = useAppI18n()

const props = defineProps({
  show: { type: Boolean, default: false },
  target: { type: Object, default: null },
  roles: { type: Array, default: () => [] },
  roleGroups: { type: Array, default: () => [] },
})

const emit = defineEmits(['update:show', 'created', 'target-unavailable'])

const toast = useToast()
const loading = ref(false)
const loadedRoles = ref([])
const loadedGroups = ref([])
const {
  profile, roleId, groupIds, errors, profilePayload, rolePayload, resetForm, validateForm, applyErrors,
} = useAdminUserForm(USER_PROFILE_MAIN_FIELDS, ['username', 'password', 'confirm_password'])

const saving = ref(false)
const username = ref('')
const password = ref('')
const confirmPassword = ref('')
const sendPasswordNotification = ref(true)

const useManualPassword = computed(() => Boolean(password.value || confirmPassword.value))
const canSendNotification = computed(
  () => !useManualPassword.value && Boolean(profilePayload.value.email),
)

function resetState() {
  username.value = ''
  password.value = ''
  confirmPassword.value = ''
  resetForm()
  sendPasswordNotification.value = true
}

function handleClose() {
  emit('update:show', false)
}

function reportTargetError(error) {
  const fallback = saving.value ? 'admin.users.createFailed' : 'admin.users.targetFailed'
  toast.error(extractApiError(error, t(fallback)))
  emit('target-unavailable')
  handleClose()
}

watch(
  [() => props.show, () => props.target?.kind, () => props.target?.publicId],
  async ([open], _previous, onCleanup) => {
    resetState()
    loading.value = open && Boolean(props.target)
    if (!loading.value) return

    let stale = false
    onCleanup(() => { stale = true })
    try {
      const [initial, roles, groups] = await Promise.all([
        fetchAdminUserTarget(props.target), getRoles(), getRoleGroupOptions(),
      ])
      if (stale) return
      resetForm(buildUserProfilePayload(initial, USER_PROFILE_MAIN_FIELDS))
      loadedRoles.value = roles
      loadedGroups.value = groups
      loading.value = false
    } catch (error) {
      if (!stale) reportTargetError(error)
    }
  },
  { immediate: true },
)

function validateCredentials() {
  const nextErrors = {}
  if (!username.value.trim()) {
    nextErrors.username = t('admin.users.usernameRequired')
  }

  if (useManualPassword.value) {
    if (!password.value) {
      nextErrors.password = t('admin.users.passwordRequired')
    } else if (!confirmPassword.value) {
      nextErrors.confirm_password = t('admin.users.confirmPasswordRequired')
    } else if (password.value !== confirmPassword.value) {
      nextErrors.confirm_password = t('admin.users.passwordsMismatch')
    } else {
      const complexityError = validatePasswordValue(password.value)
      if (complexityError) {
        nextErrors.password = complexityError
      }
    }
  }

  return nextErrors
}

async function handleCreate() {
  if (loading.value || saving.value || !validateForm(validateCredentials())) {
    return
  }

  const submittedProfile = profile.value
  saving.value = true
  try {
    const payload = {
      username: username.value.trim(),
      ...profilePayload.value,
      ...rolePayload.value,
      send_password_notification: canSendNotification.value && sendPasswordNotification.value,
    }

    if (useManualPassword.value) {
      payload.password = password.value
      payload.confirm_password = confirmPassword.value
    }

    const createdUser = await createAdminUser(payload, props.target)

    let message = t('admin.users.created', { username: createdUser.username })
    if (createdUser.password_mode === 'system') {
      if (createdUser.email_sent) {
        message += t('admin.users.createdEmailSent')
      } else if (createdUser.email_warning) {
        message += t('admin.users.createdEmailFailed')
      } else {
        message += t('admin.users.createdPasswordGenerated')
      }
    }

    toast.success(message)
    emit('created', createdUser)
    if (profile.value === submittedProfile) handleClose()
  } catch (error) {
    if (profile.value !== submittedProfile) return
    if (props.target && [403, 404, 409].includes(error.response?.status)) {
      reportTargetError(error)
      return
    }
    if (!applyErrors(error)) {
      toast.error(extractApiError(error, t('admin.users.createFailed')))
    }
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <ModalCenter
    modal-id="adminUserCreate"
    standalone
    :visible="show"
    :title="t('admin.users.newUser')"
    size="lg"
    scrollable
    :close-on-esc="!saving"
    :close-on-backdrop="!saving"
    :show-close-button="!saving"
    @closemodal="handleClose"
  >
    <LoadingContentArea :loading="loading" :reset-key="target?.publicId">
      <p class="admin-user-create__hint">
        {{ t('admin.users.createHint') }}
      </p>

      <AdminUserSection :title="t('admin.users.credentials')">
        <FormCard>
          <FormField :label="t('admin.users.loginLabel')" label-for="admin-create-username" :error="errors.username" required>
            <input
              id="admin-create-username"
              v-model="username"
              type="text"
              class="form-control form-control-sm"
              autocomplete="off"
              placeholder="username"
              :class="{ 'is-invalid': errors.username }"
            />
          </FormField>
          <FormField :label="t('admin.users.password')" label-for="admin-create-password" :error="errors.password">
            <input
              id="admin-create-password"
              v-model="password"
              type="password"
              class="form-control form-control-sm"
              autocomplete="new-password"
              :placeholder="t('admin.users.passwordPlaceholder')"
              :class="{ 'is-invalid': errors.password }"
            />
          </FormField>
          <FormField
            :label="t('admin.users.confirmPassword')"
            label-for="admin-create-password-confirm"
            :error="errors.confirm_password"
            last
          >
            <input
              id="admin-create-password-confirm"
              v-model="confirmPassword"
              type="password"
              class="form-control form-control-sm"
              autocomplete="new-password"
              :placeholder="t('admin.users.confirmPasswordPlaceholder')"
              :class="{ 'is-invalid': errors.confirm_password }"
            />
          </FormField>
        </FormCard>
      </AdminUserSection>

      <AdminUserFields
        v-model:profile="profile"
        v-model:role-id="roleId"
        v-model:group-ids="groupIds"
        creating
        :fields="USER_PROFILE_MAIN_FIELDS"
        :roles="target ? loadedRoles : roles"
        :role-groups="target ? loadedGroups : roleGroups"
        :errors="errors"
      >
        <template #after-profile>
          <div v-if="canSendNotification" class="form-check admin-user-create__notify">
            <input
              id="admin-create-send-notification"
              v-model="sendPasswordNotification"
              class="form-check-input"
              type="checkbox"
            />
            <label class="form-check-label" for="admin-create-send-notification">
              {{ t('admin.users.sendEmailNotify') }}
            </label>
          </div>
        </template>
      </AdminUserFields>
    </LoadingContentArea>
    <template #footer>
      <button type="button" class="ui-btn ui-btn--secondary" :disabled="saving" @click="handleClose">
        {{ t('admin.menu.cancel') }}
      </button>
      <button type="button" class="ui-btn ui-btn--primary" :disabled="saving || loading" @click="handleCreate">
        <span v-if="saving">{{ t('admin.users.creating') }}</span>
        <span v-else>{{ t('admin.users.createAction') }}</span>
      </button>
    </template>
  </ModalCenter>
</template>

<style scoped lang="scss">
.admin-user-create__hint {
  margin: 0 0 1rem;
  font-size: 0.875rem;
  color: var(--color-secondary-text);
  line-height: 1.45;
}

.admin-user-create__notify {
  margin-top: 0.75rem;
}
</style>
