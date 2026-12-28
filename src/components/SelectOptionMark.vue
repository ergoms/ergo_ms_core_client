<template>
  <span class="select-option-mark" :class="{ 'select-option-mark--checked': checked }" aria-hidden="true">
    <LucideIcon v-if="checked" name="Check"/>
  </span>
</template>

<script setup>
import LucideIcon from '@/components/LucideIcon.vue'

defineProps({ checked: Boolean })
</script>

<style scoped lang="scss">
.select-option-mark {
  display: inline-flex;
  flex: 0 0 1em;
  width: 1em;
  height: 1em;
  border: 1px solid var(--color-border, var(--bs-border-color));
  border-radius: 0.25em;
  background-color: var(--color-primary-background, var(--bs-body-bg));
  pointer-events: none;

  &--checked {
    background-color: var(--color-accent, var(--bs-primary));
    border-color: var(--color-accent, var(--bs-primary));
    color: var(--bs-white);
  }

  :deep(svg) {
    max-width: 100%;
    max-height: 100%;
  }
}
</style>
