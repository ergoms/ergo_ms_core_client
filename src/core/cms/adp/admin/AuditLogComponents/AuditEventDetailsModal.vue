<script setup>
import { computed } from 'vue'
import DataTable from '@/components/DataTable.vue'
import ModalCenter from '@/components/ModalCenter.vue'
import HoverTooltip from '@/components/HoverTooltip.vue'
import { formatDateTime } from '@/js/utils/timeUtils.js'
import { useAppI18n } from '@/i18n/useAppI18n.js'

defineProps({
  visible: { type: Boolean, default: false },
  event: { type: Object, default: null },
})

defineEmits(['close'])

const { t } = useAppI18n()

function formatValue(value) {
  if (value === null || value === undefined || value === '') return '—'
  if (typeof value === 'object') return JSON.stringify(value)
  return String(value)
}

const columns = computed(() => [
  { key: 'field', label: t('admin.audit.field'), value: item => item.label || item.field, cellClass: 'text-break' },
  { key: 'old', label: t('admin.audit.before'), value: item => formatValue(item.old), cellClass: 'text-danger text-break' },
  { key: 'new', label: t('admin.audit.after'), value: item => formatValue(item.new), cellClass: 'text-success text-break' },
])

function ipLocationTooltip(event) {
  const ip = (event?.ip_address || '').trim()
  if (!ip) return ''
  const location = (event?.ip_location || '').trim()
  return location || t('admin.audit.locationUnknown')
}
</script>

<template>
  <ModalCenter
    standalone
    modal-id="auditEventDetails"
    :title="event?.action_label || t('admin.audit.detailsTitle')"
    :visible="visible"
    size="lg"
    @close="$emit('close')"
  >
    <template v-if="event">
      <div class="audit-detail-meta">
        <div><span class="text-muted">{{ t('admin.audit.timeLabel') }}</span> {{ formatDateTime(event.created_at) }}</div>
        <div><span class="text-muted">{{ t('admin.audit.initiatorLabel') }}</span> {{ event.actor_label || '—' }}</div>
        <div v-if="event.entity_label">
          <span class="text-muted">{{ t('admin.audit.objectLabel') }}</span> {{ event.entity_label }}
        </div>
        <div v-if="event.ip_address" class="audit-detail-meta__ip">
          <span class="text-muted">IP:</span>
          <HoverTooltip :text="ipLocationTooltip(event)" wrap>
            <span class="audit-detail-ip">{{ event.ip_address }}</span>
          </HoverTooltip>
        </div>
      </div>

      <div v-if="event.changes?.length" class="audit-changes">
        <h6 class="audit-detail-heading">{{ t('admin.audit.changes') }}</h6>
        <DataTable :columns="columns" :items="event.changes" :show-number-column="false" table-class="table-sm" />
      </div>

      <div v-if="event.meta && Object.keys(event.meta).length" class="audit-meta">
        <h6 class="audit-detail-heading">{{ t('admin.audit.metadata') }}</h6>
        <pre class="audit-meta__pre">{{ JSON.stringify(event.meta, null, 2) }}</pre>
      </div>

      <p
        v-if="!(event.changes?.length) && !(event.meta && Object.keys(event.meta).length)"
        class="audit-detail-empty text-muted mb-0"
      >
        {{ t('admin.audit.noExtraDetails') }}
      </p>
    </template>

    <template #footer>
      <button type="button" class="ui-btn ui-btn--secondary" @click="$emit('close')">{{ t('common.close') }}</button>
    </template>
  </ModalCenter>
</template>

<style scoped lang="scss">
.audit-detail-meta {
  display: flex;
  flex-direction: column;
  gap: 0.375rem;
  margin-bottom: 1rem;
  font-size: 0.875rem;
  color: var(--color-primary-text);

  &__ip {
    display: inline-flex;
    align-items: center;
    gap: 0.375rem;
  }
}

.audit-detail-ip {
  cursor: help;
  text-decoration: underline dotted;
  text-underline-offset: 2px;
}

.audit-detail-heading {
  margin: 0 0 0.5rem;
  font-size: 0.75rem;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: var(--color-secondary-text);
}

.audit-changes {
  margin-bottom: 1rem;
}

.audit-meta {
  &__pre {
    margin: 0;
    padding: 0.75rem;
    background: var(--color-secondary-background);
    border: 1px solid var(--color-border);
    border-radius: 0.5rem;
    font-size: 0.8125rem;
    max-height: 260px;
    overflow: auto;
    color: var(--color-primary-text);
  }
}
</style>
