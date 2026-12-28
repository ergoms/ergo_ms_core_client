<script setup>
import { ref, computed, watch, onMounted } from 'vue'
import { Send } from '@lucide/vue'
import FormField from '@/components/FormField.vue'
import LoadingContentArea from '@/components/LoadingContentArea.vue'
import { useAppI18n } from '@/i18n/useAppI18n.js'
import { useToast } from '@/js/utils/toast.js'
import UserProfileFields from './UserProfileFields.vue'
import {
  USER_PROFILE_IDENTITY_FIELDS,
  mapUserProfileToFormData,
  buildUserProfilePayload,
  validateUserProfileData,
} from '@/core/cms/adp/js/userProfileForm.js'
import {
  fetchMyProfileChangeRequests,
  createProfileChangeRequest,
} from '@/core/cms/adp/js/profileChangeRequestService.js'

const props = defineProps({
  profileData: { type: Object, required: true },
})

const { t } = useAppI18n()
const toast = useToast()

const loading = ref(true)
const submitting = ref(false)
const requests = ref([])
const requestFlowEnabled = ref(false)
const requestFormData = ref({})
const requestErrors = ref({})

const pendingRequest = computed(() =>
  requests.value.find((item) => item.status === 'pending') || null,
)

const hasPendingRequest = computed(() => Boolean(pendingRequest.value))

const statusLabels = computed(() => ({
  pending: t('settings.profileChange.pending'),
  approved: t('settings.profileChange.approved'),
  rejected: t('settings.profileChange.rejected'),
}))

const statusClass = {
  pending: 'profile-change-request__status--pending',
  approved: 'profile-change-request__status--approved',
  rejected: 'profile-change-request__status--rejected',
}

const resetRequestForm = () => {
  requestFormData.value = mapUserProfileToFormData(props.profileData)
  requestErrors.value = {}
}

const loadRequests = async () => {
  loading.value = true
  try {
    const data = await fetchMyProfileChangeRequests()
    requestFlowEnabled.value = Boolean(data.request_flow_enabled)
    requests.value = data.requests || []
  } catch (error) {
    logError('Ошибка загрузки заявок на изменение данных профиля:', error)
    requestFlowEnabled.value = false
    requests.value = []
  } finally {
    loading.value = false
  }
}

const submitRequest = async () => {
  if (submitting.value || hasPendingRequest.value) return
  const payload = buildUserProfilePayload(requestFormData.value, USER_PROFILE_IDENTITY_FIELDS)
  const validation = validateUserProfileData(payload)
  requestErrors.value = validation.errors
  if (!validation.isValid) return

  submitting.value = true
  try {
    await createProfileChangeRequest({
      ...payload,
      comment: (requestFormData.value.comment || '').trim(),
    })
    toast.success(t('settings.profileChange.sent'))
    await loadRequests()
  } catch (error) {
    logError('Ошибка отправки заявки:', error)
    const message = error?.response?.data?.error || t('settings.profileChange.sendFailed')
    toast.error(message)
  } finally {
    submitting.value = false
  }
}

watch(
  () => mapUserProfileToFormData(props.profileData),
  (updated, previous) => {
    if (hasPendingRequest.value) return
    for (const key of USER_PROFILE_IDENTITY_FIELDS) {
      if (requestFormData.value[key] === previous[key]) requestFormData.value[key] = updated[key]
    }
  },
)

onMounted(async () => {
  resetRequestForm()
  await loadRequests()
})
</script>

