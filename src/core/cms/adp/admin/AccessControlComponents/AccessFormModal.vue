<script setup>
import ModalCenter from '@/components/ModalCenter.vue'
import FormCard from '@/components/FormCard.vue'
import { useAppI18n } from '@/i18n/useAppI18n.js'

const { t } = useAppI18n()
const props = defineProps({
  modalId: { type: String, required: true },
  title: { type: String, required: true },
  submitLabel: { type: String, required: true },
  saving: Boolean,
  disabled: Boolean,
  size: { type: String, default: 'lg' },
})
const emit = defineEmits(['submit', 'close'])
const formId = `${props.modalId}-form`

function close() {
  if (!props.saving) emit('close')
}
</script>

<template>
  <ModalCenter :modal-id="modalId" standalone visible :title="title" :size="size" scrollable @close="close">
    <form :id="formId" :inert="saving" :aria-busy="saving" novalidate @submit.prevent="!saving && !disabled && emit('submit')">
      <FormCard>
        <slot />
      </FormCard>
    </form>
    <template #footer>
      <button type="button" class="ui-btn ui-btn--secondary" :disabled="saving" @click="close">
        {{ t('common.cancel') }}
      </button>
      <button type="submit" :form="formId" class="ui-btn ui-btn--primary" :disabled="saving || disabled">
        {{ saving ? t('common.saving') : submitLabel }}
      </button>
    </template>
  </ModalCenter>
</template>
