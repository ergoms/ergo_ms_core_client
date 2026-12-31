<script setup>
import { RefreshCw } from '@lucide/vue'
import FilterMenu from '@/components/FilterMenu.vue'
import SearchInput from '@/components/SearchInput.vue'
import HoverTooltip from '@/components/HoverTooltip.vue'
import IconActionButton from '@/components/IconActionButton.vue'

const filters = defineModel('filters', { type: Object, required: true })
defineProps({
  searchId: { type: String, required: true },
  query: { type: String, required: true },
  placeholder: { type: String, required: true },
  filterFields: { type: Array, required: true },
  filterLabel: { type: String, required: true },
  filterTooltip: { type: String, default: '' },
  refreshLabel: { type: String, required: true },
  loading: Boolean,
  refreshing: Boolean,
})
defineEmits(['search', 'refresh'])
</script>

<template>
  <div class="log-toolbar">
    <SearchInput
      :id="searchId"
      class="log-search-input"
      :model-value="query"
      layout="grow"
      :placeholder="placeholder"
      :show-icon="true"
      background="primary"
      focus-border="primary"
      @update:model-value="$emit('search', $event)"
    />
    <div class="log-filter-menu-wrap">
      <HoverTooltip :text="filterTooltip || filterLabel" wrap>
        <FilterMenu v-model="filters" class="log-filter-menu" :fields="filterFields" :trigger-label="filterLabel" apply-on-change />
      </HoverTooltip>
    </div>
    <div class="d-flex align-items-center gap-2 ms-auto">
      <IconActionButton
        :icon="RefreshCw"
        :icon-size="20"
        :text="refreshLabel"
        :disabled="loading"
        :loading="refreshing"
        @click="$emit('refresh')"
      />
      <slot />
    </div>
  </div>
</template>

<style scoped lang="scss">
.log-toolbar {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: nowrap;
  width: 100%;
  margin-bottom: 1rem;
  overflow: visible;

  @media (width < $ui-bp-md) {
    flex-wrap: wrap;
  }
}

.log-search-input {
  --search-input-font-size: 0.875rem;
}

.log-filter-menu-wrap {
  flex: 0 1 auto;
  min-width: 0;
  max-width: 100%;

  :deep(.filter-menu) {
    width: 100%;
    min-width: 0;
  }

  :deep(.hover-tooltip) {
    display: contents;
  }

  @media (width < $ui-bp-md) {
    flex: 1 1 auto;
  }
}

.log-filter-menu {
  width: auto;
  min-width: 0;

  --filter-menu-trigger-font-size: 0.875rem;
  --select-box-font-size: 0.875rem;
  --select-box-trigger-min-height: 38px;

  :deep(.filter-menu__trigger) {
    min-height: 38px;
    height: 38px;
    padding-top: 0;
    padding-bottom: 0;
  }
}
</style>
