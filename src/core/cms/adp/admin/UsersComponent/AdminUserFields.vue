<script setup>
import { computed } from 'vue'
import FormCard from '@/components/FormCard.vue'
import FormField from '@/components/FormField.vue'
import SelectBox from '@/components/SelectBox.vue'
import UserProfileFields from '@/core/cms/adp/user/account/component/settings-panels/UserProfileFields.vue'
import { mapRoleSelectOptions, mapRoleGroupSelectOptions } from '@/core/cms/js/adminSelectOptions.js'
import { useAppI18n } from '@/i18n/useAppI18n.js'
import AdminUserSection from './AdminUserSection.vue'

const profile = defineModel('profile', { type: Object, required: true })
const roleId = defineModel('roleId', { type: Number, default: null })
const groupIds = defineModel('groupIds', { type: Array, required: true })
const props = defineProps({
  creating: { type: Boolean, default: false },
  fields: { type: Array, required: true },
  roles: { type: Array, required: true },
  roleGroups: { type: Array, required: true },
  errors: { type: Object, required: true },
})

const { t } = useAppI18n()
const idPrefix = computed(() => props.creating ? 'admin-create' : 'admin-user')
const roleOptions = computed(() => mapRoleSelectOptions(props.roles))
const groupOptions = computed(() => mapRoleGroupSelectOptions(props.roleGroups))
</script>

<template>
  <AdminUserSection :title="t('admin.users.profile')">
    <FormCard>
      <UserProfileFields v-model:form-data="profile" :fields="fields" :errors="errors" :id-prefix="idPrefix" />
    </FormCard>
    <slot name="after-profile" />
  </AdminUserSection>

  <AdminUserSection :title="t('admin.users.roleAndGroups')">
    <FormCard>
      <FormField
        :label="t('admin.users.role')"
        :label-for="`${idPrefix}-role`"
        :hint="creating ? t('admin.users.roleEmptyHint') : t('admin.users.roleHelp')"
      >
        <SelectBox
          :id="`${idPrefix}-role`"
          v-model="roleId"
          :options="roleOptions"
          value-key="id"
          label-key="name"
          :all-label="creating ? t('admin.users.roleUserDefault') : t('admin.users.noRole')"
          cast-to-number
        />
      </FormField>
      <FormField
        :label="t('admin.users.groups')"
        :label-for="`${idPrefix}-groups`"
        :hint="t('admin.users.groupsHint')"
        last
      >
        <SelectBox
          :id="`${idPrefix}-groups`"
          v-model="groupIds"
          :options="groupOptions"
          value-key="id"
          label-key="name"
          :include-all-option="false"
          multiple
          show-checkboxes-when-multiple
          multiple-label-format="count"
          cast-to-number
          :disabled="!roleId"
        />
      </FormField>
    </FormCard>
  </AdminUserSection>
</template>
