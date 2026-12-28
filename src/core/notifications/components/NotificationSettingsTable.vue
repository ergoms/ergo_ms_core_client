<script setup>
import { computed } from 'vue'
import DataTable from '@/components/DataTable.vue'
import { useAppI18n } from '@/i18n/useAppI18n.js'
import { channelEditable, notificationChannels } from '../js/notificationPreferences.js'

const props = defineProps({
  events: { type: Array, required: true },
  sourceModule: { type: String, required: true },
  globalSwitches: { type: Object, required: true },
})

const emit = defineEmits(['toggle'])
const { t } = useAppI18n()
const channels = computed(() => notificationChannels(t))
const columns = computed(() => [
  { key: 'label', label: t('settings.notifications.receiveAbout') },
  ...channels.value.map(({ key, label }) => ({
    key, label, headerClass: 'text-center', cellClass: 'text-center',
  })),
])

function channelTitle(state, key) {
  if (state.locked) return t('settings.notifications.channelLocked')
  if (props.globalSwitches[key] === false) return t('settings.notifications.channelMuted')
  return ''
}
</script>

<template>
  <DataTable
    :items="events" :columns="columns" :get-item-key="item => item.event_key"
    :show-number-column="false" :aria-label="t('settings.notifications.tableAria')"
  >
    <template v-for="channel in channels" :key="channel.key" #[`cell-${channel.key}`]="{ item }">
      <input
        v-if="item.channels?.[channel.key]?.available"
        type="checkbox" class="form-check-input m-0"
        :class="{ 'opacity-100': item.channels[channel.key].locked }"
        :checked="item.channels[channel.key].locked || item.channels[channel.key].enabled"
        :disabled="!channelEditable(item.channels[channel.key], globalSwitches[channel.key])"
        :title="channelTitle(item.channels[channel.key], channel.key)"
        :aria-label="`${item.label} — ${channel.label}`"
        @change="emit('toggle', { sourceModule, eventKey: item.event_key, channel: channel.key, enabled: $event.target.checked })"
      />
      <span v-else class="text-muted" :title="t('settings.notifications.unavailable')">—</span>
    </template>
  </DataTable>
</template>
