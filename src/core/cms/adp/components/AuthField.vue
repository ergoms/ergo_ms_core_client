<script setup>
import { ref } from 'vue'

defineOptions({ inheritAttrs: false })
defineProps({
  id: { type: String, required: true },
  label: { type: String, required: true },
  icon: { type: String, default: '' },
  error: { type: String, default: '' },
  hint: { type: String, default: '' },
  placeholder: { type: String, default: '' },
})

const value = defineModel({ type: String, required: true })
const input = ref(null)
defineExpose({ focus: () => input.value?.focus() })
</script>

<template>
  <div class="mb-3 text-start" v-auto-animate>
    <div class="form-floating">
      <input
        :id="id"
        ref="input"
        v-model="value"
        class="form-control"
        :class="{ 'is-invalid': error }"
        :placeholder="placeholder || label"
        :aria-invalid="Boolean(error)"
        :aria-describedby="error ? id + '-error' : hint ? id + '-hint' : undefined"
        v-bind="$attrs"
      />
      <label :for="id">
        <i v-if="icon" class="bi me-2" :class="icon" aria-hidden="true"></i>{{ label }}
      </label>
    </div>
    <div v-if="error" :id="id + '-error'" class="invalid-feedback d-block" role="alert">{{ error }}</div>
    <div v-else-if="hint" :id="id + '-hint'" class="form-text auth-page__field-hint">{{ hint }}</div>
  </div>
</template>
