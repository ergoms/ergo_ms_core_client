<script setup>
import { computed, ref } from 'vue'
import { Plus, Settings, Trash2 } from '@lucide/vue'
import DataTable from '@/components/DataTable.vue'
import IconActionButton from '@/components/IconActionButton.vue'
import LoadingContentArea from '@/components/LoadingContentArea.vue'
import SearchInput from '@/components/SearchInput.vue'
import { useBreakpoint } from '@/composables/useBreakpoint.js'
import { notifyAccessChanged } from '@/core/cms/adp/admin/js/notifyAccessChanged.js'
import { confirmAccessDeletion } from '@/core/cms/adp/admin/js/confirmAccessDeletion.js'

const props = defineProps({
  form: { type: [Object, Function], required: true },
  formProps: { type: Object, required: true },
  columns: { type: Array, required: true },
  rows: { type: Array, required: true },
  loading: Boolean,
  search: { type: String, required: true },
  searchId: { type: String, required: true },
  placeholder: { type: String, required: true },
  addLabel: { type: String, required: true },
  editLabel: { type: String, required: true },
  deleteLabel: { type: String, required: true },
  emptyText: { type: String, required: true },
  currentPage: { type: Number, required: true },
  pageSize: { type: Number, required: true },
  total: { type: Number, default: null },
  remove: { type: Function, required: true },
  canDelete: { type: Function, default: () => true },
})
const emit = defineEmits(['search', 'page', 'changed'])
const { isSmUp } = useBreakpoint()
const actionSize = computed(() => isSmUp.value ? 'sm' : 'lg')
const deleting = ref(null)
const editor = ref(null)

function refresh() {
  notifyAccessChanged()
  emit('changed')
}

async function removeRow(row) {
  if (deleting.value !== null || !props.canDelete(row)) return
  deleting.value = row.id
  try {
    if (await confirmAccessDeletion(row.name, () => props.remove(row.id))) {
      refresh()
    }
  } finally {
    deleting.value = null
  }
}
</script>

<template>
  <div class="content-card">
    <div class="access-toolbar" :class="{ 'access-toolbar--filtered': $slots.filters }">
      <SearchInput
        :id="searchId"
        :model-value="search"
        :placeholder="placeholder"
        layout="grow"
        show-icon
        @update:model-value="emit('search', $event)"
      />
      <slot name="filters" />
      <button class="ui-btn ui-btn--primary" type="button" :disabled="loading" @click="editor = { row: null }">
        <Plus :size="16" aria-hidden="true" />
        {{ addLabel }}
      </button>
    </div>

    <LoadingContentArea :loading="loading">
      <DataTable
        :columns="columns"
        :items="rows"
        :show-number-column="false"
        enable-pagination
        :items-per-page="pageSize"
        :total-items="total"
        :current-page="currentPage"
        :empty-text="emptyText"
        @update:current-page="emit('page', $event)"
      >
        <template v-for="(_, slot) in $slots" #[slot]="scope">
          <slot :name="slot" v-bind="scope" />
        </template>
        <template #cell-actions="{ item }">
          <div class="d-flex justify-content-end gap-1">
            <IconActionButton
              :icon="Settings"
              :text="editLabel"
              :aria-label="`${editLabel} ${item.name}`"
              :size="actionSize"
              :disabled="loading || deleting !== null"
              @click="editor = { row: item }"
            />
            <IconActionButton
              :icon="Trash2"
              :text="deleteLabel"
              :aria-label="`${deleteLabel} ${item.name}`"
              variant="danger"
              :size="actionSize"
              :disabled="loading || deleting !== null || !canDelete(item)"
              :loading="deleting === item.id"
              @click="removeRow(item)"
            />
          </div>
        </template>
      </DataTable>
    </LoadingContentArea>
  </div>
  <component
    :is="form"
    v-if="editor"
    v-bind="formProps"
    :row="editor.row"
    @saved="refresh"
    @close="editor = null"
  />
</template>

<style scoped lang="scss">
@use '../admin-content-card';

.access-toolbar {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  gap: 0.75rem;

  &--filtered {
    grid-template-columns: minmax(0, 1fr) minmax(10rem, 18rem) auto;

    @media (width < $ui-bp-md) {
      grid-template-columns: minmax(0, 1fr);
    }
  }

  @media (width < $ui-bp-sm) {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
