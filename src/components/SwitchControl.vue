<script setup>
import { computed, useId } from 'vue'
import { switchProps } from './switchProps.js'

const props = defineProps({
  ...switchProps,
  checked: Boolean,
  position: { type: Number, default: null },
  valueText: { type: String, default: '' },
})
defineEmits(['activate'])
const generatedId = useId()
const controlId = computed(() => props.id || generatedId)
const base = computed(() => props.position == null ? 'toggle-switch' : 'tri-state-switch')
const accessibility = computed(() => props.position == null
  ? { role: 'switch', 'aria-checked': props.checked }
  : { role: 'slider', 'aria-valuemin': 0, 'aria-valuemax': 2, 'aria-valuenow': props.position, 'aria-valuetext': props.valueText },
)
</script>

<template>
  <div class="switch-control" :class="[base, { [base + '--disabled']: disabled }]">
    <button
      :id="controlId" type="button" class="switch-control__button" :class="base + '__control'"
      v-bind="accessibility" :aria-label="ariaLabel || label || valueText || undefined" :disabled="disabled"
      @click="$emit('activate', $event)"
    >
      <span class="switch-control__track" :class="base + '__track'" aria-hidden="true">
        <slot name="marks" />
        <span class="switch-control__thumb" :class="base + '__thumb'"><slot /></span>
      </span>
    </button>
    <label v-if="label" class="switch-control__label" :class="base + '__label'" :for="controlId">
      {{ label }}
    </label>
  </div>
</template>

<style scoped lang="scss">
.switch-control {
  --ios-toggle-track-off: color-mix(in srgb, var(--bs-body-color) 16%, var(--bs-body-bg));
  --ios-toggle-track-on: var(--ui-success, var(--bs-success));
  --ios-toggle-track-deny: var(--ui-danger, var(--bs-danger));
  --ios-toggle-thumb: var(--bs-white);
  --ios-toggle-thumb-shadow:
    0 2px 6px rgba(var(--bs-black-rgb), 0.2),
    0 1px 1px rgba(var(--bs-black-rgb), 0.12);

  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  user-select: none;

  &:has(:disabled) {
    opacity: 0.55;
    pointer-events: none;
  }

  &__button {
    display: inline-flex;
    padding: 0;
    margin: 0;
    border: none;
    background: transparent;
    cursor: pointer;
    line-height: 0;

    &:focus-visible {
      outline: 2px solid var(--ui-accent);
      outline-offset: 2px;
      border-radius: 999px;
    }
  }

  &__track {
    position: relative;
    display: block;
    width: var(--switch-width, 44px);
    height: 26px;
    border-radius: 999px;
    background-color: var(--switch-active-color, var(--ios-toggle-track-off));
    transition: background-color 0.25s cubic-bezier(0.4, 0, 0.2, 1);
    @include ui-reduced-motion;
  }

  &__thumb {
    position: absolute;
    top: 2px;
    left: 2px;
    width: 22px;
    height: 22px;
    border-radius: 50%;
    background-color: var(--ios-toggle-thumb);
    box-shadow: var(--ios-toggle-thumb-shadow);
    display: grid;
    place-items: center;
    color: var(--switch-active-color, var(--ui-text-muted));
    transform: translateX(var(--switch-offset, 0));
    transition: transform 0.25s cubic-bezier(0.4, 0, 0.2, 1), color 0.2s ease;
    @include ui-reduced-motion;
  }

  &__label {
    margin: 0;
    font-size: 0.8125rem;
    color: var(--color-secondary-text, var(--ui-text-muted));
    cursor: pointer;
  }
}

.toggle-switch--on,
.tri-state-switch--allow {
  --switch-active-color: var(--ios-toggle-track-on);
}

.toggle-switch--on {
  --switch-offset: 18px;
}

.tri-state-switch {
  --switch-width: 68px;

  &--deny { --switch-active-color: var(--ios-toggle-track-deny); }
  &--inherit { --switch-offset: 21px; }
  &--allow { --switch-offset: 42px; }
}
</style>
