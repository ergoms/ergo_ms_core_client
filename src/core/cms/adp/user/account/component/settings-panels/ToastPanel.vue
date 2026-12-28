<script setup>
import SettingsPanel from './SettingsPanel.vue'
import { computed } from 'vue'
import { CheckCircle, AlertCircle, AlertTriangle, Info } from '@lucide/vue'
import SettingsSelectRow from '@/components/SettingsSelectRow.vue'
import SettingsSwitchRow from '@/components/SettingsSwitchRow.vue'
import SettingsCard from '@/components/SettingsCard.vue'
import { useAppI18n } from '@/i18n/useAppI18n.js'
import { showInfo, showSuccess, showWarning, showError } from '@/js/utils/toast.js'
import { useToastSettings } from '@/js/utils/toastSettings.js'

const { t } = useAppI18n()
const {
  settings,
  TOAST_POSITION_OPTIONS,
  TOAST_DURATION_PRESET_OPTIONS,
  TOAST_MAX_OPTIONS,
} = useToastSettings()

const previewButtons = computed(() => [
  { type: 'success', icon: CheckCircle, handler: showSuccess },
  { type: 'info', icon: Info, handler: showInfo },
  { type: 'warning', icon: AlertTriangle, handler: showWarning },
  { type: 'error', icon: AlertCircle, handler: showError },
].map(button => ({
  ...button,
  label: t('settings.toasts.' + button.type),
  description: t('settings.toasts.' + button.type + 'Desc'),
  message: t('settings.toasts.' + button.type + 'Sample'),
})))
</script>

<template>
  <SettingsPanel :title="t('settings.toasts.title')" :hint="t('settings.toasts.panelHint')">
    <SettingsCard>
      <SettingsSwitchRow id="toast-enabled" v-model="settings.enabled" :label="t('settings.toasts.enabled')" :hint="t('settings.toasts.enabledHint')" />

      <SettingsSelectRow id="toast-position" v-model="settings.position" :label="t('settings.toasts.positionLabel')"
        :options="TOAST_POSITION_OPTIONS" :disabled="!settings.enabled" />

      <SettingsSelectRow id="toast-duration" v-model="settings.durationPreset" :label="t('settings.toasts.durationLabel')"
        :options="TOAST_DURATION_PRESET_OPTIONS" :disabled="!settings.enabled" />

      <SettingsSelectRow id="toast-max" v-model="settings.maxToasts" :label="t('settings.toasts.maxSimultaneous')"
        :options="TOAST_MAX_OPTIONS" cast-to-number :disabled="!settings.enabled" />

      <SettingsSwitchRow id="toast-pause-hover" v-model="settings.pauseOnHover" :label="t('settings.toasts.pauseOnHover')" :hint="t('settings.toasts.pauseOnHoverHint')" :disabled="!settings.enabled" />

      <SettingsSwitchRow id="toast-draggable" v-model="settings.draggable" :label="t('settings.toasts.draggable')" :hint="t('settings.toasts.draggableHint')" :disabled="!settings.enabled" />

      <SettingsSwitchRow id="toast-hide-progress" v-model="settings.hideProgressBar" :label="t('settings.toasts.hideProgress')" :hint="t('settings.toasts.hideProgressHint')" :disabled="!settings.enabled" last />
    </SettingsCard>

    <section class="toast-panel__preview">
      <div class="toast-panel__preview-header">
        <h2 class="toast-panel__preview-title">{{ t('settings.toasts.previewTitle') }}</h2>
        <p class="toast-panel__preview-hint text-muted">
          {{ t('settings.toasts.previewHint') }}
        </p>
      </div>
      <div class="toast-panel__preview-grid">
        <button v-for="button in previewButtons" :key="button.type" type="button" class="toast-preview-btn" :class="`toast-preview-btn--${button.type}`" :disabled="!settings.enabled" @click="button.handler(button.message)">
          <span class="toast-preview-btn__icon" aria-hidden="true">
            <component :is="button.icon" :size="20" />
          </span>
          <span class="toast-preview-btn__text">
            <span class="toast-preview-btn__label">{{ button.label }}</span>
            <span class="toast-preview-btn__description">{{ button.description }}</span>
          </span>
        </button>
      </div>
      <p v-if="!settings.enabled" class="toast-panel__preview-disabled text-muted">
        {{ t('settings.toasts.previewDisabled') }}
      </p>
    </section>
  </SettingsPanel>
</template>

<style scoped lang="scss">
.toast-panel__preview {
  margin-top: 1.25rem;
  padding: 1rem;
  background: var(--color-primary-background);
  border: 1px solid var(--color-border);
  border-radius: 0.625rem;
}

.toast-panel__preview-header {
  margin-bottom: 0.875rem;
}

.toast-panel__preview-title {
  margin: 0 0 0.25rem;
  font-size: 0.9375rem;
  font-weight: 600;
  color: var(--color-primary-text);
}

.toast-panel__preview-hint {
  margin: 0;
  font-size: 0.8125rem;
  line-height: 1.4;
}

.toast-panel__preview-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.625rem;

  @media (width < $ui-bp-sm) {
    grid-template-columns: 1fr;
  }
}

.toast-preview-btn {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  width: 100%;
  padding: 0.75rem 0.875rem;
  border: 1px solid var(--color-border);
  border-radius: 0.5rem;
  background: var(--color-primary-background);
  color: var(--color-primary-text);
  text-align: left;
  cursor: pointer;
  transition:
    border-color 0.15s ease,
    background-color 0.15s ease,
    box-shadow 0.15s ease,
    transform 0.15s ease;

  &:hover:not(:disabled) {
    transform: translateY(-1px);
    box-shadow: 0 4px 12px color-mix(in srgb, var(--color-primary-text) 8%, transparent);
  }

  &:active:not(:disabled) {
    transform: translateY(0);
  }

  &:focus-visible {
    outline: 2px solid var(--ui-accent, var(--bs-primary));
    outline-offset: 2px;
  }

  &:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }
}

.toast-preview-btn__icon {
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: 2.25rem;
  height: 2.25rem;
  border-radius: 0.375rem;
}

.toast-preview-btn__text {
  display: flex;
  flex-direction: column;
  gap: 0.125rem;
  min-width: 0;
}

.toast-preview-btn__label {
  font-size: 0.875rem;
  font-weight: 600;
  line-height: 1.25;
}

.toast-preview-btn__description {
  font-size: 0.75rem;
  line-height: 1.3;
  color: var(--color-secondary-text);
}

@each $type, $tone in (success: success, info: info, warning: warning, error: danger) {
  .toast-preview-btn--#{$type} {
    border-color: color-mix(in srgb, var(--bs-#{$tone}) 35%, var(--color-border));
    background: color-mix(in srgb, var(--bs-#{$tone}) 6%, var(--color-primary-background));

    .toast-preview-btn__icon {
      color: var(--bs-#{$tone});
      background: color-mix(in srgb, var(--bs-#{$tone}) 12%, transparent);
    }

    &:hover:not(:disabled) {
      border-color: color-mix(in srgb, var(--bs-#{$tone}) 50%, var(--color-border));
      background: color-mix(in srgb, var(--bs-#{$tone}) 10%, var(--color-primary-background));
    }
  }
}

.toast-panel__preview-disabled {
  margin: 0.75rem 0 0;
  font-size: 0.8125rem;
}
</style>
