<script setup>
import { computed, ref, watch } from 'vue'
import { ChevronRight } from '@lucide/vue'
import FormField from '@/components/FormField.vue'
import SelectBox from '@/components/SelectBox.vue'
import { useAppI18n } from '@/i18n/useAppI18n.js'
import { handleApiError } from '@/js/utils/toast.js'
import {
  getPolicyTypeOptions, getPolicyActionOptions, getPolicyTargetTypeOptions,
  mapRoleSelectOptions, mapRoleGroupSelectOptions,
} from '@/core/cms/js/adminSelectOptions.js'
import AccessFormModal from '@/core/cms/adp/admin/AccessControlComponents/AccessFormModal.vue'
import { createPolicy, updatePolicy } from '@/core/cms/adp/admin/js/adminAccessApi.js'
import { buildDefaultPolicyName } from '@/core/cms/adp/admin/js/policyNameUtils.js'
import { buildPolicyPayloads, createPolicyBatch, defaultUserRoleId, parsePolicyPriority } from '@/core/cms/adp/admin/js/policyDraft.js'
import PolicyActionToggle from '@/core/cms/adp/admin/PermissionsComponents/PolicyActionToggle.vue'
import PolicyResourcePathField from '@/core/cms/adp/admin/PermissionsComponents/PolicyResourcePathField.vue'

const props = defineProps({
  row: { type: Object, default: null },
  catalog: { type: Object, required: true },
})
const emit = defineEmits(['close', 'saved'])
const { t } = useAppI18n()
const editing = Boolean(props.row)
const modalId = editing ? 'policyEdit' : 'policyAdd'
const saving = ref(false)
const attempted = ref(false)
const partialResult = ref('')
const advanced = ref(editing && Boolean(props.row.name || props.row.priority))

const action = ref(editing ? props.row.action || '' : 'deny')
const type = ref(editing ? props.row.policy_type || '' : ['url', 'api'])
const types = computed(() => editing ? [type.value] : type.value)
const typeOptions = computed(() => getPolicyTypeOptions())
const validPolicy = computed(() =>
  getPolicyActionOptions().some(option => option.id === action.value)
  && types.value.length > 0
  && types.value.every(value => typeOptions.value.some(option => option.id === value)),
)

const targetTypeOptions = computed(() => getPolicyTargetTypeOptions())
const targetType = ref(props.row?.role_group != null ? 'role_group' : 'role')
const isGroup = computed(() => targetType.value === 'role_group')
const targets = computed(() => isGroup.value ? props.catalog.roleGroups : props.catalog.roles)
const targetOptions = computed(() => isGroup.value
  ? mapRoleGroupSelectOptions(targets.value)
  : mapRoleSelectOptions(targets.value))
const targetId = ref(editing
  ? props.row.role_group ?? props.row.role ?? null
  : defaultUserRoleId(props.catalog.roles))
const target = computed(() => targets.value.find(item => item.id === targetId.value))

watch(targetType, () => {
  targetId.value = !editing && !isGroup.value ? defaultUserRoleId(props.catalog.roles) : null
})

const resourcePath = ref(props.row?.resource_path ?? '')
const isPattern = ref(editing ? Boolean(props.row.is_pattern) : true)
const resources = ref([])
const paths = computed(() => editing
  ? [{ path: resourcePath.value, policy_type: type.value, is_pattern: isPattern.value }]
  : resources.value)
const validPaths = computed(() => paths.value.length > 0
  && paths.value.every(item => item.path.trim() && types.value.includes(item.policy_type)))
const catalogMode = computed(() => editing && type.value === 'api' ? 'api' : 'url')
watch(type, () => {
  if (!editing) return
  resourcePath.value = ''
  isPattern.value = false
})

const priority = ref(props.row?.priority ?? 0)
const parsedPriority = computed(() => parsePolicyPriority(priority.value))
const customName = ref(props.row?.name ?? null)
function suggest(resource) {
  return buildDefaultPolicyName({
    resourcePath: resource.path,
    pages: props.catalog[resource.policy_type]?.pages,
    targetType: targetType.value,
    role: isGroup.value ? null : target.value,
    roleGroup: isGroup.value ? target.value : null,
  })
}

const name = computed({
  get: () => customName.value ?? (paths.value.length ? suggest(paths.value[0]) : ''),
  set: value => { customName.value = value },
})
const submitLabel = computed(() => {
  if (editing) return t('common.save')
  return paths.value.length > 1 ? t('admin.policies.addMany', { count: paths.value.length }) : t('common.add')
})

