<template>
  <ModalCenter standalone :visible="true" modal-id="menuItemModal" :title="isEditing ? t('admin.menu.editItemTitle') : t('admin.menu.addItemTitle')" dialog-class="modal-lg" @closemodal="$emit('close')">
    <form @submit.prevent="handleSubmit">
      <div class="mb-3">
        <label class="form-label" :for="id + '-name'">{{ t('admin.menu.name') }} <span class="text-danger">*</span></label>
        <input :id="id + '-name'" v-model="form.name" type="text" class="form-control" required :placeholder="t('admin.menu.namePlaceholder')"/>
      </div>

      <div class="mb-3">
        <label class="form-label" :for="id + '-itemType'">{{ t('admin.menu.itemType') }} <span class="text-danger">*</span></label>
        <SelectBox :id="id + '-itemType'" :model-value="form.item_type" :options="itemTypeOptions" value-key="id" label-key="name" :include-all-option="false" @update:model-value="v => form.item_type = v"/>
      </div>

      <div v-if="form.item_type === 'route'" class="mb-3">
        <label class="form-label" :for="id + '-routeName'">{{ t('admin.menu.routeName') }}</label>
        <SelectBox :id="id + '-routeName'" v-if="!useManualRouteInput" :model-value="form.route_name || null" :options="routeOptions" value-key="id" label-key="name" :include-all-option="true" :all-label="t('admin.menu.routeHintManual')" searchable :search-placeholder="t('admin.menu.searchRoute')" @update:model-value="v => form.route_name = v ?? ''"/>
        <input :id="id + '-routeName'" v-else v-model="form.route_name" type="text" class="form-control" :placeholder="t('admin.menu.routePlaceholder')"/>
        <div class="form-text" v-if="!useManualRouteInput"><span v-html="t('admin.menu.routeHintCyrillicHtml')"></span></div>
        <div class="form-text" v-else><span v-html="t('admin.menu.routeHintManualHtml')"></span></div>
        <div class="form-check mt-2">
          <input v-model="useManualRouteInput" type="checkbox" class="form-check-input" :id="id + '-useManualRouteInput'"/>
          <label class="form-check-label" :for="id + '-useManualRouteInput'">{{ t('admin.menu.manualRoute') }}</label>
        </div>
      </div>

      <div v-if="form.item_type === 'offcanvas'" class="mb-3">
        <label class="form-label" :for="id + '-pageId'">{{ t('admin.menu.pageId') }} <span class="text-danger">*</span></label>
        <input :id="id + '-pageId'" v-model="form.page" type="text" class="form-control" required :placeholder="t('admin.menu.pageIdPlaceholder')"/>
      </div>

      <div v-if="form.item_type === 'external'" class="mb-3">
        <label class="form-label" :for="id + '-externalUrl'">URL <span class="text-danger">*</span></label>
        <input :id="id + '-externalUrl'" v-model="form.external_url" type="url" class="form-control" required placeholder="https://ergoms.com"/>
      </div>

      <div class="mb-3">
        <label class="form-label" :for="id + '-icon'">{{ t('admin.menu.icon') }}</label>
        <SelectBox :id="id + '-icon'" :model-value="form.icon || null" :options="lucideIconOptions" searchable :search-placeholder="t('admin.menu.searchIcons')" :include-all-option="true" :all-label="t('admin.menu.noIcon')" :virtualized="true" :item-height="36" :overscan="8" @update:model-value="v => form.icon = v ?? ''">
          <template #option="{ value, label }">
            <span class="d-inline-flex align-items-center gap-2">
              <LucideIcon v-if="value" :name="value" :size="18"/>
              <span>{{ label }}</span>
            </span>
          </template>
          <template #selected="{ label }">
            <span class="d-inline-flex align-items-center gap-2">
              <LucideIcon v-if="form.icon" :name="form.icon" :size="20"/>
              <span>{{ label }}</span>
            </span>
          </template>
        </SelectBox>
        <div class="form-text">{{ t('admin.menu.iconHelp') }} <a href="https://lucide.dev/icons/" target="_blank" rel="noopener noreferrer" class="text-decoration-none">Lucide</a></div>
      </div>

      <div class="mb-3">
        <label class="form-label" :for="id + '-parent'">{{ t('admin.menu.parent') }}</label>
        <SelectBox :id="id + '-parent'" :model-value="form.parent" :options="filteredParentOptions" value-key="id" label-key="name" depth-key="depth" :option-indent-per-level="0" :include-all-option="false" :all-label="t('admin.menu.noParent')" @update:model-value="v => form.parent = v"/>
      </div>

      <div class="mb-3">
        <div class="form-check">
          <input v-model="form.is_active" type="checkbox" class="form-check-input" :id="id + '-isActive'"/>
          <label class="form-check-label" :for="id + '-isActive'">{{ t('admin.menu.active') }}</label>
        </div>
      </div>

      <MenuAccessFields
        v-model:selected-roles="form.allowed_roles" v-model:selected-groups="form.allowed_role_groups"
        :roles="roles" :role-groups="roleGroups"
      />
    </form>

    <div class="d-flex justify-content-end gap-2 mt-3 pt-3 border-top">
      <button type="button" class="ui-btn ui-btn--secondary" @click="$emit('close')">{{ t('admin.menu.cancel') }}</button>
      <button type="button" class="ui-btn ui-btn--primary" @click="handleSubmit" :disabled="!isFormValid">
        {{ isEditing ? t('admin.menu.save') : t('admin.menu.create') }}
      </button>
    </div>
  </ModalCenter>
