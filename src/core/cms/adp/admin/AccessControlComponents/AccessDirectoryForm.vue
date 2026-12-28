<script setup>
import { computed, onMounted, ref } from 'vue'
import FormField from '@/components/FormField.vue'
import SelectBox from '@/components/SelectBox.vue'
import ToggleSwitch from '@/components/ToggleSwitch.vue'
import { useAppI18n } from '@/i18n/useAppI18n.js'
import { handleApiError, useToast } from '@/js/utils/toast.js'
import { mapRoleSelectOptions } from '@/core/cms/js/adminSelectOptions.js'
import { createRole, updateRole, getRoles, createRoleGroup, updateRoleGroup } from '@/core/cms/adp/admin/js/adminAccessApi.js'
import AccessFormModal from '@/core/cms/adp/admin/AccessControlComponents/AccessFormModal.vue'

const props = defineProps({
  kind: { type: String, required: true },
  row: { type: Object, default: null },
})
const emit = defineEmits(['close', 'saved'])
const { t } = useAppI18n()
const toast = useToast()
const label = key => t(`admin.${props.kind}.${key}`)
const isGroup = props.kind === 'groups'
const editing = Boolean(props.row)
const systemRole = !isGroup && props.row?.is_system === true
const modalId = (isGroup ? 'group' : 'role') + (editing ? 'Edit' : 'Add')
const name = ref(props.row?.name ?? '')
const description = ref(props.row?.description ?? '')
const active = ref(props.row?.is_active ?? true)
const parentId = ref(props.row?.parent_role ?? null)
const saving = ref(false)
const attempted = ref(false)
const roles = ref([])
const loading = ref(isGroup)
const loadFailed = ref(false)
const options = computed(() => mapRoleSelectOptions(roles.value))
const validParent = computed(() => !isGroup || roles.value.some(role => role.id === parentId.value))
const invalidName = computed(() => attempted.value && !name.value.trim())
const roleError = computed(() => {
  if (loading.value) return ''
  if (loadFailed.value) return t('admin.groups.loadRolesError')
  if (!roles.value.length) return t('admin.groups.noRoles')
  return attempted.value && !validParent.value ? t('admin.groups.parentRequired') : ''
})

onMounted(async () => {
  if (!isGroup) return
  try {
    roles.value = (await getRoles()).filter(role => !role.is_system)
  } catch (error) {
    loadFailed.value = true
    logError('getRoles', error)
  } finally {
    loading.value = false
  }
})

async function submit() {
  attempted.value = true
  if (saving.value || invalidName.value || !validParent.value) return
  saving.value = true
  try {
    const payload = { description: description.value }
    if (!systemRole) payload.name = name.value.trim()
    if (isGroup) {
      payload.parent_role = parentId.value
      payload.is_active = active.value
    } else if (!editing) {
      // При изменении role_type сервер пересчитывает признак системной роли.
      payload.role_type = 'user'
    }

    const create = isGroup ? createRoleGroup : createRole
    const update = isGroup ? updateRoleGroup : updateRole
    if (editing) await update(props.row.id, payload)
    else await create(payload)
    toast.success(isGroup ? label(editing ? 'updated' : 'created') : t('common.saved'))
    emit('saved')
    emit('close')
  } catch (error) {
    await handleApiError(error, label(editing ? 'updateFailed' : 'createFailed'))
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <AccessFormModal
    :modal-id="modalId"
    :title="label(editing ? 'editTitle' : 'addTitle')"
    :submit-label="editing ? t('common.save') : t('common.add')"
    :saving="saving"
    :disabled="isGroup && !options.length"
    @submit="submit"
    @close="emit('close')"
  >
    <FormField
      :label="label('headers.name')"
      :label-for="`${modalId}-name`"
      :hint="systemRole ? t('admin.roles.systemNameHint') : ''"
      :error="invalidName ? label('nameRequired') : ''"
      required
    >
      <input
        :id="`${modalId}-name`"
        v-model="name"
        :readonly="systemRole"
        type="text"
        class="form-control"
        :class="{ 'is-invalid': invalidName }"
        :aria-invalid="invalidName"
        :placeholder="label('namePlaceholder')"
        required
      />
    </FormField>
    <FormField v-if="isGroup" :label="t('admin.groups.parentRole')" :label-for="`${modalId}-parent`" :error="roleError" required>
      <SelectBox
        :id="`${modalId}-parent`"
        v-model="parentId"
        :options="options"
        :class="{ 'is-invalid': roleError }"
        value-key="id"
        label-key="name"
        :all-label="loading ? t('common.loading') : t('admin.groups.selectRole')"
        cast-to-number
        :disabled="!options.length"
      />
    </FormField>
    <FormField :label="label('headers.description')" :label-for="`${modalId}-description`" :last="!isGroup">
      <textarea
        :id="`${modalId}-description`"
        v-model="description"
        class="form-control"
        rows="3"
        :placeholder="label('descriptionPlaceholder')"
      />
    </FormField>
    <FormField v-if="isGroup" :label="t('admin.groups.activeLabel')" :label-for="`${modalId}-active`" align="center" last>
      <ToggleSwitch :id="`${modalId}-active`" v-model="active" :aria-label="t('admin.groups.activeLabel')" />
    </FormField>
  </AccessFormModal>
</template>