async function submit() {
  if (saving.value) return
  attempted.value = true
  if (parsedPriority.value === null) advanced.value = true
  if (!validPolicy.value || !validPaths.value || !target.value || parsedPriority.value === null) return

  const payloads = buildPolicyPayloads({
    resources: paths.value,
    action: action.value,
    priority: parsedPriority.value,
    targetType: targetType.value,
    targetId: targetId.value,
    name: customName.value,
    suggest,
  })

  saving.value = true
  try {
    if (editing) {
      await updatePolicy(props.row.id, payloads[0])
      emit('saved')
    } else {
      const { failed, created, error } = await createPolicyBatch(payloads, createPolicy)
      if (created) emit('saved')
      if (failed.length) {
        if (created) {
          resources.value = failed.map(index => resources.value[index])
          if (failed.length === 1 && customName.value?.trim()) {
            customName.value = payloads[failed[0]].name
          }
          partialResult.value = t('admin.policies.partialCreate', { created, total: payloads.length })
        }
        throw error
      }
    }
    emit('close')
  } catch (error) {
    await handleApiError(error, editing ? t('admin.policies.updateFailed') : t('admin.policies.createFailed'))
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <AccessFormModal
    :modal-id="modalId"
    :title="editing ? t('admin.policies.editTitle') : t('admin.policies.addTitle')"
    :submit-label="submitLabel"
    :saving="saving"
    :disabled="editing && !validPolicy"
    size="xl"
    @submit="submit"
    @close="emit('close')"
  >
    <FormField :label="t('admin.policies.action')" required align="center">
      <PolicyActionToggle v-model="action" />
    </FormField>
    <FormField
      :label="t('admin.policies.type')"
      :label-for="`${modalId}-type`"
      :error="(editing || attempted) && !validPolicy ? t('admin.policies.invalidPolicy') : ''"
      required
    >
      <SelectBox
        :id="`${modalId}-type`"
        v-model="type"
        :options="typeOptions"
        :class="{ 'is-invalid': (editing || attempted) && !validPolicy }"
        value-key="id"
        label-key="name"
        :multiple="!editing"
        show-checkboxes-when-multiple
        :include-all-option="false"
      />
    </FormField>

    <div class="p-3 border-bottom">
      <div v-if="partialResult" class="alert alert-warning" role="status">{{ partialResult }}</div>
      <PolicyResourcePathField
        :key="catalogMode"
        v-model:resource-path="resourcePath"
        v-model:resources="resources"
        v-model:is-pattern="isPattern"
        v-bind="catalog[catalogMode]"
        :multiple="!editing"
        :policy-types="types"
        :catalog-mode="catalogMode"
        :api-pages="catalog.api.pages"
        :api-module-page-groups="catalog.api.modulePageGroups"
        :api-module-catalog="catalog.api.moduleCatalog"
        :invalid="attempted && !validPaths"
      />
    </div>

    <FormField :label="t('admin.policies.applyTo')" :label-for="`${modalId}-target-type`" required>
      <SelectBox
        :id="`${modalId}-target-type`"
        v-model="targetType"
        :options="targetTypeOptions"
        value-key="id"
        label-key="name"
        :include-all-option="false"
      />
    </FormField>
    <FormField
      :label="isGroup ? t('admin.policies.targetGroup') : t('admin.policies.targetRole')"
      :label-for="`${modalId}-target`"
      :error="attempted && !target ? t('admin.policies.targetRequired') : ''"
      required
    >
      <SelectBox
        :id="`${modalId}-target`"
        :key="targetType"
        v-model="targetId"
        :options="targetOptions"
        :class="{ 'is-invalid': attempted && !target }"
        value-key="id"
        label-key="name"
        :all-label="isGroup ? t('admin.policies.selectGroup') : t('admin.policies.selectRole')"
        cast-to-number
      />
    </FormField>
    <button
      type="button"
      class="ui-btn ui-btn--secondary m-3"
      :aria-expanded="advanced"
      :aria-controls="modalId + '-advanced'"
      @click="advanced = !advanced"
    >
      <ChevronRight :class="{ 'advanced-open': advanced }" :size="16" aria-hidden="true" />
      {{ advanced ? t('admin.policies.hideAdvanced') : t('admin.policies.showAdvanced') }}
    </button>
    <div v-show="advanced" :id="modalId + '-advanced'">
      <FormField
        :label="t('admin.policies.nameLabel')"
        :label-for="`${modalId}-name`"
        :hint="paths.length > 1 ? t('admin.policies.bulkNameHelp') : ''"
      >
        <input :id="`${modalId}-name`" v-model="name" class="form-control" :placeholder="t('admin.policies.namePlaceholder')" />
      </FormField>
      <FormField
        :label="t('admin.policies.priority')"
        :label-for="`${modalId}-priority`"
        :hint="t('admin.policies.priorityHelp')"
        :error="attempted && parsedPriority === null ? t('admin.policies.invalidPriority') : ''"
        last
      >
        <input :id="`${modalId}-priority`" v-model="priority" type="number" step="1" class="form-control" />
      </FormField>
    </div>
  </AccessFormModal>
</template>

<style scoped>
.advanced-open {
  transform: rotate(90deg);
}
</style>
