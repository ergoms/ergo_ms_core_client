<script setup>
defineProps({
  title: { type: String, required: true },
  muted: Boolean,
  flush: Boolean,
})
</script>

<template>
  <div class="preview-card" :class="{ 'preview-card--muted': muted }">
    <h5 class="preview-card__title">{{ title }}</h5>
    <div :class="{ 'p-3': !flush }"><slot /></div>
  </div>
</template>

<style scoped lang="scss">
.preview-card {
  background: var(--color-primary-background);
  border: 1px solid var(--color-border);
  border-radius: 0.5rem;
  overflow: hidden;

  &--muted {
    background: var(--color-secondary-background);
  }

  &__title {
    margin: 0;
    padding: 1rem;
    color: var(--color-primary-text);
    border-bottom: 1px solid var(--color-border);
    font-size: 1rem;
  }
}
</style>
