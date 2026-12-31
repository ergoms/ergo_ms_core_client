<script setup>
import PasswordInput from './PasswordInput.vue'

const password = defineModel('password', { type: String, required: true })
const confirmation = defineModel('confirmation', { type: String, required: true })
defineProps({
  passwordLabel: { type: String, required: true },
  confirmationLabel: { type: String, required: true },
  errors: { type: Object, required: true },
  disabled: Boolean,
})
</script>

<template>
  <PasswordInput
    id="password"
    v-model="password"
    :error="errors.password"
    :label="passwordLabel"
    autocomplete="new-password"
    :disabled="disabled"
    class="mb-3"
  />
  <PasswordInput
    id="passwordConfirm"
    v-model="confirmation"
    :error="errors.passwordConfirm"
    :label="confirmationLabel"
    autocomplete="new-password"
    icon="bi-lock-fill"
    :disabled="disabled"
    class="mb-4"
  />
</template>
