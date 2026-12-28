<script setup>
defineProps({ label: { type: String, required: true } })
</script>

<template>
  <button type="button" class="stretched-button" :aria-label="label" />
</template>

<style scoped>
/* Кнопка занимает карточку. Дополнительные действия остаются соседними элементами. */
.stretched-button {
  position: absolute;
  inset: 0;
  z-index: 1;
  background: transparent;
  border: 0;
  border-radius: inherit;
  padding: 0;
  cursor: pointer;
}

.stretched-button:focus-visible {
  outline: 2px solid var(--color-accent, var(--bs-primary));
  outline-offset: -2px;
}
</style>
