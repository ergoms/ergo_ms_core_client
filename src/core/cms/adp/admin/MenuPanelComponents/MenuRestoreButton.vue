<script setup>
import { RotateCcw } from '@lucide/vue'
import { useAppI18n } from '@/i18n/useAppI18n.js'

defineProps({ restoring: Boolean })
const { t } = useAppI18n()
</script>

<template>
  <button type="button" class="ui-btn" :aria-busy="restoring">
    <span v-if="restoring" class="spinner-border spinner-border-sm" aria-hidden="true"></span>
    <RotateCcw v-else :size="16" aria-hidden="true" />
    <span>{{ restoring ? t('admin.menu.restoring') : t('admin.menu.restoreFromMigrations') }}</span>
  </button>
</template>
