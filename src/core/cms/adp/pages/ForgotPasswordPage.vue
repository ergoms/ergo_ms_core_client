<script setup>
import { reactive, ref, computed, nextTick } from 'vue'
import AuthField from '@/core/cms/adp/components/AuthField.vue'
import AuthSubmitButton from '@/core/cms/adp/components/AuthSubmitButton.vue'
import AuthLoginLink from '@/core/cms/adp/components/AuthLoginLink.vue'
import AuthPageShell from '@/core/cms/adp/components/AuthPageShell.vue'
import { sendConfirmationCode } from '@/core/cms/adp/js/auth-index'
import { useAppI18n } from '@/i18n/useAppI18n.js'
import { validateFieldValue, validateFieldWithRegex, emailRegex } from '@/js/validation'
import { sanitizeError } from '@/js/utils/logError.js'
import { usePasswordResetSettings } from '@/core/cms/adp/js/usePasswordResetSettings.js'
import { useAuthRedirect } from '@/core/cms/adp/js/useAuthRedirect.js'

const { t } = useAppI18n()

const redirect = useAuthRedirect()

const emailInputRef = ref(null)
const isLoading = ref(false)
const isSuccess = ref(false)
const { ready, passwordResetDisabled } = usePasswordResetSettings()
const emailTouched = ref(false)
const form = reactive({
  email: '',
})

const errors = reactive({
  email: null,
})

const pageTitle = computed(() => (
  passwordResetDisabled.value ? t('auth.forgot.titleDisabled') : t('auth.forgot.title')
))

const pageDescription = computed(() => {
  if (isSuccess.value) {
    return t('auth.forgot.descriptionSent')
  }
  if (passwordResetDisabled.value) {
    return t('auth.forgot.descriptionDisabled')
  }
  return t('auth.forgot.description')
})

const isTechnicalErrorMessage = (message) => {
  if (!message || typeof message !== 'string') {
    return true
  }
  return (
    message === 'Ошибка сервера'
    || message === 'Неизвестная ошибка'
    || /^Request failed with status code/i.test(message)
    || /^Network Error/i.test(message)
    || /^timeout/i.test(message)
  )
}

/** Одна строка под полем — без отдельного alert-баннера. */
const resolveEmailSendError = (error) => {
  const { message, status } = sanitizeError(error)
  if (status === 403) {
    return t('auth.forgot.sendFailedAdminHint')
  }
  if (status === 429) {
    return t('errors.api.tooManyRequests')
  }
  if (!isTechnicalErrorMessage(message)) {
    return message
  }
  return t('auth.forgot.sendFailed')
}

const setEmailError = (message) => {
  errors.email = message
}

const clearEmailError = () => {
  errors.email = null
}

const validateEmailField = ({ requireValue = true } = {}) => {
  const trimmed = form.email.trim()

  if (!trimmed) {
    errors.email = requireValue
      ? validateFieldValue(form.email, t('auth.login.email'))
      : null
    return !errors.email
  }

  errors.email = validateFieldWithRegex(form.email, emailRegex, t('auth.forgot.invalidEmail'))
  return !errors.email
}

const validateForm = () => {
  emailTouched.value = true
  return validateEmailField({ requireValue: true })
}

const focusEmailField = async () => {
  await nextTick()
  emailInputRef.value?.focus?.()
}

const onEmailInput = () => {
  if (errors.email && emailTouched.value) {
    validateEmailField({ requireValue: false })
  }
}

const onEmailBlur = () => {
  emailTouched.value = true
  validateEmailField({ requireValue: Boolean(form.email.trim()) })
}

const submitForm = async () => {
  if (isLoading.value || isSuccess.value) return
  if (passwordResetDisabled.value || !validateForm()) {
    await focusEmailField()
    return
  }

  isLoading.value = true
  clearEmailError()

  try {
    const result = await sendConfirmationCode(form.email, 'password_reset')

    if (result.success) {
      isSuccess.value = true
      redirect({ name: 'ResetPassword', query: { email: form.email } })
    } else {
      const apiErrors = result.errors
      if (apiErrors?.email) {
        setEmailError(Array.isArray(apiErrors.email)
          ? apiErrors.email[0]
          : apiErrors.email)
      } else {
        const detail = result.message
          || apiErrors?.detail
          || apiErrors?.error
        setEmailError(isTechnicalErrorMessage(detail)
          ? t('auth.forgot.sendFailed')
          : (detail || t('auth.forgot.sendFailed')))
      }
      await focusEmailField()
    }
  } catch (error) {
    // Сначала UI-ошибка, потом лог — иначе сбой logError стирает сообщение до finally.
    if (error.response?.status === 404) {
      setEmailError(t('auth.forgot.userNotFound'))
    } else if (error.response?.status === 400) {
      const errorData = error.response.data
      if (errorData?.email) {
        setEmailError(Array.isArray(errorData.email)
          ? errorData.email[0]
          : errorData.email)
      } else {
        setEmailError(resolveEmailSendError(error))
      }
    } else if (error.response) {
      setEmailError(resolveEmailSendError(error))
    } else if (error.request) {
      setEmailError(t('auth.login.noConnection'))
    } else {
      setEmailError(t('auth.login.unknownError'))
    }

    await focusEmailField()
    logError('Forgot password error:', error)
  } finally {
    isLoading.value = false
  }
}
</script>

<template>
  <AuthPageShell :loading="!ready" :title="pageTitle" :description="pageDescription" :reset-disabled="passwordResetDisabled">
    <div v-if="isSuccess" class="text-center">
      <div class="alert alert-success auth-page__alert" role="alert">
        <i class="bi bi-check-circle-fill me-2" aria-hidden="true"></i>
        {{ t('auth.forgot.codeSentTo') }} <strong>{{ form.email }}</strong>
      </div>
      <p class="text-muted mb-3">{{ t('auth.forgot.checkInbox') }}</p>
      <AuthLoginLink class="btn btn-outline-primary" />
    </div>
    <form v-else @submit.prevent="submitForm" novalidate :aria-busy="isLoading">
      <AuthField
        id="forgot-email"
        ref="emailInputRef"
        v-model="form.email"
        type="email"
        icon="bi-envelope"
        autocomplete="email"
        inputmode="email"
        spellcheck="false"
        placeholder="email@example.com"
        :label="t('auth.login.email')"
        :error="errors.email"
        :hint="t('auth.forgot.emailHint')"
        :disabled="isLoading"
        @input="onEmailInput"
        @blur="onEmailBlur"
      />
      <AuthSubmitButton
        class="py-3"
        icon="bi-envelope-arrow-up"
        :loading="isLoading"
        :loading-label="t('auth.forgot.sending')"
        :label="t('auth.forgot.sendCode')"
      />
      <div class="text-center">
        <AuthLoginLink class="auth-page__back-link text-decoration-none text-muted" />
      </div>
    </form>
  </AuthPageShell>
</template>
