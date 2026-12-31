<script setup>
import { useRouter } from 'vue-router'
import { useAppI18n } from '@/i18n/useAppI18n.js'
import { prefetchRouteByName } from '@/js/utils/prefetchRoute.js'

const { t } = useAppI18n()
const router = useRouter()
const prefetch = () => prefetchRouteByName(router, 'Login')
</script>

<template>
  <RouterLink :to="{ name: 'Login' }" @mouseenter="prefetch" @focusin="prefetch">
    <slot>
      <i class="bi bi-arrow-left me-2" aria-hidden="true"></i>{{ t('auth.forgot.backToLogin') }}
    </slot>
  </RouterLink>
</template>