</template>

<script setup>
import { useAppI18n } from '@/i18n/useAppI18n.js'
import { ref, computed, useId, watch, onMounted } from 'vue'
import { getAvailableRouteOptions } from '@/modules/index.js'
import { getLucideIconNames } from '@/js/lucideIconLoader.js'
import LucideIcon from '@/components/LucideIcon.vue'
import ModalCenter from '@/components/ModalCenter.vue'
import SelectBox from '@/components/SelectBox.vue'
import MenuAccessFields from './MenuAccessFields.vue'
import { menuItemDraft } from './menuDraft.js'

const id = useId()
const { t } = useAppI18n()

const lucideIconOptions = ref([])

onMounted(async () => {
  const [names, opts] = await Promise.all([
    getLucideIconNames(),
    getAvailableRouteOptions(),
  ])
  lucideIconOptions.value = names.map((name) => ({ id: name, name }))
  routeOptions.value = opts
})

const itemTypeOptions = computed(() => [
  { id: 'route', name: t('admin.menu.typeRoute') },
  { id: 'offcanvas', name: t('admin.menu.typeOffcanvas') },
  { id: 'external', name: t('admin.menu.typeExternal') }
])

const props = defineProps({
  item: {
    type: Object,
    default: null
  },
  /** Родитель нового пункта. В редактировании не используется. */
  initialParent: {
    default: null,
  },
  parentOptions: {
    type: Array,
    default: () => []
  },
  roles: {
    type: Array,
    default: () => []
  },
  roleGroups: {
    type: Array,
    default: () => []
  }
})

const emit = defineEmits(['save', 'close'])

const routeOptions = ref([])
const useManualRouteInput = ref(false)

const isEditing = computed(() => !!props.item?.id)

const form = ref()
watch(() => [props.item, props.initialParent], ([item, parent]) => {
  form.value = menuItemDraft(item, parent)
}, { immediate: true })

const filteredParentOptions = computed(() => {
  if (!props.item?.id) {
    return props.parentOptions
  }
  return props.parentOptions.filter(opt => opt.id !== props.item.id)
})

const isFormValid = computed(() => {
  if (!form.value.name) return false
  
  if (form.value.item_type === 'offcanvas' && !form.value.page) {
    return false
  }
  
  if (form.value.item_type === 'external' && !form.value.external_url) {
    return false
  }
  
  return true
})

function handleSubmit() {
  if (!isFormValid.value) return
  
  emit('save', { ...form.value })
}
</script>
