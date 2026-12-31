<script>
const VALUES = ['deny', 'inherit', 'allow']
</script>

<script setup>
import { computed } from 'vue'
import { Check, X } from '@lucide/vue'
import { useAppI18n } from '@/i18n/useAppI18n.js'
import SwitchControl from './SwitchControl.vue'
import { switchProps } from './switchProps.js'

const props = defineProps({
  ...switchProps,
  modelValue: {
    type: String,
    default: 'inherit',
    validator: value => VALUES.includes(value),
  },
})

const emit = defineEmits(['update:modelValue'])
const { t } = useAppI18n()
const position = computed(() => VALUES.indexOf(props.modelValue))
const valueText = computed(() => ({
  deny: t('components.triStateSwitch.deny'),
  inherit: t('components.triStateSwitch.inherit'),
  allow: t('components.triStateSwitch.allow'),
})[props.modelValue])

function select(index) {
  const next = VALUES[index]
  if (!props.disabled && next && next !== props.modelValue) emit('update:modelValue', next)
}

function onTrackClick(event) {
  const { left, width } = event.currentTarget.getBoundingClientRect()
  if (!width) return
  const ratio = (event.clientX - left) / width
  select(ratio < 1 / 3 ? 0 : ratio > 2 / 3 ? 2 : 1)
}
</script>

<template>
  <SwitchControl
    :id="id" :label="label" :aria-label="ariaLabel" :disabled="disabled"
    :position="position" :value-text="valueText" :class="'tri-state-switch--' + modelValue"
    @activate="onTrackClick"
    @keydown.left.down.prevent="select(position - 1)" @keydown.right.up.prevent="select(position + 1)"
    @keydown.home.prevent="select(0)" @keydown.end.prevent="select(2)"
  >
    <template #marks>
      <span class="tri-state-switch__mark tri-state-switch__mark--deny"><X :size="12" /></span>
      <span class="tri-state-switch__mark tri-state-switch__mark--allow"><Check :size="12" /></span>
    </template>
    <X v-if="modelValue === 'deny'" :size="13" />
    <Check v-else-if="modelValue === 'allow'" :size="13" />
  </SwitchControl>
</template>

<style scoped lang="scss">
.tri-state-switch__mark {
  position: absolute;
  top: 2px;
  display: grid;
  place-items: center;
  width: 22px;
  height: 22px;
  pointer-events: none;
  transition: opacity 0.2s ease;
  @include ui-reduced-motion;

  &--deny {
    left: 2px;
    color: var(--ios-toggle-track-deny);
  }

  &--allow {
    right: 2px;
    color: var(--ios-toggle-track-on);
  }
}

.tri-state-switch--deny .tri-state-switch__mark--deny,
.tri-state-switch--allow .tri-state-switch__mark--allow {
  opacity: 0;
}

.tri-state-switch--deny .tri-state-switch__mark--allow,
.tri-state-switch--allow .tri-state-switch__mark--deny {
  color: var(--ios-toggle-thumb);
}
</style>
