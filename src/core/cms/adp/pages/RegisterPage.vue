<script setup>
import { reactive, ref, computed, onMounted } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import AuthField from '@/core/cms/adp/components/AuthField.vue'
import AuthSubmitButton from '@/core/cms/adp/components/AuthSubmitButton.vue'
import AuthLoginLink from '@/core/cms/adp/components/AuthLoginLink.vue'
import NewPasswordFields from '@/core/cms/adp/components/NewPasswordFields.vue'
import AuthPageShell from '@/core/cms/adp/components/AuthPageShell.vue'
import { registration, fetchRegistrationSettings, validateInvitationToken } from '@/core/cms/adp/js/auth-index'
import { useAppI18n } from '@/i18n/useAppI18n.js'
import { validateRegistrationForm } from '@/js/validation'
import { useAuthRedirect } from '@/core/cms/adp/js/useAuthRedirect.js'

const router = useRouter()
const route = useRoute()
const { t } = useAppI18n()

const redirect = useAuthRedirect()

const isLoading = ref(false)
const isSuccess = ref(false)
const isBootstrapping = ref(true)
const registrationSettings = ref({
  mode: 'open',
  registration_enabled: true,
  invitation_required: false,
})
const invitationToken = ref('')
const invitationStatus = ref(null)
const inviteCodeInput = ref('')
const isValidatingInvite = ref(false)
const inviteCodeError = ref(null)

const form = reactive({
  firstName: '',
  lastName: '',
  middleName: '',
  login: '',
  email: '',
  password: '',
  passwordConfirm: '',
})

const errors = reactive({
  firstName: null,
  lastName: null,
  middleName: null,
  login: null,
  email: null,
  password: null,
  passwordConfirm: null,
  general: null,
})

const registrationClosed = computed(() => !registrationSettings.value.registration_enabled)
const invitationRequired = computed(() => registrationSettings.value.invitation_required)
const invitationValid = computed(() => invitationStatus.value?.valid === true)
const emailLocked = computed(() => invitationRequired.value && invitationValid.value)

const identityFields = computed(() => [
  { id: 'firstName', label: t('auth.register.firstName'), autocomplete: 'given-name', icon: 'bi-person' },
  { id: 'middleName', label: t('auth.register.middleName'), autocomplete: 'additional-name', icon: 'bi-person' },
  { id: 'lastName', label: t('auth.register.lastName'), autocomplete: 'family-name', icon: 'bi-person' },
  { id: 'login', label: t('auth.login.loginField'), autocomplete: 'username', icon: 'bi-at' },
])

const pageTitle = computed(() => {
  if (isSuccess.value) return t('auth.register.titleDone')
  if (registrationClosed.value) return t('auth.register.titleClosed')
  if (invitationRequired.value && !invitationValid.value) return t('auth.register.titleInviteRequired')
  return t('auth.register.title')
})

const pageDescription = computed(() => {
  if (isSuccess.value) {
    return t('auth.register.descriptionDone')
  }
  if (registrationClosed.value) {
    return t('auth.register.descriptionClosed')
  }
  if (invitationRequired.value && !invitationValid.value) {
    return t('auth.register.descriptionInviteCode')
  }
  if (invitationRequired.value && invitationValid.value) {
    return t('auth.register.descriptionInviteFor', { email: invitationStatus.value.email })
  }
  return t('auth.register.subtitle')
})

