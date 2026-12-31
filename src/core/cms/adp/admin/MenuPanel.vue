<script setup>
import { ref, defineAsyncComponent } from 'vue'
import { LayersPlus, SeparatorHorizontal, Settings } from '@lucide/vue'
import { useAppI18n } from '@/i18n/useAppI18n.js'
import { useToast } from '@/js/utils/toast.js'
import IconActionButton from '@/components/IconActionButton.vue'
import LoadingContentArea from '@/components/LoadingContentArea.vue'
import UnsavedChangesToast from '@/components/UnsavedChangesToast.vue'
import MenuRestoreButton from './MenuPanelComponents/MenuRestoreButton.vue'
import { useMenuEditor } from './MenuPanelComponents/useMenuEditor.js'
import { loadExpandAllGroups } from './MenuPanelComponents/expandAllGroupsStorage.js'

const MenuItemModal = defineAsyncComponent(() => import('./MenuPanelComponents/MenuItemModal.vue'))
const MenuSeparatorModal = defineAsyncComponent(() => import('./MenuPanelComponents/MenuSeparatorModal.vue'))
const MenuSettingsModal = defineAsyncComponent(() => import('./MenuPanelComponents/MenuSettingsModal.vue'))
const DraggableMenuList = defineAsyncComponent(() => import('./MenuPanelComponents/DraggableMenuList.vue'))

const { t } = useAppI18n()
const toast = useToast()
const showSettingsModal = ref(false)
const expandAllGroups = ref(loadExpandAllGroups())
const {
  menuItems, separators, roles, roleGroups, parentOptions, isLoading, isRestoring, busy, editor, deletion,
  deletePrompt, open, saveRecord, setVisibility, askDelete, remove, restore,
  hasChanges, saveOrder, cancelOrder, reorder,
} = useMenuEditor()

function handleSettingsSave(newValue) {
  expandAllGroups.value = newValue
  toast.success(t('admin.menu.settingsSaved'))
}
</script>

<template>
  <div class="menu-panel">
    <div class="mb-4">
      <div class="menu-panel__title-row">
        <h1 class="menu-panel__title">{{ t('admin.menu.pageTitle') }}</h1>
        <IconActionButton
          :icon="Settings" :icon-size="20" :text="t('admin.menu.pageSettings')"
          @click="showSettingsModal = true"
        />
      </div>
      <p class="text-muted mb-0">{{ t('admin.menu.pageSubtitle') }}</p>
    </div>

    <div class="menu-panel__actions d-flex gap-3 mb-4 flex-wrap">
      <button type="button" class="ui-btn ui-btn--secondary" :disabled="busy || !!deletion" @click="open('item')">
        <LayersPlus :size="16" aria-hidden="true" />
        <span>{{ t('admin.menu.addItem') }}</span>
      </button>
      <button type="button" class="ui-btn ui-btn--secondary" :disabled="busy || !!deletion" @click="open('separator')">
        <SeparatorHorizontal :size="16" aria-hidden="true" />
        <span>{{ t('admin.menu.addSeparator') }}</span>
      </button>
      <MenuRestoreButton
        class="ui-btn--secondary" :disabled="busy || !!deletion" :restoring="isRestoring" @click="restore"
      />
    </div>

    <UnsavedChangesToast
      v-if="deletePrompt" visible :saving="busy"
      :title="deletePrompt.title" :description="deletePrompt.description"
      :cancel-label="t('admin.menu.cancel')" :save-label="t('admin.menu.delete')" :saving-label="t('admin.menu.deleting')"
      @save="remove" @cancel="deletion = null"
    />
    <UnsavedChangesToast
      v-else :visible="hasChanges" :saving="busy"
      :title="t('admin.menu.unsavedOrderTitle')" :description="t('admin.menu.unsavedOrderDesc')"
      :cancel-label="t('admin.menu.discard')" @save="saveOrder" @cancel="cancelOrder"
    />

    <div class="menu-panel__items" :inert="busy">
      <LoadingContentArea :loading="isLoading" :loading-text="t('admin.menu.loading')">
        <div
          v-if="!menuItems.length && !separators.length && !deletion"
          class="alert alert-info d-flex flex-column flex-md-row align-items-md-center justify-content-between gap-3"
        >
          <span>{{ t('admin.menu.empty') }}</span>
          <MenuRestoreButton class="ui-btn--primary" :disabled="busy" :restoring="isRestoring" @click="restore" />
        </div>
        <DraggableMenuList
          v-else :items="menuItems" :separators="separators" :expand-all-groups="expandAllGroups" :drag-disabled="!!deletion"
          @edit="open('item', $event)" @delete="askDelete('item', $event)" @add="open('item', null, $event.id)"
          @reorder="reorder" @toggle-visibility="setVisibility('item', $event.id, $event.is_active)"
          @edit-separator="open('separator', $event)" @delete-separator="askDelete('separator', $event)"
          @toggle-visibility-separator="setVisibility('separator', $event.id, !$event.is_active)"
        />
      </LoadingContentArea>
    </div>

    <MenuItemModal
      v-if="editor?.kind === 'item'" :item="editor.record" :initial-parent="editor.parent"
      :parent-options="parentOptions" :roles="roles" :role-groups="roleGroups"
      @save="saveRecord" @close="editor = null"
    />
    <MenuSeparatorModal
      v-if="editor?.kind === 'separator'" :separator="editor.record" :roles="roles" :role-groups="roleGroups"
      @save="saveRecord" @close="editor = null"
    />
    <MenuSettingsModal
      v-if="showSettingsModal" :show="showSettingsModal"
      @close="showSettingsModal = false" @save="handleSettingsSave"
    />
  </div>
</template>

<style lang="scss" scoped>
@import './admin-page.scss';

.menu-panel {
  &__title-row {
    display: flex;
    align-items: center;
    gap: 0.35rem;
    margin-bottom: 0.75rem;
  }

  &__title {
    margin: 0;
    font-size: 1.5rem;
    font-weight: 600;
    line-height: 1.25;
    color: var(--color-primary-text);
  }

  &__items {
    background: var(--color-secondary-background);
    border-radius: 0.5rem;
  }

  @media (width < $ui-bp-md) {
    &__actions {
      flex-direction: column;

      .ui-btn {
        width: 100%;
      }
    }
  }
}
</style>
