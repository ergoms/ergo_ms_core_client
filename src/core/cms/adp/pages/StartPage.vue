<script setup>
import { useRouter } from 'vue-router'

import AuthLoginLink from '@/core/cms/adp/components/AuthLoginLink.vue'
import AuthPageShell from '@/core/cms/adp/components/AuthPageShell.vue'
import { useRegistrationSettings } from '@/core/cms/adp/js/useRegistrationSettings.js'
import { useAppI18n } from '@/i18n/useAppI18n.js'
import { prefetchRouteByName } from '@/js/utils/prefetchRoute.js'

const { showRegisterLink } = useRegistrationSettings()
const router = useRouter()
const { t } = useAppI18n()

function prefetchAuthRoute(name) {
  prefetchRouteByName(router, name)
}
</script>

<template>
  <AuthPageShell :title="t('auth.start.title')" :description="t('auth.start.subtitle')">
    <AuthLoginLink class="btn btn-primary w-100 py-3">
      <i class="bi bi-box-arrow-in-right me-2" aria-hidden="true" />
      {{ t('auth.login.submit') }}
    </AuthLoginLink>

    <div v-if="showRegisterLink" class="text-center mt-3">
      <span class="text-muted">{{ t('auth.login.noAccount') }}</span>
      <RouterLink
        :to="{ name: 'Register' }"
        class="text-decoration-none text-primary fw-semibold ms-1"
        @mouseenter="prefetchAuthRoute('Register')"
        @focusin="prefetchAuthRoute('Register')"
      >
        {{ t('auth.login.register') }}
      </RouterLink>
    </div>
  </AuthPageShell>
</template>
