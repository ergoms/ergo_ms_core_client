<script setup>
import LucideIcon from './LucideIcon.vue'
import SelectBox from './SelectBox.vue'
import SettingsCardRow from './SettingsCardRow.vue'

defineProps({
  id: { type: String, required: true },
  label: { type: String, required: true },
  hint: { type: String, default: '' },
  options: { type: Array, required: true },
  controlSize: { type: String, default: 'md' },
  disabled: Boolean,
  castToNumber: Boolean,
  last: Boolean,
})
const value = defineModel({ type: [String, Number, Boolean], required: true })
</script>

<template>
  <SettingsCardRow :label="label" :hint="hint" :label-for="id" :control-size="controlSize" :last="last">
    <SelectBox
      :id="id" v-model="value" :options="options" :aria-label="label"
      :include-all-option="false" :cast-to-number="castToNumber" :disabled="disabled"
    >
      <template v-for="name in ['selected', 'option']" :key="name" #[name]="{ option, label: text }">
        <span class="settings-option">
          <LucideIcon v-if="option?.icon" :name="option.icon" :size="14" class="flex-shrink-0" />
          <span class="text-truncate">{{ text }}</span>
        </span>
      </template>
    </SelectBox>
  </SettingsCardRow>
</template>

<style scoped lang="scss">
.settings-option {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  min-width: 0;
  max-width: 100%;
}
</style>
