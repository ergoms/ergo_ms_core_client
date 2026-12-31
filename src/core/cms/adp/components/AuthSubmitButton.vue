<script setup>
defineProps({
  loading: Boolean,
  label: { type: String, required: true },
  loadingLabel: { type: String, required: true },
  icon: { type: String, default: '' },
})
</script>

<template>
  <button type="submit" class="btn btn-primary w-100 mb-3" :disabled="loading" :aria-busy="loading">
    <span v-if="loading" class="spinner-border spinner-border-sm me-2" aria-hidden="true"></span>
    <i v-else-if="icon" class="bi me-2" :class="icon" aria-hidden="true"></i>
    {{ loading ? loadingLabel : label }}
  </button>
</template>
