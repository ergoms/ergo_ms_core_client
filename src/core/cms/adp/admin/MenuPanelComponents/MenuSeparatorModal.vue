<template>
  <ModalCenter standalone :visible="true" modal-id="menuSeparatorModal" :title="isEditing ? t('admin.menu.editSeparatorTitle') : t('admin.menu.addSeparatorTitle')" dialog-class="modal-lg" @closemodal="$emit('close')">
    <form @submit.prevent="handleSubmit">
      <div class="mb-3">
        <label class="form-label" :for="id + '-name'">{{ t('admin.menu.name') }} <span class="text-danger">*</span></label>
        <input :id="id + '-name'" v-model="form.name" type="text" class="form-control" required :placeholder="t('admin.menu.separatorNamePlaceholder')"/>
        <div class="form-text">{{ t('admin.menu.separatorHelp') }}</div>
      </div>

      <MenuAccessFields
        v-model:selected-roles="form.allowed_roles" v-model:selected-groups="form.allowed_role_groups"
        :roles="roles" :role-groups="roleGroups"
      />
    </form>
    <div class="d-flex justify-content-end gap-2 mt-3 pt-3 border-top">
      <button type="button" class="ui-btn ui-btn--secondary" @click="$emit('close')">{{ t('common.cancel') }}</button>
      <button type="button" class="ui-btn ui-btn--primary" @click="handleSubmit" :disabled="!isFormValid">
        {{ isEditing ? t('common.save') : t('common.create') }}
      </button>
    </div>
  </ModalCenter>
</template>

<script setup>
import { useAppI18n } from '@/i18n/useAppI18n.js'
import { ref, computed, useId, watch } from 'vue'
import ModalCenter from '@/components/ModalCenter.vue'
import MenuAccessFields from './MenuAccessFields.vue'
import { separatorDraft } from './menuDraft.js'

const id = useId()
const { t } = useAppI18n()


const props = defineProps({
  separator: {
    type: Object,
    default: null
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

const isEditing = computed(() => !!props.separator?.id)

const form = ref()
watch(() => props.separator, separator => {
  form.value = separatorDraft(separator)
}, { immediate: true })

const isFormValid = computed(() => {
  return !!form.value.name
})

function handleSubmit() {
  if (!isFormValid.value) return
  emit('save', { ...form.value })
}
</script>
