<script setup>
import { defineAsyncComponent, onMounted, onBeforeUnmount, watch } from 'vue'
import {
  confirmDialog, choiceDialog, externalLinkDialog,
  cancelConfirmDialog, cancelChoiceDialog, closeExternalLinkDialog,
} from '@/js/utils/confirm.js'
import { installExternalLinkGuard } from '@/js/utils/externalLinks.js'
import { externalLinkSettingsKey } from '@/js/utils/externalLinkPreferences.js'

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
const ExternalLinkDialog = lazyDialog(() => import('./ExternalLinkDialog.vue'), closeExternalLinkDialog)

let removeLinkGuard
onMounted(() => {
  removeLinkGuard = installExternalLinkGuard()
})
watch(externalLinkSettingsKey, () => closeExternalLinkDialog())
onBeforeUnmount(() => {
  removeLinkGuard?.()
  closeExternalLinkDialog()
})
</script>

<template>
  <ExternalLinkDialog
    v-if="externalLinkDialog"
    :hostname="externalLinkDialog.hostname"
    :can-remember="externalLinkDialog.canRemember"
    @confirm="closeExternalLinkDialog"
    @cancel="closeExternalLinkDialog()"
  />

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
