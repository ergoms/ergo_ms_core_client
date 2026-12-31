<script setup>
import { ref, computed, watch, defineAsyncComponent } from 'vue'
import { useAppI18n } from '@/i18n/useAppI18n.js'
import { useToast } from '@/js/utils/toast.js'
import { extractApiError } from '@/js/utils/apiErrorMessage.js'
import { confirmAction, confirmDelete } from '@/js/utils/confirm.js'
import ModalCenter from '@/components/ModalCenter.vue'
import LoadingContentArea from '@/components/LoadingContentArea.vue'
import SettingsCard from '@/components/SettingsCard.vue'
import SettingsCardRow from '@/components/SettingsCardRow.vue'
import AvatarBlock from '@/core/cms/adp/user/account/component/settings-panels/AvatarBlock.vue'
import { useUserStore } from '@/core/cms/js/userStore.js'
import {
  fetchAdminUser,
  updateAdminUser,
  deleteAdminUser,
  uploadAdminUserAvatar,
  deleteAdminUserAvatar,
  mapAdminUserToFormData,
} from '@/core/cms/adp/admin/js/adminUserService.js'
import { USER_PROFILE_ALL_FIELDS } from '@/core/cms/adp/js/userProfileForm.js'
import { assignRoleToUser } from '@/core/cms/adp/admin/js/adminAccessApi.js'
import { useAdminUserForm } from '@/core/cms/adp/admin/js/useAdminUserForm.js'
import AdminUserFields from './AdminUserFields.vue'
import AdminUserSection from './AdminUserSection.vue'

const AdminUserSecuritySection = defineAsyncComponent({
  loader: () => import('@/core/cms/adp/admin/UsersComponent/AdminUserSecuritySection.vue'),
  delay: 80,
})

const props = defineProps({
  show: { type: Boolean, default: false },
  userRef: { type: String, default: null },
  roles: { type: Array, default: () => [] },
  roleGroups: { type: Array, default: () => [] },
})

const emit = defineEmits(['update:show', 'saved', 'deleted'])
const { t } = useAppI18n()
const toast = useToast()
const userStore = useUserStore()
const {
  profile, roleId, groupIds, errors, profilePayload, rolePayload, resetForm, validateForm, applyErrors,
} = useAdminUserForm(USER_PROFILE_ALL_FIELDS)

const user = ref(null)
const loading = ref(false)
const saving = ref(false)
const deleting = ref(false)
const busy = computed(() => saving.value || deleting.value)

const displayName = computed(() => {
  const { last_name, first_name, middle_name } = profile.value
  const parts = [last_name, first_name, middle_name].map(part => (part || '').trim()).filter(Boolean)
  return parts.join(' ') || user.value?.username || t('admin.users.colUser')
})

const modalTitle = computed(() => user.value?.username
  ? t('admin.users.settingsTitleNamed', { username: user.value.username })
  : t('admin.users.settingsTitle'),
)

const isCurrentUser = computed(
  () => user.value?.user_id != null && user.value.user_id === userStore.user?.id,
)

const isSelfAdminDemotion = computed(() => {
  if (!isCurrentUser.value || user.value.role?.role_type !== 'admin') return false
  return props.roles.find(role => role.id === roleId.value)?.role_type !== 'admin'
})

watch(
  [() => props.show, () => props.userRef],
  async ([open, userRef], _previous, onCleanup) => {
    resetForm()
    loading.value = open && Boolean(userRef)
    if (!loading.value) return

    let stale = false
    onCleanup(() => {
      stale = true
      user.value = null
    })
    try {
      const data = await fetchAdminUser(userRef)
      if (stale) return
      resetForm(mapAdminUserToFormData(data), data)
      user.value = data
    } catch (error) {
      if (stale) return
      logError('Ошибка загрузки пользователя', error)
      toast.error(t('admin.users.settingsLoadError'))
      handleClose()
    } finally {
      if (!stale) loading.value = false
    }
  },
  { immediate: true },
)

function handleClose() {
  emit('update:show', false)
}

function handleStatusChanged(active) {
  user.value.is_active = active
  emit('saved')
}

function handleAvatarUpdated(payload) {
  user.value.avatar_url = payload?.avatar_url ?? null
  emit('saved')
}

async function handleAvatarRemove() {
  await deleteAdminUserAvatar(props.userRef)
  return { avatar_url: null }
}

