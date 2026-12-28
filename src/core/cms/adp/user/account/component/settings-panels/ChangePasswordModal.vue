<script setup>
import { computed, ref, watch } from 'vue'
import { Eye, EyeOff, CheckCircle, Shield } from '@lucide/vue'
import FormField from '@/components/FormField.vue'
import ModalCenter from '@/components/ModalCenter.vue'
import { useAppI18n } from '@/i18n/useAppI18n.js'
import { useProfile } from '@/core/cms/js/profileService.js'
import {
  passwordPolicy,
  validatePasswordValue,
  getPasswordRequirementHints,
} from '@/js/passwordPolicy.js'
import { useToast } from '@/js/utils/toast.js'

const props = defineProps({
  show: { type: Boolean, default: false },
})

const emit = defineEmits(['close'])

const { t } = useAppI18n()
const toast = useToast()
const { changePassword } = useProfile()

const formId = 'change-password-form'

const fields = ['current', 'new', 'confirm'].map(name => ({
  key: name + 'Password',
  apiKey: name + '_password',
  id: 'cpm-' + name + '-password',
  label: 'settings.changePassword.' + name,
  autocomplete: name === 'current' ? 'current-password' : 'new-password',
}))

const emptyForm = () => Object.fromEntries(fields.map(({ key }) => [key, '']))
const form = ref(emptyForm())
const errors = ref({})
const visible = ref({})
const isLoading = ref(false)

watch(() => props.show, open => {
  if (open) resetForm()
})

const passwordRequirementHints = computed(() => getPasswordRequirementHints())

const passwordStrength = computed(() => {
  const password = form.value.newPassword
  if (!password) return { score: 0, label: '', tone: '' }

  let score = 0
  if (password.length >= passwordPolicy.minLength) score += 1
  if (password.length >= passwordPolicy.minLength + 4) score += 1
  if (!passwordPolicy.requireLowercase || /[a-z]/.test(password)) score += 1
  if (!passwordPolicy.requireUppercase || /[A-Z]/.test(password)) score += 1
  if (!passwordPolicy.requireDigit || /[0-9]/.test(password)) score += 1
  if (!passwordPolicy.requireSpecial || /[^A-Za-z0-9]/.test(password)) score += 1

  const strengthMap = {
    0: { label: '', tone: '' },
    1: { label: t('settings.changePassword.strengthVeryWeak'), tone: 'danger' },
    2: { label: t('settings.changePassword.strengthWeak'), tone: 'warning' },
    3: { label: t('settings.changePassword.strengthWeak'), tone: 'warning' },
    4: { label: t('settings.changePassword.strengthMedium'), tone: 'info' },
    5: { label: t('settings.changePassword.strengthStrong'), tone: 'success' },
    6: { label: t('settings.changePassword.strengthVeryStrong'), tone: 'success' },
  }

  return { score, ...strengthMap[score] }
})

const passwordsMatch = computed(
  () =>
    Boolean(form.value.confirmPassword)
    && Boolean(form.value.newPassword)
    && form.value.confirmPassword === form.value.newPassword,
)

const validateForm = () => {
  let isValid = true
  errors.value = {}

  if (!form.value.currentPassword) {
    errors.value.currentPassword = t('settings.changePassword.currentRequired')
    isValid = false
  }

  const passwordComplexityError = validatePasswordValue(form.value.newPassword)
  if (passwordComplexityError) {
    errors.value.newPassword = passwordComplexityError
    isValid = false
  }

  if (form.value.newPassword !== form.value.confirmPassword) {
    errors.value.confirmPassword = t('settings.changePassword.mismatch')
    isValid = false
  }

  return isValid
}

const resetForm = () => {
  form.value = emptyForm()
  errors.value = {}
  visible.value = {}
}

const handleClose = () => {
  emit('close')
}

const submitForm = async () => {
  if (isLoading.value || !validateForm()) {
    return
  }

  isLoading.value = true

  try {
    await changePassword(Object.fromEntries(fields.map(({ key, apiKey }) => [apiKey, form.value[key]])))

    resetForm()
    toast.success(t('settings.changePassword.changed'))
    handleClose()
  } catch (error) {
    logError('Ошибка смены пароля', error)
    const payload = error.response?.data ?? {}
    const first = value => Array.isArray(value) ? value[0] : value
    for (const { key, apiKey } of fields) {
      if (payload[apiKey]) errors.value[key] = first(payload[apiKey])
    }
    const message = first(payload.non_field_errors || payload.error || payload.detail)
    if (message || !Object.keys(errors.value).length) {
      toast.error(message || t('settings.changePassword.changeError'))
    }
  } finally {
    isLoading.value = false
  }
}
</script>

