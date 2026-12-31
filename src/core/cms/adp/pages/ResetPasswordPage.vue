<script setup>
import { reactive, ref, computed } from 'vue'
import { useRoute } from 'vue-router'
import AuthField from '@/core/cms/adp/components/AuthField.vue'
import AuthSubmitButton from '@/core/cms/adp/components/AuthSubmitButton.vue'
import AuthLoginLink from '@/core/cms/adp/components/AuthLoginLink.vue'
import NewPasswordFields from '@/core/cms/adp/components/NewPasswordFields.vue'
import AuthPageShell from '@/core/cms/adp/components/AuthPageShell.vue'
import { useAppI18n } from '@/i18n/useAppI18n.js'
import { validateFieldValue, validateFieldsOnEquality } from '@/js/validation'
import { validatePasswordValue } from '@/js/passwordPolicy.js'
import { resetPassword } from '@/core/cms/adp/js/auth-index'
import { sanitizeError } from '@/js/utils/logError.js'
import { usePasswordResetSettings } from '@/core/cms/adp/js/usePasswordResetSettings.js'
import { useAuthRedirect } from '@/core/cms/adp/js/useAuthRedirect.js'

const route = useRoute()
const { t } = useAppI18n()

const redirect = useAuthRedirect()

const isLoading = ref(false)
const isSuccess = ref(false)
const { ready, passwordResetDisabled } = usePasswordResetSettings()
const form = reactive({
  email: typeof route.query.email === 'string' ? route.query.email : '',
  code: typeof route.query.code === 'string' ? route.query.code : '',
  password: '',
  passwordConfirm: '',
})

const errors = reactive({
  code: null,
  password: null,
  passwordConfirm: null,
  general: null,
})

const pageTitle = computed(() => {
  if (isSuccess.value) return t('auth.reset.titleSuccess')
  return passwordResetDisabled.value ? t('auth.reset.titleDisabled') : t('auth.reset.title')
})

const pageDescription = computed(() => {
  if (isSuccess.value) return t('auth.reset.descriptionSuccess')
  return passwordResetDisabled.value ? t('auth.reset.descriptionDisabled') : t('auth.reset.description')
})

const validateForm = () => {
  errors.code = validateFieldValue(form.code, t('auth.validation.confirmationCode'))
  errors.password = validateFieldValue(form.password, t('auth.validation.newPassword'))
  errors.passwordConfirm = validateFieldValue(
    form.passwordConfirm,
    t('auth.validation.passwordConfirm'),
  )

  if (!errors.password) {
    const passwordComplexityError = validatePasswordValue(form.password)
    if (passwordComplexityError) {
      errors.password = passwordComplexityError
    }
  }

  if (!errors.password && !errors.passwordConfirm) {
    const { firstFieldError, secondFieldError } = validateFieldsOnEquality(
      form.password,
      form.passwordConfirm,
      t('auth.password.passwordsMismatch'),
    )
    errors.password = firstFieldError
    errors.passwordConfirm = secondFieldError
  }

  errors.general = null
  return !errors.code && !errors.password && !errors.passwordConfirm
}

