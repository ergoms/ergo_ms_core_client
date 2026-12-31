<script setup>
import { computed } from 'vue'
import { Home, User, Bell, Search, ChevronRight, FileText, MoreVertical } from '@lucide/vue'
import { useAppI18n } from '@/i18n/useAppI18n.js'
import { useThemeEditor } from './useThemeEditor.js'
import ThemePreviewCard from './ThemePreviewCard.vue'

const { t } = useAppI18n()
const { previewMeta, previewVariables } = useThemeEditor()
const canvasTheme = computed(() => previewMeta.value.variant === 'dark' ? 'dark' : 'light')
const links = computed(() => [
  t('settings.themes.previewHome'),
  t('settings.themes.previewAbout'),
  t('settings.themes.previewContacts'),
])
const actions = computed(() => [
  { icon: Search, label: t('settings.themes.previewSearch') },
  { icon: Bell, label: t('settings.themes.previewNotifications') },
  { icon: User, label: t('settings.themes.previewProfile') },
])
const cards = computed(() => [
  {
    title: t('settings.themes.previewCard1'), text: t('settings.themes.previewCard1Text'),
    action: t('settings.themes.previewAction'),
  },
  {
    title: t('settings.themes.previewCard2'), text: t('settings.themes.previewCard2Text'),
    action: t('settings.themes.previewSecondaryBtn'), secondary: true,
  },
  { title: t('settings.themes.previewCard3'), text: t('settings.themes.previewCard3Text'), muted: true },
])
</script>

<template>
  <div class="theme-preview d-flex flex-column gap-3">
    <div class="theme-preview__meta d-flex flex-wrap align-items-center gap-2 small">
      <span>{{ t('settings.themes.previewVariant') }}</span>
      <strong>{{ previewMeta.variantLabel }}</strong>
    </div>

    <div class="content-card p-0 overflow-hidden" :data-bs-theme="canvasTheme">
      <div v-csp-style="previewVariables" class="theme-preview__canvas">
        <div class="preview-header d-flex flex-wrap align-items-center justify-content-between gap-3 px-4 py-3">
          <div class="d-flex flex-wrap align-items-center gap-3">
            <div class="preview-icon"><Home :size="24" /></div>
            <nav class="d-flex flex-wrap gap-3">
              <a v-for="link in links" :key="link" href="#" class="preview-nav-link" @click.prevent>{{ link }}</a>
            </nav>
          </div>
          <div class="d-flex align-items-center gap-2">
            <button
              v-for="action in actions"
              :key="action.label"
              type="button"
              class="preview-btn-icon p-2"
              :aria-label="action.label"
            >
              <component :is="action.icon" :size="20" />
            </button>
          </div>
        </div>

        <div class="preview-content p-4">
          <div class="row g-4 mb-4">
            <div v-for="card in cards" :key="card.title" class="col-12 col-md-6 col-lg-4">
              <ThemePreviewCard :title="card.title" :muted="card.muted">
                <p class="preview-muted">{{ card.text }}</p>
                <button
                  v-if="card.action"
                  type="button"
                  class="preview-btn"
                  :class="{ 'preview-btn--secondary': card.secondary }"
                >
                  {{ card.action }}
                </button>
              </ThemePreviewCard>
            </div>
          </div>
          <div class="row g-4 mb-4">
            <div class="col-12 col-lg-6">
              <ThemePreviewCard :title="t('settings.themes.previewForm')">
                <label class="form-label" for="preview-name">{{ t('settings.themes.previewName') }}</label>
                <input
                  id="preview-name"
                  type="text"
                  class="form-control preview-input mb-3"
                  :placeholder="t('settings.themes.previewNamePlaceholder')"
                />
                <button type="button" class="preview-btn">{{ t('settings.themes.previewSubmit') }}</button>
              </ThemePreviewCard>
            </div>
            <div class="col-12 col-lg-6">
              <ThemePreviewCard :title="t('settings.themes.previewList')" flush>
                <div class="py-2">
                  <div v-for="i in 4" :key="i" class="preview-list-item d-flex align-items-center gap-3 p-3">
                    <div class="preview-icon"><FileText :size="20" /></div>
                    <div class="flex-grow-1">
                      <div class="fw-medium">{{ t('settings.themes.previewListItem', { n: i }) }}</div>
                      <div class="preview-muted small">{{ t('settings.themes.previewListItemDesc') }}</div>
                    </div>
                    <ChevronRight class="preview-muted" :size="20" />
                  </div>
                </div>
              </ThemePreviewCard>
            </div>
          </div>
          <ThemePreviewCard :title="t('settings.themes.previewControls')">
            <div class="d-flex flex-wrap gap-3 align-items-center">
              <button type="button" class="preview-btn">{{ t('settings.themes.previewPrimaryBtn') }}</button>
              <button type="button" class="preview-btn preview-btn--secondary">
                {{ t('settings.themes.previewSecondaryBtn') }}
              </button>
              <button type="button" class="preview-btn-icon p-1" :aria-label="t('settings.themes.previewMore')">
                <MoreVertical :size="16" />
              </button>
            </div>
          </ThemePreviewCard>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss">
@import '@/core/cms/adp/admin/admin-page.scss';

.theme-preview__meta {
  color: var(--ui-text-muted);

  strong {
    color: var(--ui-text);
  }
}

.theme-preview__canvas {
  color: var(--color-primary-text);
  background: var(--color-background);
}

.preview-header {
  background: var(--color-header-background);
  border-bottom: 1px solid var(--color-border);
}

.preview-content {
  min-height: 600px;
}

.preview-icon {
  display: grid;
  place-items: center;
  flex-shrink: 0;
  width: 40px;
  height: 40px;
  border-radius: 0.5rem;
  background: var(--color-secondary-background);
  color: var(--color-accent);
}

.preview-nav-link {
  color: inherit;
  text-decoration: none;
  font-weight: 500;

  &:hover {
    color: var(--color-accent);
  }
}

.preview-btn,
.preview-btn-icon {
  border: none;
  border-radius: 0.375rem;
  font-weight: 500;
  cursor: pointer;
}

.preview-btn {
  padding: 0.5rem 1rem;
  background: var(--color-accent);
  color: var(--color-accent-text);

  &--secondary {
    border: 1px solid var(--color-border);
  }

  &:hover {
    opacity: 0.9;
  }
}

.preview-btn--secondary,
.preview-btn-icon {
  color: inherit;
  background: transparent;
}

.preview-list-item:not(:last-child) {
  border-bottom: 1px solid var(--color-border);
}

.preview-btn--secondary:hover,
.preview-btn-icon:hover,
.preview-list-item:hover {
  background: var(--color-hover-background);
}

.preview-input {
  background: var(--color-secondary-background);
  border-color: var(--color-border);
  color: var(--color-primary-text);
}

.preview-muted,
.preview-input::placeholder {
  color: var(--color-secondary-text);
}
</style>