<template>
  <div v-if="requestFlowEnabled" class="profile-change-request">
    <div class="profile-change-request__header">
      <h2 class="profile-change-request__title">{{ t('settings.profileChange.title') }}</h2>
      <p class="profile-change-request__hint">
        {{ t('settings.profileChange.description') }}
      </p>
    </div>

    <LoadingContentArea :loading="loading" min-height="6rem">
    <div v-if="pendingRequest" class="profile-change-request__notice">
        <span class="profile-change-request__status" :class="statusClass.pending">
          {{ statusLabels.pending }}
        </span>
        <p class="mb-1">
          {{ t('settings.profile.email') }}: <strong>{{ pendingRequest.email || pendingRequest.current_email || '—' }}</strong>
        </p>
        <p class="mb-1">
          {{ t('settings.profileChange.fullName') }}: <strong>{{ pendingRequest.requested_full_name || '—' }}</strong>
        </p>
        <p class="mb-1">
          {{ t('settings.profileChange.phone') }}: <strong>{{ pendingRequest.phone || pendingRequest.current_phone || '—' }}</strong>
        </p>
        <p v-if="pendingRequest.comment" class="mb-0 text-muted">
          {{ t('settings.profileChange.comment') }}: {{ pendingRequest.comment }}
        </p>
      </div>

      <template v-else>
        <UserProfileFields
          :fields="USER_PROFILE_IDENTITY_FIELDS"
          v-model:form-data="requestFormData"
          :errors="requestErrors"
          id-prefix="profile-change-request"
        />

        <FormField :label="t('settings.profileChange.comment')" label-for="profile-change-request-comment" last>
            <textarea
              id="profile-change-request-comment"
              v-model="requestFormData.comment"
              rows="3"
              maxlength="500"
              class="form-control form-control-sm profile-change-request__textarea"
              :placeholder="t('settings.profileChange.commentPlaceholder')"
            />
        </FormField>

        <div class="profile-change-request__footer">
          <button
            type="button"
            class="ui-btn ui-btn--primary"
            :disabled="submitting"
            @click="submitRequest"
          >
            <Send :size="16" aria-hidden="true" />
            <span v-if="submitting">{{ t('settings.profileChange.submitting') }}</span>
            <span v-else>{{ t('settings.profileChange.submit') }}</span>
          </button>
        </div>
      </template>

      <div v-if="requests.length" class="profile-change-request__history">
        <h3 class="profile-change-request__history-title">{{ t('settings.profileChange.history') }}</h3>
        <div
          v-for="item in requests"
          :key="item.id"
          class="profile-change-request__history-item"
        >
          <div class="d-flex flex-wrap align-items-center gap-2 mb-1">
            <span class="profile-change-request__status" :class="statusClass[item.status]">
              {{ statusLabels[item.status] || item.status }}
            </span>
            <span class="text-muted small">{{ item.email || item.current_email }}</span>
            <span class="text-muted small">{{ item.requested_full_name }}</span>
            <span v-if="item.phone" class="text-muted small">{{ item.phone }}</span>
          </div>
          <p v-if="item.admin_comment" class="mb-0 small text-muted">
            {{ t('settings.profileChange.adminReply') }}: {{ item.admin_comment }}
          </p>
        </div>
      </div>
    </LoadingContentArea>
  </div>
</template>

<style scoped lang="scss">
.profile-change-request {
  margin-top: 1rem;
  background: var(--color-primary-background);
  border: 1px solid var(--color-border);
  border-radius: 0.625rem;
  overflow: hidden;
}

.profile-change-request__header {
  padding: 0.875rem 1rem;
  border-bottom: 1px solid var(--color-border);
}

.profile-change-request__title {
  margin: 0 0 0.35rem;
  font-size: 1rem;
  font-weight: 600;
  color: var(--color-primary-text);
}

.profile-change-request__hint {
  margin: 0;
  font-size: 0.8125rem;
  color: var(--color-secondary-text);
}

.profile-change-request__notice {
  padding: 0.875rem 1rem;
}

.profile-change-request__textarea {
  background: var(--color-primary-background);
  color: var(--color-primary-text);
  border: 1px solid var(--color-border);
  resize: vertical;
  min-height: 4.5rem;
}

.profile-change-request__footer {
  display: flex;
  justify-content: flex-end;
  padding: 0.75rem 1rem 1rem;
  border-top: 1px solid var(--color-border);
  background: var(--color-primary-background);
}

.profile-change-request__status {
  display: inline-flex;
  align-items: center;
  padding: 0.15rem 0.5rem;
  border-radius: 999px;
  font-size: 0.75rem;
  font-weight: 600;
}

.profile-change-request__status--pending {
  background: rgba(var(--bs-primary-rgb, 13, 110, 253), 0.12);
  color: var(--bs-primary, #0d6efd);
}

.profile-change-request__status--approved {
  background: rgba(var(--bs-success-rgb, 25, 135, 84), 0.12);
  color: var(--bs-success, #198754);
}

.profile-change-request__status--rejected {
  background: rgba(var(--bs-danger-rgb, 220, 53, 69), 0.12);
  color: var(--bs-danger, #dc3545);
}

.profile-change-request__history {
  padding: 0.875rem 1rem 1rem;
  border-top: 1px solid var(--color-border);
}

.profile-change-request__history-title {
  margin: 0 0 0.75rem;
  font-size: 0.875rem;
  font-weight: 600;
  color: var(--color-primary-text);
}

.profile-change-request__history-item {
  padding: 0.5rem 0;
  border-bottom: 1px solid var(--color-border);

  &:last-child {
    border-bottom: none;
    padding-bottom: 0;
  }
}
</style>