const submitForm = async () => {
  if (isLoading.value || isSuccess.value) return
  if (passwordResetDisabled.value || !validateForm()) {
    return
  }

  isLoading.value = true
  errors.general = null

  try {
    const result = await resetPassword(
      form.email,
      form.code,
      form.password,
      form.passwordConfirm,
    )

    if (result && result.success) {
      isSuccess.value = true
      redirect({ name: 'Login' })
    } else {
      if (result && result.errors) {
        if (result.errors.error) {
          const errorMsg = Array.isArray(result.errors.error)
            ? result.errors.error[0]
            : result.errors.error

          if (errorMsg.includes('код') || errorMsg.includes('Код') || /code/i.test(errorMsg)) {
            errors.code = errorMsg
          } else if (errorMsg.includes('пароль') || errorMsg.includes('Пароль') || /password/i.test(errorMsg)) {
            errors.password = errorMsg
          } else {
            errors.general = errorMsg
          }
        } else if (result.errors.code) {
          errors.code = Array.isArray(result.errors.code)
            ? result.errors.code[0]
            : result.errors.code
        } else if (result.errors.password) {
          errors.password = Array.isArray(result.errors.password)
            ? result.errors.password[0]
            : result.errors.password
        }
      } else if (result && result.message) {
        errors.general = result.message
      } else if (result && result.error) {
        errors.general = Array.isArray(result.error)
          ? result.error[0]
          : result.error
      } else {
        errors.general = t('auth.reset.changeFailed')
      }
    }
  } catch (error) {
    if (error.response) {
      if (error.response.status === 400) {
        const errorData = error.response.data
        if (errorData && errorData.error) {
          const errorMsg = Array.isArray(errorData.error)
            ? errorData.error[0]
            : errorData.error

          if (errorMsg.includes('код') || errorMsg.includes('Код') || /code/i.test(errorMsg)) {
            errors.code = errorMsg
          } else if (errorMsg.includes('пароль') || errorMsg.includes('Пароль') || /password/i.test(errorMsg)) {
            errors.password = errorMsg
          } else {
            errors.general = errorMsg
          }
        } else if (errorData && errorData.code) {
          errors.code = Array.isArray(errorData.code)
            ? errorData.code[0]
            : errorData.code
        } else if (errorData && errorData.password) {
          errors.password = Array.isArray(errorData.password)
            ? errorData.password[0]
            : errorData.password
        } else {
          errors.general = errorData?.detail || errorData?.message || t('auth.reset.invalidCodeOrData')
        }
      } else if (error.response.status === 403) {
        errors.general = sanitizeError(error).message
          || t('auth.reset.resetDisabled')
      } else if (error.response.status === 429) {
        errors.general = t('errors.api.tooManyRequests')
      } else if (error.response.status >= 500) {
        errors.general = error.response.data?.detail || error.response.data?.error || t('auth.login.serverError')
      } else {
        errors.general = error.response.data?.error || error.response.data?.message || t('auth.reset.resetError')
      }
    } else if (error.request) {
      errors.general = t('auth.login.noConnection')
    } else {
      errors.general = error.message || t('auth.login.unknownError')
    }

    logError('Ошибка сброса пароля', error)
  } finally {
    isLoading.value = false
  }
}
</script>

<template>
  <AuthPageShell
    :loading="!ready"
    :title="pageTitle"
    :description="pageDescription"
    :reset-disabled="passwordResetDisabled"
    :success-message="isSuccess ? t('auth.reset.successAlert') : ''"
    :redirect-message="t('auth.reset.redirecting')"
  >
    <form @submit.prevent="submitForm" novalidate>
      <div v-if="errors.general" class="alert alert-danger" role="alert">
        <i class="bi bi-exclamation-triangle-fill me-2" aria-hidden="true"></i>{{ errors.general }}
      </div>
      <AuthField
        id="email"
        v-model="form.email"
        type="email"
        icon="bi-envelope"
        placeholder="email@example.com"
        :label="t('auth.login.email')"
        readonly
      />
      <AuthField
        id="code"
        v-model="form.code"
        type="text"
        icon="bi-shield-check"
        autocomplete="one-time-code"
        maxlength="6"
        :label="t('auth.password.confirmationCode')"
        :error="errors.code"
        :disabled="isLoading"
      />
      <NewPasswordFields
        v-model:password="form.password"
        v-model:confirmation="form.passwordConfirm"
        :password-label="t('auth.password.new')"
        :confirmation-label="t('auth.password.confirmPlaceholder')"
        :errors="errors"
        :disabled="isLoading"
      />
      <AuthSubmitButton
        class="py-3"
        icon="bi-shield-check"
        :loading="isLoading"
        :loading-label="t('auth.reset.submitting')"
        :label="t('auth.reset.submit')"
      />
      <div class="text-center">
        <AuthLoginLink class="auth-page__back-link text-decoration-none text-primary" />
      </div>
    </form>
  </AuthPageShell>
</template>
