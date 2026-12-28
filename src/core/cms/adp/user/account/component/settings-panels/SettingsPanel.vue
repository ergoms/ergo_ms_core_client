<script setup>
defineProps({
  title: { type: String, required: true },
  hint: { type: String, default: '' },
  status: { type: String, default: '' },
})
</script>

<template>
  <div class="settings-panel">
    <h1 class="settings-panel__title">
      {{ title }}
      <span class="settings-panel__status text-muted" role="status">{{ status }}</span>
    </h1>
    <p v-if="hint" class="settings-panel__hint text-muted">{{ hint }}</p>
    <slot />
  </div>
</template>

<style scoped lang="scss">
.settings-panel {
  width: 100%;
  min-width: 0;
}

.settings-panel__title {
  font-size: 1.25rem;
  font-weight: 600;
  color: var(--color-primary-text);
  margin: 0 0 0.75rem;
}

.settings-panel__status {
  font-size: 0.75rem;
  font-weight: 400;
}

.settings-panel__hint {
  font-size: 0.9375rem;
  margin: -0.375rem 0 1rem;
}
</style>
