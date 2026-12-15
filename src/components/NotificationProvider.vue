<script setup>
import { defineAsyncComponent } from 'vue'
import { confirmDialog, choiceDialog, cancelConfirmDialog, cancelChoiceDialog } from '@/js/utils/confirm.js'

function lazyDialog(loader, cancel) {
  return defineAsyncComponent({
    loader,
    onError(_error, _retry, fail) {
      // При сбое загрузки вызывающий код всё равно получит отказ.
      cancel()
      fail()
    },
  })
}

const ConfirmDialog = lazyDialog(() => import('./ConfirmDialog.vue'), cancelConfirmDialog)
const ChoiceDialog = lazyDialog(() => import('./ChoiceDialog.vue'), cancelChoiceDialog)
</script>

<template>
  <ConfirmDialog
    v-if="confirmDialog.show"
    :show="confirmDialog.show"
    :title="confirmDialog.title"
    :message="confirmDialog.message"
    :confirm-text="confirmDialog.confirmText"
    :cancel-text="confirmDialog.cancelText"
    :variant="confirmDialog.variant"
    :loading="confirmDialog.loading"
    :confirm-countdown-seconds="confirmDialog.confirmCountdownSeconds"
    :z-index="confirmDialog.zIndex"
    @confirm="confirmDialog.onConfirm"
    @cancel="confirmDialog.onCancel"
    @close="cancelConfirmDialog"
  />

  <ChoiceDialog
    v-if="choiceDialog.show"
    :show="choiceDialog.show"
    :title="choiceDialog.title"
    :message="choiceDialog.message"
    :choices="choiceDialog.choices"
    :loading="choiceDialog.loading"
    :z-index="choiceDialog.zIndex"
    @choice="choiceDialog.onChoice"
    @cancel="choiceDialog.onCancel"
    @close="cancelChoiceDialog"
  />
</template>