async function handleSave() {
  const current = user.value
  const userRef = props.userRef
  if (!current || busy.value || !validateForm()) return

  const profileData = profilePayload.value
  const roleData = rolePayload.value
  if (roleData && !current.user_id) {
    toast.error(t('admin.users.settingsSaveError'))
    return
  }

  saving.value = true
  try {
    if (isSelfAdminDemotion.value) {
      const ok = await confirmAction({
        title: t('admin.users.removeAdminTitle'),
        message: t('admin.users.removeAdminMessage'),
        confirmText: t('admin.users.removeAdminConfirm'),
        variant: 'warning',
      })
      if (!ok || current !== user.value) return
    }

    await updateAdminUser(userRef, profileData)
    if (roleData) {
      await assignRoleToUser({ user_id: current.user_id, ...roleData })
    }
    toast.success(t('admin.users.settingsSaved'))
    emit('saved')
    if (current === user.value) handleClose()
  } catch (error) {
    logError('Ошибка сохранения пользователя', error)
    if (current !== user.value || !applyErrors(error)) {
      toast.error(extractApiError(error, t('admin.users.settingsSaveError')))
    }
  } finally {
    saving.value = false
  }
}

async function requestDelete() {
  const current = user.value
  const userRef = props.userRef
  if (!current || busy.value || isCurrentUser.value) return

  const ok = await confirmDelete(
    t('admin.users.deleteTitle'),
    t('admin.users.deleteMessage', { name: current.username || t('admin.users.thisUser') }),
  )
  if (!ok || current !== user.value || busy.value || isCurrentUser.value) return

  deleting.value = true
  try {
    await deleteAdminUser(userRef)
    toast.success(t('admin.users.userDeleted'))
    emit('deleted')
    if (current === user.value) handleClose()
  } catch (error) {
    logError('Ошибка удаления пользователя', error)
    toast.error(extractApiError(error, t('admin.users.deleteFailed')))
  } finally {
    deleting.value = false
  }
}
</script>

<template>
  <ModalCenter
    modal-id="adminUserSettings"
    standalone
    :visible="show"
    :title="modalTitle"
    size="lg"
    scrollable
    :close-on-esc="!busy"
    :close-on-backdrop="!busy"
    :show-close-button="!busy"
    @closemodal="handleClose"
  >
    <LoadingContentArea :loading="loading" :reset-key="userRef" min-height="16rem">
      <template v-if="user">
        <AvatarBlock
          :user-ref="user.public_id || userRef"
          :avatar-url="user.avatar_url || null"
          :display-name="displayName"
          :first-name="profile.first_name"
          :last-name="profile.last_name"
          :saving="busy"
          :on-upload="file => uploadAdminUserAvatar(userRef, file)"
          :on-remove="handleAvatarRemove"
          @avatar-updated="handleAvatarUpdated"
        />

        <AdminUserFields
          v-model:profile="profile"
          v-model:role-id="roleId"
          v-model:group-ids="groupIds"
          :fields="USER_PROFILE_ALL_FIELDS"
          :roles="roles"
          :role-groups="roleGroups"
          :errors="errors"
        />

        <AdminUserSecuritySection
          :key="userRef"
          :user-ref="userRef"
          :username="user.username"
          :password-reset-mode="user.password_reset_mode || 'system'"
          :is-active="user.is_active !== false"
          :is-current-user="isCurrentUser"
          @status-changed="handleStatusChanged"
        />

        <AdminUserSection :title="t('admin.users.deleteAccount')" danger>
          <SettingsCard>
            <SettingsCardRow :label="t('admin.users.delete')" :hint="t('admin.users.deleteAccountHint')" control-size="auto" last>
              <button type="button" class="ui-btn ui-btn--danger" :disabled="busy || isCurrentUser" @click="requestDelete">
                {{ deleting ? t('admin.users.deleting') : t('admin.users.deleteAction') }}
              </button>
              <small v-if="isCurrentUser" class="text-muted d-block mt-1">
                {{ t('admin.users.cannotDeleteSelf') }}
              </small>
            </SettingsCardRow>
          </SettingsCard>
        </AdminUserSection>
      </template>
    </LoadingContentArea>
    <template #footer>
      <button type="button" class="ui-btn ui-btn--secondary" :disabled="busy" @click="handleClose">
        {{ t('admin.menu.cancel') }}
      </button>
      <button type="button" class="ui-btn ui-btn--primary" :disabled="busy || !user" @click="handleSave">
        {{ saving ? t('admin.users.saving') : t('admin.users.save') }}
      </button>
    </template>
  </ModalCenter>
</template>
