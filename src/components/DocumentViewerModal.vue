<template>
  <ModalCenter
    standalone
    :modal-id="modalId"
    :visible="visible"
    :title="modalTitle"
    :size="wide ? 'wide' : 'fullscreen'"
    :scrollable="wide"
    :centered="wide"
    :custom-class="wide ? 'document-viewer-modal--wide' : 'document-viewer-modal'"
    body-class="d-flex flex-column overflow-hidden p-0"
    @close="emit('close')"
  >
    <DocumentViewerLegend
      v-if="visible && (highlight || additionalHighlights.length)"
      :current-label="legendCurrent || t('components.documentViewer.legendCurrent')"
      :other-label="legendOther || t('components.documentViewer.legendOther')"
    />
    <LoadingContentArea
      v-if="visible && loading"
      loading
      class="flex-grow-1"
      :loading-text="t('components.documentViewer.loading')"
    />
    <p v-else-if="visible && loadFailed" class="p-3 text-center" role="alert">
      {{ t('components.documentViewer.loadError') }}
    </p>
    <DocumentViewer
      v-else-if="visible"
      :src="src"
      :filename="filename"
      :highlight="highlight"
      :additional-highlights="additionalHighlights"
      :initial-page="initialPage"
    />
  </ModalCenter>
</template>

<script setup>
import { computed, defineAsyncComponent } from 'vue'
import LoadingContentArea from '@/components/LoadingContentArea.vue'
import ModalCenter from '@/components/ModalCenter.vue'
import { useAppI18n } from '@/i18n/useAppI18n.js'
import DocumentViewerLegend from '@/components/DocumentViewerLegend.vue'

const DocumentViewer = defineAsyncComponent(() => import('@/components/DocumentViewer.vue'))

const props = defineProps({
  wide: { type: Boolean, default: false },
  visible: {
    type: Boolean,
    default: false,
  },
  loading: { type: Boolean, default: false },
  loadFailed: { type: Boolean, default: false },
  src: {
    type: String,
    default: '',
  },
  filename: {
    type: String,
    default: '',
  },
  title: {
    type: String,
    default: '',
  },
  highlight: {
    type: String,
    default: '',
  },
  additionalHighlights: { type: Array, default: () => [] },
  initialPage: { type: Number, default: 0 },
  legendCurrent: {
    type: String,
    default: '',
  },
  legendOther: {
    type: String,
    default: '',
  },
  modalId: {
    type: String,
    default: 'documentViewer',
  },
})

const emit = defineEmits(['close'])
const { t } = useAppI18n()

// Свой заголовок вызывающего главнее; без него в шапке видно, какой файл открыт.
const modalTitle = computed(() => {
  if (props.title) return props.title
  const name = String(props.filename || '').trim()
  return name ? t('components.documentViewer.titleWithFile', { name }) : t('components.documentViewer.title')
})
</script>

<style lang="scss">
// Окно общего просмотра оставляет небольшие отступы от краёв экрана.
.document-viewer-modal {
  .mc-standalone__dialog,
  .mc-standalone__dialog:not(.modal-dialog-scrollable),
  .modal-dialog {
    width: calc(100% - 1.5rem) !important;
    max-width: calc(100% - 1.5rem) !important;
    height: min(96dvh, calc(100% - 1.5rem)) !important;
    max-height: 96dvh !important;
    margin: 0.75rem auto !important;
  }

  .modal-content,
  .mc-standalone__dialog:not(.modal-dialog-scrollable) .modal-content {
    display: flex;
    flex-direction: column;
    height: 100% !important;
    max-height: 96dvh !important;
  }

  .modal-body,
  .mc-standalone__dialog:not(.modal-dialog-scrollable) .modal-body {
    display: flex;
    flex: 1 1 auto !important;
    flex-direction: column;
    min-height: 0;
    height: auto !important;
    max-height: none !important;
    overflow: hidden !important;
  }
}

:is(.document-viewer-modal, .document-viewer-modal--wide) .document-viewer {
  flex: 1 1 auto;
  min-height: 0;
  border: 0;
  border-radius: 0;
}
</style>
