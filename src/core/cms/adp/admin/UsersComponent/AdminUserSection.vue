<script setup>
defineProps({
  title: { type: String, required: true },
  danger: { type: Boolean, default: false },
})
</script>

<template>
  <section class="admin-user-section" :class="{ 'admin-user-section--danger': danger }">
    <h2 class="admin-user-section__title">{{ title }}</h2>
    <slot />
  </section>
</template>

<style scoped lang="scss">
.admin-user-section__title {
  margin: 1.25rem 0 0.75rem;
  font-size: 1rem;
  font-weight: 600;
  color: var(--color-primary-text);
}

.admin-user-section--danger {
  .admin-user-section__title {
    color: var(--ui-danger);
  }

  :deep(.settings-card) {
    border-color: color-mix(in srgb, var(--ui-danger) 35%, transparent);
  }
}
</style>
