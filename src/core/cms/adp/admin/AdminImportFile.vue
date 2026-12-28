<script setup>
import { FileSpreadsheet, XCircle } from '@lucide/vue'
import DropZone from '@/components/DropZone.vue'
import { formatFileSize } from '@/js/utils/file-helpers.js'

defineProps({
  file: { type: File, default: null },
  disabled: { type: Boolean, default: false },
  title: { type: String, required: true },
  hint: { type: String, required: true },
  removeLabel: { type: String, required: true },
  accept: { type: String, required: true },
})

const emit = defineEmits(['select', 'remove'])
</script>

<template>
  <div class="d-flex align-items-center gap-2">
    <DropZone
      class="import-file"
      :multiple="false"
      :compact="Boolean(file)"
      :disabled="disabled"
      :accept="accept"
      :title="file?.name || title"
      :hint="file ? formatFileSize(file.size) : hint"
      :aria-label="title"
      @files="emit('select', $event[0])"
    >
      <template v-if="file" #icon>
        <FileSpreadsheet :size="24" aria-hidden="true" />
      </template>
    </DropZone>
    <button
      v-if="file"
      type="button"
      class="ui-btn ui-btn--secondary"
      :aria-label="removeLabel"
      :disabled="disabled"
      @click="emit('remove')"
    >
      <XCircle :size="18" aria-hidden="true" />
    </button>
  </div>
</template>

<style scoped>
.import-file {
  flex: 1;
  min-width: 0;
  overflow-wrap: anywhere;
}
</style>
