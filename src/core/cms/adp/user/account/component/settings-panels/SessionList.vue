<script setup>
import { computed, onMounted, onScopeDispose, ref } from 'vue'
import LoadingContentArea from '@/components/LoadingContentArea.vue'
import Pagination from '@/components/Pagination.vue'
import SettingsCard from '@/components/SettingsCard.vue'
import { profileService } from '@/core/cms/js/profileService.js'
import { useAppI18n } from '@/i18n/useAppI18n.js'
import { extractApiError } from '@/js/utils/apiErrorMessage.js'
import { useToast } from '@/js/utils/toast.js'
import SessionCard from './SessionCard.vue'

const props = defineProps({
  fetchDevices: { type: Function, required: true },
  revokeDevice: { type: Function, required: true },
  disabled: { type: Boolean, default: false },
})

const PAGE_SIZE = 5
const { t } = useAppI18n()
const toast = useToast()
const devices = ref([])
const loading = ref(true)
const revokingId = ref(null)
const busy = computed(() => loading.value || revokingId.value != null)
const currentPage = ref(1)
const totalPages = computed(() => Math.max(1, Math.ceil(devices.value.length / PAGE_SIZE)))
const rowsForPage = computed(() => {
  const start = (currentPage.value - 1) * PAGE_SIZE
  return devices.value.slice(start, start + PAGE_SIZE)
})

function setDevices(list) {
  devices.value = list
  currentPage.value = Math.min(currentPage.value, totalPages.value)
}

let disposed = false
onScopeDispose(() => { disposed = true })

async function reload() {
  loading.value = true
  try {
    const response = await props.fetchDevices()
    if (disposed) return
    const list = Array.isArray(response) ? response : []
    setDevices(list.map(device => profileService.formatDeviceData(device)).filter(Boolean))
  } catch (error) {
    if (disposed) return
    logError('Не удалось загрузить сессии', error)
    toast.error(t('settings.security.loadSessionsFailed'))
    setDevices([])
  } finally {
    loading.value = false
  }
}

async function revoke(id) {
  if (props.disabled || busy.value) return
  const device = devices.value.find(item => item.id === id)
  if (!device) return
  if (device.isCurrent) {
    toast.warning(t('settings.security.cannotRevokeCurrent'))
    return
  }

  revokingId.value = id
  try {
    await props.revokeDevice(id)
    if (disposed) return
    setDevices(devices.value.filter(item => item.id !== id))
    toast.success(t('settings.security.sessionRevoked'))
  } catch (error) {
    if (disposed) return
    logError('Не удалось отозвать сессию', error)
    toast.error(extractApiError(error, t('settings.security.revokeFailed')))
  } finally {
    revokingId.value = null
  }
}

onMounted(reload)
defineExpose({ reload, busy })
</script>

<template>
  <div class="session-list__header">
    <h2 class="session-list__caption">{{ t('settings.security.activeSessions') }}</h2>
    <slot name="actions" :count="devices.length" />
  </div>
  <SettingsCard>
    <LoadingContentArea :loading="loading" min-height="6rem">
      <div v-if="!devices.length" class="text-center text-muted small py-3 px-2">
        {{ t('settings.security.noSessions') }}
      </div>
      <div v-else>
        <SessionCard
          v-for="device in rowsForPage"
          :key="device.id"
          :device="device"
          :revoking="revokingId === device.id"
          :disabled="disabled || busy"
          @revoke="revoke"
        />
      </div>
      <Pagination
        v-model="currentPage"
        :total-pages="totalPages"
        :total-items="devices.length"
        :page-size="PAGE_SIZE"
        variant="simple"
        layout="toolbar"
        show-page-position
      />
    </LoadingContentArea>
  </SettingsCard>
  <p class="session-list__disclaimer text-muted small mt-2 mb-0">
    {{ t('settings.security.sessionsDisclaimer') }}
  </p>
</template>

<style scoped lang="scss">
.session-list__header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  margin-bottom: 0.375rem;
}

.session-list__caption {
  margin: 0;
  font-size: 0.6875rem;
  font-weight: 600;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: var(--color-secondary-text);
}

.session-list__disclaimer {
  font-size: 0.675rem;
  max-width: 36rem;
}
</style>
