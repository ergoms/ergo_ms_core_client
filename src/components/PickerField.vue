<script setup>
import { computed } from 'vue'
import { VueDatePicker } from '@vuepic/vue-datepicker'
import '@vuepic/vue-datepicker/dist/main.css'
import HoverTooltip from '@/components/HoverTooltip.vue'
import LucideIcon from '@/components/LucideIcon.vue'
import { useThemeMode } from '@/composables/useThemeMode.js'

const props = defineProps({
  id: { type: String, default: '' },
  placeholder: { type: String, required: true },
  clearLabel: { type: String, required: true },
  disabled: Boolean,
  invalid: Boolean,
  timeOnly: Boolean,
  inputMode: { type: String, required: true },
  pickerOptions: { type: Object, required: true },
})
const emit = defineEmits(['select', 'mask-key', 'mask-input', 'mask-paste', 'focus-change'])
const { isDark } = useThemeMode()
const rootClass = computed(() => props.timeOnly ? 'time-picker' : 'date-picker')
const pickerConfig = { allowPreventDefault: true }
const floatingConfig = { placement: 'bottom-start', offset: 4 }
const inputAttrs = computed(() => ({
  inputmode: props.inputMode, autocomplete: 'off', ...(props.id ? { id: props.id } : {}),
}))
const editingKeys = new Set([
  'Backspace', 'Delete', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Tab', 'Enter', 'Home', 'End', 'Escape',
])

function isPickerInput(target) {
  return target instanceof HTMLInputElement && target.matches('.dp__input, .dp--input')
}

function forwardMask(event) {
  if (props.inputMode !== 'numeric' || props.disabled || !isPickerInput(event.target)) return
  if (event.type === 'keydown') {
    if (event.ctrlKey || event.metaKey || event.altKey || editingKeys.has(event.key)) return
    emit('mask-key', event)
  } else if (event.type === 'paste') {
    emit('mask-paste', event)
  } else {
    emit('mask-input', event)
  }
}

function onFocusOut(event) {
  const target = event.relatedTarget
  if (target instanceof Element && target.closest('.dp__menu, .dp--menu, .dp__overlay')) return
  if (!event.currentTarget.contains(target)) emit('focus-change', false)
}
</script>

<template>
  <div
    class="picker-field" role="presentation"
    :class="[rootClass, { 'picker-field--invalid': invalid, [rootClass + '--invalid']: invalid }]"
    @keydown="forwardMask" @input="forwardMask" @paste="forwardMask"
    @focusin="isPickerInput($event.target) && emit('focus-change', true)" @focusout="onFocusOut"
  >
    <VueDatePicker
      v-bind="pickerOptions" :input-attrs="inputAttrs" :placeholder="placeholder" :disabled="disabled"
      :time-picker="timeOnly" auto-apply :teleport="true" :dark="isDark"
      :floating="floatingConfig" :config="pickerConfig" @update:model-value="emit('select', $event)"
    >
      <template #input-icon>
        <span class="picker-field__glyph" :class="rootClass + '__glyph'">
          <LucideIcon :name="timeOnly ? 'Clock' : 'Calendar'" :size="16" aria-hidden="true" />
        </span>
      </template>
      <template #clear-icon="{ clear }">
        <HoverTooltip :text="clearLabel">
          <button type="button" class="picker-field__glyph" :class="rootClass + '__glyph'" :aria-label="clearLabel" @click.stop="clear">
            <LucideIcon name="X" :size="16" aria-hidden="true" />
          </button>
        </HoverTooltip>
      </template>
    </VueDatePicker>
  </div>
</template>

<style scoped lang="scss">
@import '@/scss/vue-datepicker-theme';

.time-picker {
  --picker-clear-offset: 0px;
  --picker-icon-shift: 0px;
}

