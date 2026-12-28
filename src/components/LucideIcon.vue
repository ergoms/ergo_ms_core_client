<script setup>
/**
 * Единый рендер динамической Lucide-иконки по каноническому имени (PascalCase).
 * Модули и декларации (меню, apps, settings) передают строку — не Vue-компонент.
 */
import { computed, shallowRef, watch } from 'vue'
import { lucideSize } from '@/js/lucideShared.js'
import { LUCIDE_STROKE_WIDTH } from '@/config/coreIconNames.js'
import { getLucideIconAsync, normalizeLucideIconName } from '@/js/lucideIconLoader.js'

const props = defineProps({
  name: {
    type: String,
    default: '',
  },
  size: {
    type: [Number, String],
    default: 20,
  },
  strokeWidth: {
    type: [Number, String],
    default: LUCIDE_STROKE_WIDTH,
  },
  iconClass: {
    type: [String, Object, Array],
    default: '',
  },
})

const IconComponent = shallowRef(null)

const iconSize = computed(() => lucideSize(props.size))

watch(
  () => props.name,
  async (name, _, onCleanup) => {
    let stale = false
    onCleanup(() => { stale = true })
    const key = normalizeLucideIconName(name)
    const component = key ? await getLucideIconAsync(key) : null
    if (!stale) IconComponent.value = component
  },
  { immediate: true },
)
</script>

<template>
  <span
    v-if="IconComponent"
    class="icon-flex lucide-icon-host"
    :data-icon-size="iconSize.pixels"
    v-csp-style="iconSize.style"
  >
    <component
      :is="IconComponent"
      :size="size"
      :stroke-width="strokeWidth"
      :class="iconClass"
    />
  </span>
</template>

<style scoped lang="scss">
@use './lucide-icon';
</style>
