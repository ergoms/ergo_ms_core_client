<script setup>
import SettingsPanel from './SettingsPanel.vue'
import SettingsSelectRow from '@/components/SettingsSelectRow.vue'
import SettingsCard from '@/components/SettingsCard.vue'
import { useUiSettings } from '@/core/cms/js/uiSettings.js'
import { useUiPreferencesSettings } from '@/core/cms/js/uiPreferencesSettings.js'
import { useAppI18n } from '@/i18n/useAppI18n.js'

const { t } = useAppI18n()

const {
  language,
  LANGUAGE_OPTIONS,
} = useUiSettings()

const {
  motion,
  images,
  contrast,
  a11y,
  MOTION_OPTIONS,
  IMAGES_OPTIONS,
  CONTRAST_OPTIONS,
  A11Y_OPTIONS,
} = useUiPreferencesSettings()
</script>

<template>
  <SettingsPanel :title="t('settings.system.title')">
    <SettingsCard>
      <SettingsSelectRow id="system-language" v-model="language" :label="t('settings.system.language')"
        :options="LANGUAGE_OPTIONS" />

      <SettingsSelectRow id="system-motion" v-model="motion" :label="t('settings.system.motion')"
        :options="MOTION_OPTIONS" />

      <SettingsSelectRow id="system-images" v-model="images" :label="t('settings.system.images')"
        :options="IMAGES_OPTIONS" />

      <SettingsSelectRow id="system-contrast" v-model="contrast" :label="t('settings.system.contrast')"
        :options="CONTRAST_OPTIONS" />

      <SettingsSelectRow id="system-a11y" v-model="a11y" :label="t('settings.system.a11y')"
        :options="A11Y_OPTIONS" last />
    </SettingsCard>
  </SettingsPanel>
</template>
