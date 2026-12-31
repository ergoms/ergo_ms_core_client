<script setup>
import SwitchControl from './SwitchControl.vue'
import { switchProps } from './switchProps.js'

const props = defineProps({
  ...switchProps,
  modelValue: Boolean,
  manual: Boolean,
})
const emit = defineEmits(['update:modelValue', 'activate'])

function onActivate() {
  if (props.disabled) return
  if (props.manual) emit('activate')
  else emit('update:modelValue', !props.modelValue)
}
</script>

<template>
  <SwitchControl
    :id="id" :label="label" :aria-label="ariaLabel" :disabled="disabled"
    :checked="modelValue" :class="{ 'toggle-switch--on': modelValue }"
    @activate="onActivate"
  />
</template>
