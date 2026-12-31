<script setup>
import { computed, useId } from 'vue'
import { useRoute, useRouter } from 'vue-router'

const props = defineProps({
  tabs: { type: Array, required: true },
  label: { type: String, required: true },
  queryForTab: { type: Function, required: true },
})

const route = useRoute()
const router = useRouter()
const id = useId()
const activeTab = computed(() => props.tabs.find(tab => tab.id === route.query.tab)?.id ?? props.tabs[0].id)
const panelAttrs = computed(() => ({
  id: id + '-panel',
  role: 'tabpanel',
  'aria-labelledby': id + '-' + activeTab.value,
}))

function selectTab(tabId) {
  if (tabId === activeTab.value) return
  router.replace({ path: route.path, query: props.queryForTab(tabId, route.query) })
}

function focusTab(index) {
  const count = props.tabs.length
  const tab = props.tabs[(index + count) % count]
  document.getElementById(id + '-' + tab.id)?.focus()
}
</script>

<template>
  <ul class="nav nav-tabs admin-page-tabs" role="tablist" :aria-label="label">
    <li v-for="(tab, index) in tabs" :key="tab.id" class="nav-item" role="presentation">
      <button
        :id="id + '-' + tab.id"
        type="button"
        class="nav-link"
        :class="{ active: activeTab === tab.id }"
        role="tab"
        :aria-controls="panelAttrs.id"
        :aria-selected="activeTab === tab.id"
        :tabindex="activeTab === tab.id ? 0 : -1"
        @mouseenter="tab.load()"
        @focus="tab.load()"
        @keydown.left.prevent="focusTab(index - 1)"
        @keydown.right.prevent="focusTab(index + 1)"
        @keydown.home.prevent="focusTab(0)"
        @keydown.end.prevent="focusTab(tabs.length - 1)"
        @click="selectTab(tab.id)"
      >
        {{ tab.label }}
      </button>
    </li>
  </ul>
  <slot :active-tab="activeTab" :panel-attrs="panelAttrs" />
</template>

<style scoped lang="scss">
.admin-page-tabs {
  display: flex;
  flex-wrap: nowrap;
  border-bottom: 1px solid var(--color-border);
  overflow-x: auto;
  overflow-y: hidden;
  -webkit-overflow-scrolling: touch;
  scrollbar-width: none;

  &::-webkit-scrollbar {
    display: none;
  }

  .nav-item {
    flex: 0 0 auto;
  }

  .nav-link {
    color: var(--color-secondary-text);
    border: none;
    border-bottom: 2px solid transparent;
    border-radius: 0;
    padding: 0.5rem 1rem;
    font-size: 0.9rem;
    font-weight: 500;
    background: transparent;
    white-space: nowrap;

    &:hover {
      color: var(--color-primary-text);
      border-bottom-color: var(--color-border);
    }

    &.active {
      color: var(--color-accent);
      border-bottom-color: var(--color-accent);
      background: transparent;
    }
  }

  @media (width < $ui-bp-sm) {
    .nav-link {
      padding: 0.5rem 0.75rem;
      font-size: 0.8125rem;
    }
  }
}
</style>