.picker-field {
  --picker-icon-gap: 0.75rem;
  --picker-icon-size: 1rem;
  --picker-pad-inline: calc(
    var(--picker-icon-gap) + var(--picker-icon-size) + var(--picker-icon-gap)
  );
  /* Цифры даты начинаются правее края кегля, иконка стоит от внешней границы.
     Без этой поправки зазор до даты выглядит шире, чем зазор от левого края до календаря. */
  --picker-pad-start: calc(var(--picker-pad-inline) - 0.375rem);
  /* Стрелка SelectBox — 1.125em и стоит внутри рамки. Крестик 1rem позиционируется
     от внешней границы, поэтому без этих 2px его штрих ближе к краю поля. */
  --picker-clear-inset: calc(var(--picker-icon-gap) + var(--picker-clear-offset, 2px));
  --picker-pad-end: calc(
    var(--picker-clear-inset) + var(--picker-icon-size) + var(--picker-icon-gap)
  );

  width: 100%;

  @include vue-datepicker-theme;

  :deep(.dp__input),
  :deep(.dp--input) {
    box-sizing: border-box;
    height: 38px;
    min-height: 38px;
    padding-block: 0.375rem;
    padding-inline: var(--picker-pad-start) var(--picker-pad-end);
    font-size: 1rem;
    line-height: 1.5;
    background: var(--color-primary-background);
    color: var(--color-primary-text);
    border: 1px solid var(--color-border);
    border-radius: var(--bs-border-radius, 0.5rem);
    box-shadow: none;

    &:hover {
      border-color: var(--color-border);
    }

    &:focus,
    &:focus-visible,
    &.dp__input_focus,
    &.dp--input-focus {
      outline: none;
      background: var(--color-primary-background);
      border-color: var(--ui-accent, var(--color-accent, var(--bs-primary)));
      box-shadow: none;
    }

    &::placeholder {
      color: var(--color-secondary-text);
      opacity: 0.75;
    }
  }

  :deep(.dp__input_icon_pad),
  :deep(.dp--input-icon-pad) {
    padding-left: var(--picker-pad-start);
    padding-right: var(--picker-pad-end);
    padding-inline-start: var(--picker-pad-start);
    padding-inline-end: var(--picker-pad-end);
  }

  :deep(.dp__input_icon),
  :deep(.dp--input-icon),
  :deep(.dp--clear-btn) {
    position: absolute;
    top: 50%;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: var(--picker-icon-size);
    height: var(--picker-icon-size);
    margin: 0;
    padding: 0;
    box-sizing: border-box;
    transform: translateY(-50%);
    color: var(--color-secondary-text);
    cursor: pointer;
    transition: color 0.15s ease;

    &:hover {
      color: var(--color-accent, var(--bs-primary));
    }
  }

  :deep(.dp__input_icon),
  :deep(.dp--input-icon) {
    left: var(--picker-icon-gap);
    right: auto;
    inset-inline-start: var(--picker-icon-gap);
    inset-inline-end: auto;
    /* Кольца календаря торчат над прямоугольником, из-за этого глиф выглядит выше цифр. */
    transform: translateY(calc(-50% + var(--picker-icon-shift, 1px)));
  }

  :deep(.dp--clear-btn) {
    left: auto;
    right: var(--picker-clear-inset);
    inset-inline-start: auto;
    inset-inline-end: var(--picker-clear-inset);
  }

  :deep(.dp--clear-btn:focus-visible) {
    outline: 2px solid var(--color-primary-text);
    outline-offset: 1px;
  }
}

:deep(.hover-tooltip) {
  display: inline-flex;
  width: 1rem;
  height: 1rem;
}

.picker-field__glyph {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 1rem;
  height: 1rem;
  line-height: 0;
  padding: 0;
  border: none;
  background: transparent;
  color: inherit;
  cursor: pointer;

  :deep(svg) {
    display: block;
    width: 1rem;
    height: 1rem;
  }
}

.picker-field--invalid :deep(.dp__input),
.picker-field--invalid :deep(.dp--input) {
  border-color: var(--bs-form-invalid-border-color, var(--bs-danger));
}
</style>

<style lang="scss">
@import '@/scss/vue-datepicker-theme';

@include vue-datepicker-overlay-theme;

.dp__menu,
.dp__menu_inner,
.dp--menu {
  max-height: none !important;
  overflow: visible !important;
}
</style>
