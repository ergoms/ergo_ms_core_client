<script setup>
import SettingsPanel from './SettingsPanel.vue'
import SettingsSelectRow from '@/components/SettingsSelectRow.vue'
import SettingsCard from '@/components/SettingsCard.vue'
import SettingsCardRow from '@/components/SettingsCardRow.vue'
import { useUiSettings } from '@/core/cms/js/uiSettings.js'
import { useAppI18n } from '@/i18n/useAppI18n.js'
import { defineAsyncComponent } from 'vue'
import SpinnerLoading from '@/components/SpinnerLoading.vue'

const ThemePalettePanel = defineAsyncComponent({
  loader: () => import('./ThemePalettePanel.vue'),
  loadingComponent: SpinnerLoading,
  delay: 80,
})

const { t } = useAppI18n()
const { theme, THEME_OPTIONS } = useUiSettings()
</script>

<template>
  <SettingsPanel :title="t('settings.themes.panelTitle')">
    <SettingsCard>
      <SettingsSelectRow id="themes-mode" v-model="theme" :label="t('settings.themes.mode')"
        :options="THEME_OPTIONS" last />
    </SettingsCard>

    <SettingsCard overflow-visible>
      <SettingsCardRow block last>
        <ThemePalettePanel />
      </SettingsCardRow>
    </SettingsCard>
  </SettingsPanel>
</template>