function inviteFromLocation() {
  const fromQuery = (route.query.invite || '').toString().trim()
  if (fromQuery) {
    return fromQuery
  }
  const rawHash = (window.location.hash || '').replace(/^#/, '')
  if (!rawHash) {
    return ''
  }
  return (new URLSearchParams(rawHash).get('invite') || '').trim()
}

function stripInviteFromAddress() {
  const nextQuery = { ...route.query }
  const hadQueryInvite = Object.prototype.hasOwnProperty.call(nextQuery, 'invite')
  if (hadQueryInvite) {
    delete nextQuery.invite
  }
  const hadHashInvite = Boolean((window.location.hash || '').includes('invite='))
  if (hadQueryInvite || hadHashInvite) {
    router.replace({ query: nextQuery, hash: '' })
  }
}

onMounted(async () => {
  try {
    registrationSettings.value = await fetchRegistrationSettings()
    invitationToken.value = inviteFromLocation()
    inviteCodeInput.value = invitationToken.value
    if (invitationToken.value) {
      stripInviteFromAddress()
    }

    if (registrationSettings.value.invitation_required && invitationToken.value) {
      await applyInvitationToken(invitationToken.value)
    }
  } catch (error) {
    logError('Registration bootstrap error:', error)
    errors.general = t('auth.register.settingsLoadError')
  } finally {
    isBootstrapping.value = false
  }
})

async function applyInvitationToken(token) {
  const normalized = (token || '').toString().trim()
  inviteCodeError.value = null
  if (!normalized) {
    inviteCodeError.value = t('auth.register.inviteCodeRequired')
    return
  }
  isValidatingInvite.value = true
  try {
    invitationToken.value = normalized
    invitationStatus.value = await validateInvitationToken(normalized)
    if (invitationStatus.value?.valid && invitationStatus.value.email) {
      form.email = invitationStatus.value.email
    } else {
      inviteCodeError.value = invitationStatus.value?.message
        || t('auth.invite.invalid')
    }
  } catch (error) {
    logError('Invitation validate error:', error)
    inviteCodeError.value = error.response?.status === 429
      ? t('errors.api.tooManyRequests')
      : t('auth.invite.invalid')
    invitationStatus.value = { valid: false }
  } finally {
    isValidatingInvite.value = false
  }
}

async function submitInviteCode() {
  if (!isValidatingInvite.value) await applyInvitationToken(inviteCodeInput.value)
}

const validateForm = () => {
  errors.firstName = !form.firstName || !form.firstName.trim()
    ? t('auth.register.firstNameRequired')
    : null
  errors.lastName = !form.lastName || !form.lastName.trim()
    ? t('auth.register.lastNameRequired')
    : null
  errors.middleName = null

  const validationErrors = validateRegistrationForm(
    form.firstName,
    form.login,
    form.email,
    form.password,
    form.passwordConfirm,
  )

  Object.keys(validationErrors).forEach((key) => {
    if (key === 'name') {
      errors.firstName = validationErrors[key] || errors.firstName
    } else if (key !== 'name') {
      errors[key] = validationErrors[key]
    }
  })

  errors.general = null

  const hasErrors = errors.firstName || errors.lastName || errors.login || errors.email
    || errors.password || errors.passwordConfirm

  return !hasErrors
}

const submitForm = async () => {
  if (isLoading.value || !validateForm()) {
    return
  }

  isLoading.value = true
  errors.general = null

  try {
    const registrationResult = await registration(
      form.firstName,
      form.lastName,
      form.middleName,
      form.login,
      form.email,
      form.password,
      invitationToken.value,
    )

    if (registrationResult.success) {
      isSuccess.value = true
      redirect({ name: 'Login' }, 1000)
    } else {
      handleServerErrors(registrationResult.errors)
    }
  } catch (error) {
    logError('Registration error:', error)

    if (error.response) {
      if (error.response.status === 400) {
        const errorData = error.response.data
        handleServerErrors(errorData)
      } else if (error.response.status === 429) {
        errors.general = t('errors.api.tooManyRequests')
      } else if (error.response.status >= 500) {
        errors.general = t('auth.login.serverError')
      } else {
        errors.general = t('auth.login.connectionError')
      }
    } else if (error.request) {
      errors.general = t('auth.login.noConnection')
    } else {
      errors.general = t('auth.login.unknownError')
    }
  } finally {
    isLoading.value = false
  }
}

const handleServerErrors = (serverErrors) => {
  if (!serverErrors) {
    errors.general = t('auth.register.registrationError')
    return
  }

  Object.keys(errors).forEach((key) => {
    if (key !== 'general') errors[key] = null
  })

  if (typeof serverErrors === 'string') {
    errors.general = serverErrors
    return
  }

  if (serverErrors.first_name) {
    errors.firstName = Array.isArray(serverErrors.first_name)
      ? serverErrors.first_name[0]
      : serverErrors.first_name
  }

  if (serverErrors.last_name) {
    errors.lastName = Array.isArray(serverErrors.last_name)
      ? serverErrors.last_name[0]
      : serverErrors.last_name
  }

  if (serverErrors.middle_name) {
    errors.middleName = Array.isArray(serverErrors.middle_name)
      ? serverErrors.middle_name[0]
      : serverErrors.middle_name
  }

  if (serverErrors.username) {
    errors.login = Array.isArray(serverErrors.username)
      ? serverErrors.username[0]
      : serverErrors.username
  }

  if (serverErrors.email) {
    errors.email = Array.isArray(serverErrors.email)
      ? serverErrors.email[0]
      : serverErrors.email
  }

  if (serverErrors.password) {
    errors.password = Array.isArray(serverErrors.password)
      ? serverErrors.password[0]
      : serverErrors.password
  }

  if (serverErrors.invitation_token) {
    errors.general = Array.isArray(serverErrors.invitation_token)
      ? serverErrors.invitation_token[0]
      : serverErrors.invitation_token
  }

  if (serverErrors.message || serverErrors.detail) {
    errors.general = serverErrors.message || serverErrors.detail
  }

  const hasFieldErrors = errors.firstName || errors.lastName || errors.middleName
    || errors.login || errors.email || errors.password
  if (!hasFieldErrors && !errors.general) {
    errors.general = t('auth.register.checkData')
  }
}
</script>

<template>
  <AuthPageShell
    wide
    :loading="isBootstrapping"
    :title="pageTitle"
    :description="pageDescription"
    :success-message="isSuccess ? t('auth.register.successAlert') : ''"
    :redirect-message="t('auth.register.redirecting')"
  >
    <div v-if="registrationClosed" class="text-center">
      <AuthLoginLink class="btn btn-primary">{{ t('auth.register.goToLogin') }}</AuthLoginLink>
    </div>
    <div v-else-if="invitationRequired && !invitationValid" class="text-center">
      <p class="text-muted mb-3">{{ t('auth.register.inviteCodeHint') }}</p>
      <form class="auth-invite-code" @submit.prevent="submitInviteCode">
        <AuthField
          id="inviteCode"
          v-model.trim="inviteCodeInput"
          :error="inviteCodeError"
          :label="t('auth.register.inviteCode')"
          :disabled="isValidatingInvite"
          autocomplete="off"
          spellcheck="false"
        />
        <AuthSubmitButton
          :loading="isValidatingInvite"
          :loading-label="t('common.loading')"
          :label="t('auth.register.inviteCodeApply')"
        />
      </form>
      <p class="small text-muted mb-3">{{ t('auth.register.inviteContactAdmin') }}</p>
      <AuthLoginLink class="btn btn-outline-primary">{{ t('auth.register.login') }}</AuthLoginLink>
    </div>
    <form v-else @submit.prevent="submitForm" novalidate>
      <div v-if="errors.general" class="alert alert-danger" role="alert">
        <i class="bi bi-exclamation-triangle-fill me-2" aria-hidden="true"></i>{{ errors.general }}
      </div>
      <AuthField
        v-for="field in identityFields"
        :id="field.id"
        :key="field.id"
        v-model="form[field.id]"
        type="text"
        :icon="field.icon"
        :label="field.label"
        :autocomplete="field.autocomplete"
        :error="errors[field.id]"
        :disabled="isLoading"
      />
      <AuthField
        id="email"
        v-model="form.email"
        type="email"
        icon="bi-envelope"
        autocomplete="email"
        placeholder="email@example.com"
        :label="t('auth.login.email')"
        :error="errors.email"
        :disabled="isLoading || emailLocked"
        :readonly="emailLocked"
      />
      <NewPasswordFields
        v-model:password="form.password"
        v-model:confirmation="form.passwordConfirm"
        :password-label="t('auth.login.password')"
        :confirmation-label="t('auth.register.confirmPassword')"
        :errors="errors"
        :disabled="isLoading"
      />
      <AuthSubmitButton
        class="py-3"
        icon="bi-person-plus"
        :loading="isLoading"
        :loading-label="t('auth.register.submitting')"
        :label="t('auth.register.submit')"
      />
      <div class="text-center">
        <span class="text-muted">{{ t('auth.register.hasAccount') }}</span>
        <AuthLoginLink class="text-decoration-none text-primary fw-semibold ms-1">
          {{ t('auth.register.login') }}
        </AuthLoginLink>
      </div>
    </form>
  </AuthPageShell>
</template>
