<script setup>
import { ref } from 'vue'
import { ExternalLink, TriangleAlert } from '@lucide/vue'
import ModalCenter from '@/components/ModalCenter.vue'
import { useAppI18n } from '@/i18n/useAppI18n.js'

defineProps({
  hostname: { type: String, required: true },
  canRemember: { type: Boolean, default: false },
})
const emit = defineEmits(['confirm', 'cancel'])
const { t } = useAppI18n()
const remember = ref(false)
</script>

<template>
  <ModalCenter standalone visible modal-id="externalLinkDialog" @close="emit('cancel')">
    <template #title>
      <TriangleAlert class="external-link-warning" :size="22" aria-hidden="true" />
      <span>{{ t('components.externalLink.title') }}</span>
    </template>

    <i18n-t keypath="components.externalLink.destination" tag="p" scope="global" class="mb-2">
      <template #host><strong class="external-link-host" dir="ltr">{{ hostname }}</strong></template>
    </i18n-t>
    <p class="mb-0">{{ t('components.externalLink.warning') }}</p>
    <label v-if="canRemember" class="form-check mt-3 mb-0" for="remember-external-link">
      <input id="remember-external-link" v-model="remember" type="checkbox" class="form-check-input" />
      <span class="form-check-label">{{ t('components.externalLink.remember') }}</span>
    </label>

    <template #footer>
      <button type="button" class="ui-btn ui-btn--secondary" @click="emit('cancel')">
        {{ t('common.cancel') }}
      </button>
      <button type="button" class="ui-btn ui-btn--primary" @click="emit('confirm', { remember })">
        {{ t('components.externalLink.open') }}
        <ExternalLink :size="16" aria-hidden="true" />
      </button>
    </template>
  </ModalCenter>
</template>

<style scoped>
.external-link-warning {
  color: var(--ui-warning);
  flex-shrink: 0;
}

.external-link-host {
  overflow-wrap: anywhere;
}
</style>
