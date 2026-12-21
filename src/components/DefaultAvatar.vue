<template>
  <span class="default-avatar" :class="{ 'default-avatar--clickable': clickable }" :data-tone="tone" v-csp-style="avatarStyle" :title="resolvedTitle">
    <span v-if="initials" class="default-avatar__initials">
      {{ initials }}
    </span>
    <User v-else :size="iconSize" />
  </span>
</template>

<script setup>
import { computed } from 'vue'
import { User } from '@lucide/vue'
import { useAppI18n } from '@/i18n/useAppI18n.js'
import { avatarColorIndex, formatAvatarInitials } from '@/js/userAvatar'

const { t } = useAppI18n()

const tones = ['blue', 'purple', 'teal', 'orange', 'pink']

const props = defineProps({
  size: {
    type: Number,
    default: 40
  },
  clickable: {
    type: Boolean,
    default: false
  },
  title: {
    type: String,
    default: undefined
  },
  firstName: {
    type: String,
    default: null
  },
  lastName: {
    type: String,
    default: null
  },
  colorKey: {
    type: String,
    default: null
  }
})

const resolvedTitle = computed(() => props.title ?? t('common.user'))

const initials = computed(() =>
  formatAvatarInitials({
    firstName: props.firstName,
    lastName: props.lastName,
    fullName: resolvedTitle.value,
  }),
)

const tone = computed(() =>
  tones[avatarColorIndex(props.colorKey || initials.value, tones.length)],
)

const avatarStyle = computed(() => ({
  width: `${props.size}px`,
  height: `${props.size}px`,
  fontSize: `${Math.round(props.size * 0.4)}px`,
}))

const iconSize = computed(() => Math.round(props.size * 0.5))
</script>

<style scoped lang="scss">
.default-avatar {
  --avatar-tone: var(--bs-blue);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  background-color: color-mix(in srgb, var(--avatar-tone) 15%, var(--ui-surface));
  color: color-mix(in srgb, var(--avatar-tone) 42%, var(--ui-text));
  user-select: none;
  box-sizing: border-box;
  flex-shrink: 0;

  &[data-tone='purple'] { --avatar-tone: var(--bs-purple); }
  &[data-tone='teal'] { --avatar-tone: var(--bs-teal); }
  &[data-tone='orange'] { --avatar-tone: var(--bs-orange); }
  &[data-tone='pink'] { --avatar-tone: var(--bs-pink); }

  html[data-ergo-contrast='more'] & {
    background-color: var(--ui-surface);
    color: var(--ui-text);
    box-shadow: inset 0 0 0 1px currentColor;
  }

  .user-avatar & {
    width: 100% !important;
    height: 100% !important;
  }

  &--clickable {
    cursor: pointer;
  }

  &__initials {
    font-family: var(--font-family-base);
    font-weight: 600;
    line-height: 1;
    letter-spacing: 0.02em;
  }
}
</style>
