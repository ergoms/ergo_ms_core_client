<script setup>
import { computed } from 'vue'
import SelectBox from '@/components/SelectBox.vue'
import { useAppI18n } from '@/i18n/useAppI18n.js'

const { t } = useAppI18n()
const props = defineProps({
  roles: { type: Array, required: true },
  roleGroups: { type: Array, required: true },
})
const selectedRoles = defineModel('selectedRoles', { type: Array, required: true })
const selectedGroups = defineModel('selectedGroups', { type: Array, required: true })

const groupOptions = computed(() => props.roleGroups.map(({ id, name, parent_role_name: role }) => ({
  id, name: role ? name + ' (' + role + ')' : name,
})))
const multipleOptions = {
  includeAllOption: false,
  multiple: true,
  showCheckboxesWhenMultiple: true,
  multipleLabelFormat: 'count',
  castToNumber: true,
}
</script>

<template>
  <div class="mb-3">
    <SelectBox v-model="selectedRoles" :label="t('admin.menu.allowedRoles')" :options="roles" v-bind="multipleOptions" />
    <div class="form-text">{{ t('admin.menu.rolesHelpAlt') }}</div>
  </div>
  <div class="mb-3">
    <SelectBox v-model="selectedGroups" :label="t('admin.menu.allowedRoleGroups')" :options="groupOptions" v-bind="multipleOptions" />
  </div>
</template>
