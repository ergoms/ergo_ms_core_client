<script setup>
import { computed, onMounted, ref } from 'vue'
import { useAppI18n } from '@/i18n/useAppI18n.js'
import { handleApiError } from '@/js/utils/toast.js'
import FormField from '@/components/FormField.vue'
import SelectBox from '@/components/SelectBox.vue'
import ToggleSwitch from '@/components/ToggleSwitch.vue'
import AccessFormModal from '@/core/cms/adp/admin/AccessControlComponents/AccessFormModal.vue'
import {
  createModulePermission, getModuleCatalog, updateModulePermission,
} from '@/core/cms/adp/admin/js/adminAccessApi.js'
import { mapModuleCatalogSelectOptions, mapModulePermissionSelectOptions } from '@/core/cms/js/adminSelectOptions.js'

const props = defineProps({
  row: { type: Object, default: null },
  groups: { type: Array, required: true },
  defaultGroup: { type: Number, default: null },
})
const emit = defineEmits(['saved', 'close'])
const { t } = useAppI18n()
const editing = Boolean(props.row)
const saving = ref(false)
const attempted = ref(false)
const loading = ref(!editing)
const catalog = ref([])
const moduleName = ref(props.row?.module_name ?? '')
const key = ref(props.row?.permission_key ?? '')
const name = ref(props.row?.permission_name ?? '')
const group = ref(props.row?.role_group ?? props.defaultGroup)
const description = ref(props.row?.description ?? '')
const granted = ref(props.row?.is_granted ?? true)
const customKey = ref(false)
const modules = computed(() => mapModuleCatalogSelectOptions(catalog.value))
const permissions = computed(() =>
  catalog.value.find(item => item.module_name === moduleName.value)?.permissions ?? {},
)
const keys = computed(() => mapModulePermissionSelectOptions(permissions.value))
const fromCatalog = computed(() => !editing && !customKey.value && keys.value.length > 0)
const validGroup = computed(() => props.groups.some(item => item.id === group.value))

onMounted(async () => {
  if (editing) return
  try {
    const data = await getModuleCatalog()
    catalog.value = data?.modules ?? []
  } catch (error) {
    await handleApiError(error, t('admin.modulePermissions.loadError'))
  } finally {
    loading.value = false
  }
})

function resetKey(custom) {
  customKey.value = custom
  key.value = ''
  name.value = ''
}

function chooseKey(value) {
  key.value = value || ''
  name.value = permissions.value[key.value] || key.value
}

async function submit() {
  attempted.value = true
  if (saving.value || !moduleName.value || !key.value.trim() || !name.value.trim() || !validGroup.value) return
  saving.value = true
  try {
    const payload = {
      module_name: moduleName.value,
      permission_key: key.value.trim(),
      permission_name: name.value.trim(),
      description: description.value,
      role_group: group.value,
      is_granted: granted.value,
    }
    if (editing) await updateModulePermission(props.row.id, payload)
    else await createModulePermission(payload)
    emit('saved')
    emit('close')
  } catch (error) {
    await handleApiError(error)
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <AccessFormModal
    modal-id="modulePermission"
    :title="editing ? t('admin.modulePermissions.edit') : t('admin.modulePermissions.add')"
    :submit-label="editing ? t('common.save') : t('common.add')"
    :saving="saving"
    :disabled="loading || (!editing && !modules.length)"
    @submit="submit"
    @close="emit('close')"
  >
    <FormField
      label-for="permission-module"
      :label="t('admin.modulePermissions.module')"
      :error="attempted && !moduleName ? t('admin.modulePermissions.selectModuleRequired') : ''"
      required
    >
      <input v-if="editing" id="permission-module" :value="moduleName" class="form-control" readonly />
      <SelectBox
        v-else
        id="permission-module"
        v-model="moduleName"
        :options="modules"
        value-key="id"
        label-key="name"
        :all-label="loading ? t('common.loading') : t('admin.modulePermissions.selectModule')"
        :include-all-option="false"
        :disabled="loading"
        searchable
        @update:model-value="resetKey(false)"
      />
    </FormField>
    <FormField
      label-for="permission-key"
      :label="t('admin.modulePermissions.permissionKey')"
      :error="attempted && !key.trim() ? t('admin.modulePermissions.keyRequired') : ''"
      required
    >
      <SelectBox
        v-if="fromCatalog"
        id="permission-key"
        :model-value="key"
        :options="keys"
        value-key="id"
        label-key="name"
        :all-label="t('admin.modulePermissions.permissionKey')"
        :include-all-option="false"
        searchable
        @update:model-value="chooseKey"
      />
      <input
        v-else
        id="permission-key"
        v-model="key"
        class="form-control"
        :readonly="editing"
        :disabled="!moduleName"
        :placeholder="t('admin.modulePermissions.keyPlaceholder')"
      />
      <button v-if="keys.length" type="button" class="btn btn-link p-0 mt-1" @click="resetKey(!customKey)">
        {{ customKey ? t('admin.modulePermissions.chooseFromList') : t('admin.modulePermissions.enterNewKey') }}
      </button>
    </FormField>
    <FormField
      label-for="permission-name"
      :label="t('admin.modulePermissions.headersName')"
      :error="attempted && !name.trim() ? t('admin.modulePermissions.nameRequired') : ''"
      required
    >
      <input id="permission-name" v-model="name" class="form-control" :readonly="fromCatalog" :disabled="!moduleName" />
    </FormField>
    <FormField
      label-for="permission-group"
      :label="t('admin.modulePermissions.group')"
      :error="attempted && !validGroup ? t('admin.modulePermissions.selectGroupRequired') : ''"
      required
    >
      <SelectBox
        id="permission-group"
        v-model="group"
        :options="groups"
        value-key="id"
        label-key="name"
        :all-label="t('admin.modulePermissions.selectGroup')"
        :disabled="editing"
        searchable
        cast-to-number
      />
    </FormField>
    <FormField label-for="permission-description" :label="t('admin.modulePermissions.headersDesc')">
      <textarea id="permission-description" v-model="description" rows="2" class="form-control" />
    </FormField>
    <FormField label-for="permission-granted" :label="t('admin.modulePermissions.granted')" align="center" last>
      <ToggleSwitch id="permission-granted" v-model="granted" :aria-label="t('admin.modulePermissions.granted')" />
    </FormField>
  </AccessFormModal>
</template>
