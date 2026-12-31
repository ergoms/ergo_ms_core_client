<!--
  КОМПОНЕНТ ГРУППЫ МЕНЮ
  
  Представляет отдельную секцию (группу) в боковом меню с возможностью
  содержать подразделы. Поддерживает различные типы навигации и 
  адаптивное отображение в зависимости от состояния родительского меню.
  
  Функциональность:
  - Отображение основного пункта меню с иконкой и названием
  - Сворачивание/разворачивание списка подразделов с анимацией
  - Поддержка многоуровневой вложенности через компонент MenuItem
  - Поддержка обычных Vue маршрутов (RouterLink навигация)
  - Адаптивное скрытие/показ элементов в зависимости от hover состояния
  - Активное состояние для текущей страницы/раздела
  - Плавные анимации появления подразделов с задержкой
  
  Props:
  - data: объект секции меню из menu-sections.js
  - isOpen: состояние открытости группы
  - isCollapsed: состояние сворачивания родительского меню
  - isHovering: состояние наведения на свернутое меню
  - nestedOpenStates: объект с состояниями открытости вложенных групп
  
  События:
  - toggle: переключение состояния группы
  - navigate: навигация для вложенных элементов без routeName
  - toggle-nested: переключение состояния вложенной группы
-->

<script setup>
import StretchedButton from '@/components/StretchedButton.vue'
import { ChevronRight, Dot } from '@lucide/vue'
import MenuItem from './MenuItem.vue'
import LucideIcon from '@/components/LucideIcon.vue'
import MenuPeekLabel from '@/components/menu/MenuPeekLabel.vue'
import MenuItemTrailingHost from '@/components/menu/MenuItemTrailingHost.vue'
import { useMenuEntry } from './composables/useMenuEntry.js'

const props = defineProps({
  data: { type: Object, required: true },
  isOpen: { type: Boolean, required: true },
  isCollapsed: { type: Boolean, required: true },
  isHovering: { type: Boolean, required: true },
  nestedOpenStates: { type: Object, default: () => ({}) },
})

const emit = defineEmits(['toggle', 'navigate', 'toggle-nested'])
const { children, isGroup, isActive, iconName, iconSizes, displayTitle, prefetch, handleClick } = useMenuEntry(
  () => props.data,
  { isOpen: () => props.isOpen, toggle: () => emit('toggle'), navigate: item => emit('navigate', item) },
)
</script>

<template>
  <li class="side-menu__group side-group">
    <div class="side-title nav-btn" :class="{ 'side-title--active': isActive }" @pointerenter="prefetch">
      <StretchedButton :label="displayTitle" :aria-expanded="isGroup ? isOpen : undefined"
        @focus="prefetch" @click="handleClick" />
      <div class="side-title__label">
        <div class="side-icon icon-flex">
          <LucideIcon v-if="iconName" :name="iconName" :size="iconSizes.item" />
          <Dot v-else :size="iconSizes.item" />
        </div>
        <MenuPeekLabel :text="displayTitle" :visible="isHovering" :title="displayTitle" class="side-title__name"/>
      </div>
      <div class="side-title__trailing">
        <MenuItemTrailingHost :item="data" />
        <div v-if="isGroup" class="nav-icon icon-flex text-smooth-animation" :class="{ hidden: !isHovering }">
          <ChevronRight :size="iconSizes.chevronGroup" :class="{ rotated: isOpen }" />
        </div>
      </div>
    </div>

    <div v-if="isGroup" class="side-group__list-wrap" :class="{ 'is-open': (isCollapsed || isHovering) && isOpen }">
      <ul class="side-group__list">
        <MenuItem v-for="(item, index) in children" :key="index" :item="item" :level="0" :isHovering="isHovering" :openStates="nestedOpenStates" v-csp-style="{ transitionDelay: `${index * 40}ms` }" @navigate="$emit('navigate', $event)" @toggle-group="$emit('toggle-nested', $event)"/>
      </ul>
    </div>
  </li>
</template>

<style lang="scss" scoped>
.side-group {
  @include flex-column-gap(2px);
}

.side-title,
.side-subtitle {
  @include flex-row-gap(0, center, space-between);
  position: relative;
  cursor: pointer;
  color: var(--color-primary-text);
  text-decoration: none;

  &__label {
    @include flex-row-gap($padding-internal, center);
    flex: 1;
    min-width: 0; // Позволяет flex элементам сжиматься ниже их естественной ширины
  }

  &__trailing {
    display: flex;
    flex-shrink: 0;
    align-items: center;
    gap: 4px;
  }
}

.side-title--active {
  color: var(--bs-primary);
  background-color: var(--bs-primary-bg-subtle);
}

.side-subtitle--active .nav-icon,
.side-subtitle--active .side-subtitle__name {
  color: var(--bs-primary);
  padding-left: 0.5rem;
}

.nav-btn {
  padding: $padding-internal $padding-external;
  min-height: var(--menu-item-height, 36px);
  box-sizing: border-box;
  border-radius: $radius-small;
  transition:
    background-color $transition,
    color $transition;
  overflow: visible;

  &:not(.side-title--active):hover {
    background-color: var(--color-secondary-background);
  }
  &.side-title--active:hover {
    background-color: var(--bs-primary-border-subtle);
  }
}

.side-subtitle--active {
  background-color: var(--bs-primary-bg-subtle);
  color: var(--bs-primary);
}

.side-title__name {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  flex: 1;
  min-width: 0;
  line-height: var(--menu-label-line-height, 1.25);
}

.side-icon {
  flex-shrink: 0;
  width: 20px;
  height: 20px;
  min-width: 20px;
}

.side-subtitle__name {
  white-space: nowrap;
  overflow: visible;
  text-overflow: unset;
  flex: 1;
}

.nav-icon svg {
  transition: transform 0.3s ease;
}
.rotated {
  transform: rotate(90deg);
}

.side-group__list-wrap {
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

.side-group__list {
  overflow: hidden;
  min-height: 0;
  margin: 0;
  padding: 0;
  list-style: none;
}

.side-group__list-wrap:not(.is-open) :deep(.menu-item) {
  opacity: 0;
  transform: translateY(-6px);
}

.side-group__list-wrap.is-open :deep(.menu-item) {
  opacity: 1;
  transform: translateY(0);
  transition:
    opacity 0.25s ease,
    transform 0.25s ease;
}
</style>
