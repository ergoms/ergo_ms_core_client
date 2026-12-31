<script setup>
import SiteWordmark from '@/components/SiteWordmark.vue'
import { useAppI18n } from '@/i18n/useAppI18n.js'
import AuthLoginLink from './AuthLoginLink.vue'

const { t } = useAppI18n()
defineProps({
  loading: Boolean,
  title: { type: String, default: '' },
  description: { type: String, default: '' },
  resetDisabled: Boolean,
  successMessage: { type: String, default: '' },
  redirectMessage: { type: String, default: '' },
  wide: {
    type: Boolean,
    default: false,
  },
  showBrand: {
    type: Boolean,
    default: true,
  },
})
</script>

<template>
  <div class="auth-page">
    <div class="auth-page__inner" :class="{ 'auth-page__inner--wide': wide }">
      <header v-if="showBrand" class="auth-page__brand">
        <h1 class="auth-page__site-name">
          <span class="visually-hidden">ERGO MS</span>
          <SiteWordmark class="auth-page__wordmark site-wordmark--centered" aria-hidden="true" />
        </h1>
      </header>

      <div class="auth-page__card">
        <div v-if="loading" class="text-center py-4">
          <div class="spinner-border text-primary" role="status">
            <span class="visually-hidden">{{ t('common.loading') }}</span>
          </div>
        </div>
        <template v-else>
          <div v-if="title" class="auth-page__header">
            <h1 class="auth-page__title">{{ title }}</h1>
            <p v-if="description" class="auth-page__description">{{ description }}</p>
          </div>
          <div v-if="resetDisabled" class="text-center">
            <div class="alert alert-warning auth-page__alert" role="alert">
              <i class="bi bi-info-circle-fill me-2" aria-hidden="true"></i>{{ t('auth.forgot.contactAdmin') }}
            </div>
            <AuthLoginLink class="btn btn-outline-primary" />
          </div>
          <div v-else-if="successMessage" class="text-center">
            <div class="alert alert-success" role="alert">
              <i class="bi bi-check-circle-fill me-2" aria-hidden="true"></i>{{ successMessage }}
            </div>
            <div class="spinner-border text-primary" role="status">
              <span class="visually-hidden">{{ t('common.loading') }}</span>
            </div>
            <p class="text-muted mt-2">{{ redirectMessage }}</p>
          </div>
          <slot v-else />
        </template>
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss">
.auth-page__wordmark {
  font-size: clamp(4.5rem, 10vw, 6rem);
  font-weight: 700;
  letter-spacing: 0.04em;
}
</style>
