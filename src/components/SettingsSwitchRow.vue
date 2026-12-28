<script setup>
import SettingsCardRow from './SettingsCardRow.vue'
import ToggleSwitch from './ToggleSwitch.vue'

defineProps({
  id: { type: String, required: true },
  label: { type: String, required: true },
  hint: { type: String, default: '' },
  disabled: Boolean,
  last: Boolean,
})
const enabled = defineModel({ type: Boolean, required: true })
</script>

<template>
  <SettingsCardRow :label="label" :hint="hint" :label-for="id" control-size="auto" :last="last">
    <ToggleSwitch :id="id" v-model="enabled" :aria-label="label" :disabled="disabled" />
  </SettingsCardRow>
</template>
