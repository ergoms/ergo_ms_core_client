<!--
  КОМПОНЕНТ ЭЛЕМЕНТА МЕНЮ
  
  Рекурсивный компонент для отображения элементов меню с поддержкой неограниченной вложенности.
  Поддерживает обычные Vue маршруты и группировку элементов.
  
  Props:
  - item: объект элемента меню
  - level: уровень вложенности (для отступов)
  - isHovering: состояние наведения на свернутое меню
  - openStates: объект с состояниями открытости групп
  
  События:
  - navigate: навигация для вложенных элементов без routeName
  - toggle-group: переключение состояния группы
-->

<script setup>
import StretchedButton from '@/components/StretchedButton.vue'
import { ChevronRight, Dot } from '@lucide/vue'
import { computed } from 'vue'
import LucideIcon from '@/components/LucideIcon.vue'
import { buildMenuItemGroupId } from './composables/useMenuNavigation.js'
import MenuPeekLabel from '@/components/menu/MenuPeekLabel.vue'
import MenuItemTrailingHost from '@/components/menu/MenuItemTrailingHost.vue'
import { useMenuEntry } from './composables/useMenuEntry.js'

const props = defineProps({
  item: { type: Object, required: true },
  level: { type: Number, default: 0 },
  isHovering: { type: Boolean, required: true },
  openStates: { type: Object, required: true }
})

const emit = defineEmits(['navigate', 'toggle-group'])
const groupId = computed(() => buildMenuItemGroupId(props.item, props.level))
const isOpen = computed(() => Boolean(props.openStates[groupId.value]))
const { children, isGroup, isActive, iconName, iconSizes, displayTitle, prefetch, handleClick } = useMenuEntry(
  () => props.item,
  { isOpen: () => isOpen.value, toggle: () => emit('toggle-group', groupId.value), navigate: item => emit('navigate', item) },
)
</script>

<template>
  <li class="menu-item" :class="{ 'menu-item--group': isGroup }">
    <div class="menu-item__content nav-btn" :class="{ 'menu-item--active': isActive }" :data-menu-level="level" @pointerenter="prefetch">
      <StretchedButton :label="displayTitle" :aria-expanded="isGroup ? isOpen : undefined"
        @focus="prefetch" @click="handleClick" />
      <div class="menu-item__label">
        <div class="menu-item__icon icon-flex">
          <LucideIcon v-if="iconName" :name="iconName" :size="iconSizes.item"/>
          <Dot v-else :size="iconSizes.item" />
        </div>
        <MenuPeekLabel :text="displayTitle" :visible="isHovering" :title="displayTitle" class="menu-item__name"/>
      </div>
      <div class="menu-item__trailing">
        <MenuItemTrailingHost :item="item" />
        <div v-if="isGroup" class="menu-item__chevron icon-flex text-smooth-animation" :class="{ hidden: !isHovering }">
          <ChevronRight :size="iconSizes.chevronNested" :class="{ rotated: isOpen }" />
        </div>
      </div>
    </div>
    <div v-if="isGroup" class="menu-item__children-wrap" :class="{ 'is-open': isOpen }">
      <ul class="menu-item__children">
        <MenuItem v-for="(child, index) in children" :key="index" :item="child" :level="level + 1" :isHovering="isHovering" :openStates="openStates" @navigate="$emit('navigate', $event)" @toggle-group="$emit('toggle-group', $event)"/>
      </ul>
    </div>
  </li>
</template>

<style lang="scss" scoped>
.menu-item {
  @include flex-column-gap(2px);
}

.menu-item__content {
  @include flex-row-gap(0, center, space-between);
  position: relative;
  cursor: pointer;
  color: var(--color-primary-text);
  text-decoration: none;
  padding: $padding-internal $padding-external;
  @for $level from 0 through 8 {
    &[data-menu-level='#{$level}'] {
      padding-left: #{20 + $level * 16}px;
    }
  }
  min-height: var(--menu-item-height, 36px);
  box-sizing: border-box;
  border-radius: $radius-small;
  transition:
    background-color $transition,
    color $transition;
  overflow: visible;
  
  &:not(.menu-item--active):hover {
    background-color: var(--color-secondary-background);
  }
}

.menu-item__label {
  @include flex-row-gap($padding-internal, center);
  flex: 1;
  min-width: 0; // Позволяет flex элементам сжиматься ниже их естественной ширины
}

.menu-item__icon {
  flex-shrink: 0;
  width: 20px;
  height: 20px;
  min-width: 20px;
}

.menu-item__name {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  flex: 1;
  min-width: 0;
  line-height: var(--menu-label-line-height, 1.25);
}

.menu-item__trailing {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  gap: 4px;
}

.menu-item__chevron svg {
  transition: transform 0.3s ease;
}

.rotated {
  transform: rotate(90deg);
}

// Активные состояния - точно такие же как в MenuGroup
.menu-item--active {
  background-color: var(--bs-primary-bg-subtle);
  color: var(--bs-primary);
  
  .menu-item__icon,
  .menu-item__name {
    color: var(--bs-primary);
  }
  
  &:hover {
    background-color: var(--bs-primary-border-subtle);
  }
}

.menu-item--group-active {
  background-color: var(--color-secondary-background);
  
  &:hover {
    background-color: var(--bs-primary-bg-subtle);
  }
}

// Дочерние элементы
.menu-item__children-wrap {
  display: grid;
  grid-template-rows: 0fr;
  opacity: 0;
  transition:
    grid-template-rows $transition,
    opacity $transition;

  &.is-open {
    grid-template-rows: 1fr;
    opacity: 1;
  }
}

.menu-item__children {
  overflow: hidden;
  min-height: 0;
  padding: 0;
  margin: 0;
  list-style: none;
}

// Анимация появления дочерних элементов
.menu-item__children-wrap:not(.is-open) .menu-item {
  opacity: 0;
  transform: translateY(-6px);
}

.menu-item__children-wrap.is-open .menu-item {
  opacity: 1;
  transform: translateY(0);
  transition:
    opacity 0.25s ease,
    transform 0.25s ease;

  @for $index from 0 through 24 {
    &:nth-child(#{$index + 1}) {
      transition-delay: #{$index * 30}ms;
    }
  }
}
</style>
