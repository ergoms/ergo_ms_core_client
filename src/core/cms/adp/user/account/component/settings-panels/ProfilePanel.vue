<script setup>
import SettingsPanel from './SettingsPanel.vue'
import { ref, computed, onMounted, defineAsyncComponent } from 'vue'
import { useRouter } from 'vue-router'
import { Save } from '@lucide/vue'
import LoadingContentArea from '@/components/LoadingContentArea.vue'
import FormCard from '@/components/FormCard.vue'
import { useAppI18n } from '@/i18n/useAppI18n.js'
import { useUserStore } from '@/core/cms/js/userStore.js'
import { useToast } from '@/js/utils/toast.js'
import AvatarBlock from './AvatarBlock.vue'
import UserProfileFields from './UserProfileFields.vue'
import {
  USER_PROFILE_MAIN_FIELDS,
  USER_PROFILE_ADDITIONAL_FIELDS,
  USER_PROFILE_SELF_EDITABLE_ADDITIONAL_FIELDS,
  USER_PROFILE_IDENTITY_FIELDS,
  mapUserProfileToFormData,
  buildUserProfilePayload,
  validateUserProfileData,
  applyProfileApiErrors,
} from '@/core/cms/adp/js/userProfileForm.js'
import { fetchProfileSettings } from '@/core/cms/adp/js/profileSettings.js'

const ProfileChangeRequestBlock = defineAsyncComponent(() =>
  import('./ProfileChangeRequestBlock.vue'),
)

const { t } = useAppI18n()
const router = useRouter()
const toast = useToast()
const userStore = useUserStore()

const loading = ref(true)
const savingSection = ref('')
const busy = computed(() => Boolean(savingSection.value) || loading.value)
const profileData = ref(null)
const formData = ref({})
const errors = ref({})
const profileSelfEditEnabled = ref(true)

const identityReadonly = computed(
  () => profileSelfEditEnabled.value === false && !userStore.accessToPanel,
)

function goToLogin() {
  router.push({ name: 'Login' })
}

const fetchProfile = async () => {
  try {
    loading.value = true

    if (!userStore.isInitialized) {
      await userStore.ensureUserReady()
    }
    if (!userStore.isAuthenticated) {
      profileData.value = null
      return
    }

    const settingsPromise = fetchProfileSettings()

    const [settings] = await Promise.all([
      settingsPromise,
      userStore.profile ? Promise.resolve() : userStore.loadProfile(),
      userStore.loadAvatar(),
    ])

    profileSelfEditEnabled.value = settings.profile_self_edit_enabled !== false

    if (userStore.profile) {
      profileData.value = userStore.profile
      formData.value = mapUserProfileToFormData(profileData.value)
    }
  } catch (error) {
    logError('Ошибка загрузки профиля:', error)
    toast.error(t('settings.profile.loadError'))
    profileData.value = null
  } finally {
    loading.value = false
  }
}

const sections = computed(() => [
  {
    key: 'main',
    fields: USER_PROFILE_MAIN_FIELDS,
    editable: !identityReadonly.value,
    success: t('settings.profile.updated'),
  },
  {
    key: 'additional',
    fields: identityReadonly.value
      ? USER_PROFILE_SELF_EDITABLE_ADDITIONAL_FIELDS
      : USER_PROFILE_ADDITIONAL_FIELDS,
    editable: true,
    success: t('settings.profile.additionalUpdated'),
  },
])

async function saveSection({ key, fields, editable, success }) {
  if (!editable || busy.value) return
  const draft = { ...formData.value }
  const payload = buildUserProfilePayload(draft, fields)
  const validation = validateUserProfileData(payload)
  for (const field of fields) delete errors.value[field]
  if (!validation.isValid) {
    Object.assign(errors.value, validation.errors)
    return
  }

  savingSection.value = key
  try {
    const updated = await userStore.updateProfile(payload, { notify: false })
    profileData.value = updated
    const saved = mapUserProfileToFormData(updated)
    // Пользователь мог продолжить ввод до завершения запроса.
    for (const field of fields) {
      if (formData.value[field] === draft[field]) formData.value[field] = saved[field]
    }
    toast.success(success)
  } catch (error) {
    if (!applyProfileApiErrors(error, errors, fields)) {
      toast.error(error?.response?.data?.error || t('settings.profile.saveError'))
    }
  } finally {
    savingSection.value = ''
  }
}

onMounted(fetchProfile)
</script>

<template>
  <SettingsPanel :title="t('settings.profile.title')">
    <LoadingContentArea :loading="loading" min-height="8rem">
      <template v-if="profileData">
        <template v-for="section in sections" :key="section.key">
          <h2 v-if="section.key === 'additional'" class="h5 mt-4 mb-3">
            {{ t('settings.profile.additionalTitle') }}
          </h2>
          <FormCard>
            <AvatarBlock v-if="section.key === 'main'" :saving="busy" />
            <UserProfileFields
              v-model:form-data="formData" :fields="section.fields" :errors="errors"
              id-prefix="profile" :readonly-fields="section.editable ? [] : USER_PROFILE_IDENTITY_FIELDS"
            />
            <template v-if="section.editable" #footer>
              <button type="button" class="ui-btn ui-btn--primary" :disabled="busy" @click="saveSection(section)">
                <Save :size="16" aria-hidden="true" />
                {{ savingSection === section.key ? t('settings.profile.saving') : t('common.save') }}
              </button>
            </template>
          </FormCard>
          <ProfileChangeRequestBlock v-if="!section.editable" :profile-data="profileData" />
        </template>
      </template>

      <div v-else class="profile-panel__empty text-center py-4">
        <p class="text-muted mb-3">
          {{ userStore.isAuthenticated ? t('settings.profile.loadFailed') : t('auth.start.subtitle') }}
        </p>
        <button
          v-if="userStore.isAuthenticated"
          type="button"
          class="ui-btn ui-btn--primary"
          @click="fetchProfile"
        >
          {{ t('settings.profile.tryAgain') }}
        </button>
        <button
          v-else
          type="button"
          class="ui-btn ui-btn--primary"
          @click="goToLogin"
        >
          {{ t('auth.login.submit') }}
        </button>
      </div>
    </LoadingContentArea>
  </SettingsPanel>
</template>