<template>
  <ModalCenter
    standalone
    :visible="show"
    modal-id="changePasswordModal"
    :title="t('settings.changePassword.title')"
    :modal-aria-label="t('settings.changePassword.title')"
    size="md"
    scrollable
    @close="handleClose"
  >
    <form :id="formId" class="change-password-modal" @submit.prevent="submitForm">
      <FormField
        v-for="field in fields" :key="field.key" :label="t(field.label)" :label-for="field.id"
        :error="errors[field.key]" :last="field.key === 'confirmPassword'"
      >
        <div class="change-password-modal__input-wrap">
          <input
            :id="field.id" v-model="form[field.key]" class="form-control form-control-sm pe-5"
            :class="{ 'is-invalid': errors[field.key] }" :aria-invalid="Boolean(errors[field.key])"
            :type="visible[field.key] ? 'text' : 'password'" :disabled="isLoading"
            :autocomplete="field.autocomplete" :placeholder="t(field.label + 'Placeholder')"
          />
          <button
            type="button" class="change-password-modal__toggle" :disabled="isLoading"
            :aria-pressed="Boolean(visible[field.key])" :aria-controls="field.id"
            :aria-label="t(visible[field.key] ? 'settings.changePassword.hidePassword' : 'settings.changePassword.showPassword')"
            @click="visible[field.key] = !visible[field.key]"
          >
            <component :is="visible[field.key] ? Eye : EyeOff" :size="18" aria-hidden="true" />
          </button>
        </div>
        <div v-if="field.key === 'newPassword' && form.newPassword && passwordStrength.score > 0" class="change-password-modal__strength">
          <div class="change-password-modal__strength-head">
            <span class="change-password-modal__strength-label">{{ t('settings.changePassword.strength') }}</span>
            <span
              class="change-password-modal__strength-value"
              :class="`change-password-modal__strength-value--${passwordStrength.tone}`"
            >
              {{ passwordStrength.label }}
            </span>
          </div>
          <div class="change-password-modal__strength-track">
            <div
              class="change-password-modal__strength-bar"
              :class="`change-password-modal__strength-bar--${passwordStrength.tone}`"
              v-csp-style="{ width: `${(passwordStrength.score / 6) * 100}%` }"
            />
          </div>
        </div>
        <p v-if="field.key === 'confirmPassword' && !errors.confirmPassword && passwordsMatch" class="change-password-modal__match">
          <CheckCircle :size="14" />
          {{ t('settings.changePassword.match') }}
        </p>
      </FormField>

      <div class="change-password-modal__requirements">
        <h2 class="change-password-modal__requirements-title">
          <Shield :size="16" />
          {{ t('settings.changePassword.requirements') }}
        </h2>
        <ul class="change-password-modal__requirements-list">
          <li v-for="hint in passwordRequirementHints" :key="hint">{{ hint }}</li>
        </ul>
      </div>
    </form>

    <template #footer>
      <button
        type="button"
        class="ui-btn ui-btn--secondary"
        :disabled="isLoading"
        @click="handleClose"
      >
        {{ t('common.cancel') }}
      </button>
      <button
        type="submit"
        :form="formId"
        class="ui-btn ui-btn--primary"
        :disabled="isLoading"
      >
        <span v-if="isLoading" class="spinner-border spinner-border-sm" role="status" aria-hidden="true" />
        <span>{{ isLoading ? t('settings.changePassword.saving') : t('common.save') }}</span>
      </button>
    </template>
  </ModalCenter>
</template>

<style scoped lang="scss">
.change-password-modal__input-wrap {
  position: relative;
}

.change-password-modal__input-wrap .is-invalid {
  background-image: none;
}

.change-password-modal__toggle {
  position: absolute;
  top: 50%;
  right: 0.375rem;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 1.75rem;
  height: 1.75rem;
  padding: 0;
  border: none;
  border-radius: 0.375rem;
  background: transparent;
  color: var(--color-secondary-text);
  transform: translateY(-50%);

  &:hover:not(:disabled) {
    color: var(--color-primary-text);
    background: var(--color-hover-background);
  }

  &:focus-visible {
    outline: 2px solid color-mix(in srgb, var(--color-accent, #0d6efd) 45%, transparent);
    outline-offset: 1px;
  }

  &:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }
}

.change-password-modal__match {
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
  margin: 0;
  font-size: 0.75rem;
  color: var(--bs-success, #198754);
}

.change-password-modal__strength {
  margin-top: 0.125rem;
}

.change-password-modal__strength-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
}

.change-password-modal__strength-label {
  font-size: 0.75rem;
  color: var(--color-secondary-text);
}

.change-password-modal__strength-value {
  font-size: 0.75rem;
  font-weight: 600;

  &--danger {
    color: var(--bs-danger, #dc3545);
  }

  &--warning {
    color: var(--bs-warning-text-emphasis, #997404);
  }

  &--info {
    color: var(--color-accent, #0d6efd);
  }

  &--success {
    color: var(--bs-success, #198754);
  }
}

.change-password-modal__strength-track {
  height: 0.25rem;
  margin-top: 0.35rem;
  border-radius: 999px;
  background: var(--color-secondary-background);
  overflow: hidden;
}

.change-password-modal__strength-bar {
  height: 100%;
  border-radius: inherit;
  transition: width 0.15s ease;

  &--danger {
    background: var(--bs-danger, #dc3545);
  }

  &--warning {
    background: var(--bs-warning, #ffc107);
  }

  &--info {
    background: var(--color-accent, #0d6efd);
  }

  &--success {
    background: var(--bs-success, #198754);
  }
}

.change-password-modal__requirements {
  padding: 0.75rem 0.875rem;
  border: 1px solid var(--color-border);
  border-radius: $radius-usual;
  background: var(--color-secondary-background);
}

.change-password-modal__requirements-title {
  display: flex;
  align-items: center;
  gap: 0.375rem;
  margin: 0 0 0.5rem;
  font-size: 0.8125rem;
  font-weight: 600;
  color: var(--color-primary-text);
}

.change-password-modal__requirements-list {
  margin: 0;
  padding-left: 1.125rem;
  font-size: 0.8125rem;
  line-height: 1.45;
  color: var(--color-secondary-text);
}
</style>
