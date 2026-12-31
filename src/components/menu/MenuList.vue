<script setup>
import { onMounted, onBeforeUnmount, provide, ref, watch, nextTick, computed } from 'vue'
import { ChevronLeft, Minus } from '@lucide/vue'
import { useRouter, useRoute } from 'vue-router'
import { useUserStore } from '@/core/cms/js/userStore.js'
import { useAppI18n } from '@/i18n/useAppI18n.js'
import SiteWordmark from '@/components/SiteWordmark.vue'
import { resolveSidebarBrand } from '@/integrations/sidebarBrand.js'
import { useSidebarMenu } from './composables/useSidebarMenu.js'
import { useMenuLayout } from './composables/useMenuLayout.js'
import MenuGroup from '@/components/menu/MenuGroup.vue'
import MenuToolbar from '@/components/menu/MenuToolbar.vue'
import MenuPeekLabel from '@/components/menu/MenuPeekLabel.vue'

import { useMenuWidth } from './composables/useMenuWidth'
import { useMenuNavigation } from './composables/useMenuNavigation'
import { useMenuIconSizes, MENU_ICON_SIZES_KEY } from './composables/useMenuIconSizes'
import { MENU_PEEK_STATE_KEY } from './composables/useMenuPeekState.js'
import { navigateMenuItem } from './composables/safeMenuNavigate.js'
import { isOffcanvasSidebarOpen } from '@/js/useOffcanvasSidebarStore.js'

const props = defineProps({ isVisible: Boolean })
const emit = defineEmits(['left-padding', 'menu-right-edge', 'menu-state-change', 'layout-sync-transition'])
const router = useRouter()
const route = useRoute()
const userStore = useUserStore()
const { t, locale } = useAppI18n()
const menuScrollRef = ref(null)
const isMenuScrolled = ref(false)
const allowMenuTransitions = ref(false)
const { menuIconSizes } = useMenuIconSizes()
provide(MENU_ICON_SIZES_KEY, menuIconSizes)

const {
  menuRef, isCollapsed, isHovering, isCollapsedLabelsHidden, isLayoutTransitionActive,
  isVisibilityTransitionActive, isWordmarkHiding, toggleMenu, handleMouseEnter,
  onMenuPointerLeave, onMenuFocusOut, setToolbarDropdownActive, onMenuTransitionEnd, scheduleLayoutOffsetSync,
} = useMenuLayout(props, emit, () => menuWidth.value, () => initializeMenuWidth())

const showMenuLabels = computed(() => !isCollapsedLabelsHidden.value)
const isCollapsedSettled = computed(() => isCollapsedLabelsHidden.value && !isLayoutTransitionActive.value)
const showCompactWordmark = computed(() => isCollapsedLabelsHidden.value && !isWordmarkHiding.value)
const activeSidebarBrand = computed(() => resolveSidebarBrand({ route, compact: showCompactWordmark.value }))
const sidebarBrandTo = computed(() => activeSidebarBrand.value?.to ?? { name: 'AppHome' })
const sidebarBrandMeasureText = computed(() => activeSidebarBrand.value?.measureText || null)
provide(MENU_PEEK_STATE_KEY, computed(() => ({
  collapsed: isCollapsed.value,
  peekActive: isCollapsed.value && isHovering.value,
  layoutSync: isLayoutTransitionActive.value,
})))

const { menuSections, getSeparator, shouldShowSeparator, isMenuReady, initialize } = useSidebarMenu(
  userStore,
  () => {
    initializeMenuWidth()
    scheduleLayoutOffsetSync()
  },
)
const { menuWidth, initializeMenuWidth, updateMenuWidth } = useMenuWidth({
  menuSections, userStore, getSeparator, shouldShowSeparator, isCollapsed,
  brandMeasureText: sidebarBrandMeasureText,
  onChange(collapsed, width) {
    emit('menu-state-change', collapsed, width)
    if (!collapsed) scheduleLayoutOffsetSync()
  },
})
if (isMenuReady.value) initializeMenuWidth()

const { getMenuGroupKey, openGroupKey, nestedOpenStates, toggleGroup, toggleNestedGroup } = useMenuNavigation(menuSections)
const handleNavigate = item => navigateMenuItem(router, item)

function onMenuScroll() {
  isMenuScrolled.value = (menuScrollRef.value?.scrollTop || 0) > 0
}

function onWindowResize() {
  updateMenuWidth()
  scheduleLayoutOffsetSync()
}

watch([menuSections, sidebarBrandMeasureText, () => userStore.fullName, locale], () => {
  if (allowMenuTransitions.value) updateMenuWidth()
})
watch(menuSections, onMenuScroll, { flush: 'post' })

let frame
let disposed = false
onMounted(async () => {
  await initialize()
  if (disposed) return
  initializeMenuWidth()
  scheduleLayoutOffsetSync()
  await nextTick()
  if (disposed) return
  onMenuScroll()
  window.addEventListener('resize', onWindowResize)
  // Сначала показываем меню с рассчитанной шириной, затем разрешаем переходы.
  frame = requestAnimationFrame(() => {
    frame = requestAnimationFrame(() => {
      allowMenuTransitions.value = true
      updateMenuWidth()
    })
  })
})

onBeforeUnmount(() => {
  disposed = true
  cancelAnimationFrame(frame)
  window.removeEventListener('resize', onWindowResize)
})
</script>

<template>
  <aside
    ref="menuRef"
    class="side-menu card p-0"
    role="navigation"
    :aria-label="t('menu.sidebar.ariaLabel')"
    :class="{ collapsed: isCollapsed, hovering: isHovering, 'side-menu--collapsed-settled': isCollapsedSettled, 'side-menu--labels-hidden': isCollapsedLabelsHidden, 'is-hidden': !isVisible, 'side-menu--bootstrapping': !allowMenuTransitions, 'side-menu--offcanvas-open': isOffcanvasSidebarOpen, 'side-menu--visibility-transition': isVisibilityTransitionActive, 'side-menu--layout-transition': isLayoutTransitionActive || isCollapsed, 'wordmark-hiding': isWordmarkHiding }"
    v-csp-style="{ '--menu-width': `${menuWidth}px`, '--menu-item-height': `${menuIconSizes.item + 16}px`, '--menu-icon-inset': `calc((100% - ${menuIconSizes.item}px) / 2)`, '--menu-avatar-inset': 'calc((100% - 40px) / 2)' }"
    @transitionend="onMenuTransitionEnd"
    @pointerleave="onMenuPointerLeave"
    @focusout="onMenuFocusOut"
  >
    <div class="side-menu__header side-header">
      <div class="side-header__brand-row">
        <RouterLink :to="sidebarBrandTo" class="side-menu__logo">
          <div class="side-header__title text-smooth-animation">
            <component
              v-if="activeSidebarBrand"
              :is="activeSidebarBrand.component"
              :compact="showCompactWordmark"
              :compact-icon-size="menuIconSizes.item"
            />
            <SiteWordmark
              v-else
              :compact="showCompactWordmark"
              :compact-icon-size="menuIconSizes.item"
              class="site-wordmark--menu"
            />
          </div>
        </RouterLink>
        <div class="side-menu__toggle">
          <button type="button" :aria-label="t(isCollapsed ? 'menu.sidebar.expand' : 'menu.sidebar.collapse')" @click="toggleMenu" class="btn btn-primary">
            <ChevronLeft :class="{ rotated: isCollapsed }" :size="menuIconSizes.toggle" class="menu-group__chevron"/>
          </button>
        </div>
      </div>
    </div>
    <div class="side-menu__body" @pointerenter="handleMouseEnter" @focusin="handleMouseEnter">
      <div
        class="side-header__shadow"
        :class="{ 'side-header__shadow--visible': isMenuScrolled }"
        aria-hidden="true"
      ></div>
      <div ref="menuScrollRef" class="side-menu__scroll" @scroll.passive="onMenuScroll">
        <ul v-show="isMenuReady" class="side-menu__list p-2" :class="{ short: isCollapsed && !isHovering }">
        <li v-for="(section, index) in menuSections" :key="section.id ?? section.routeName ?? index">
          <div v-if="shouldShowSeparator(index)" class="side-divider py-2">
            <div class="side-divider__icon"><Minus :size="menuIconSizes.divider" /></div>
            <MenuPeekLabel
              :text="getSeparator(index)"
              :visible="showMenuLabels"
              class="side-divider__name"
            />
          </div>
          
          <MenuGroup :is-hovering="showMenuLabels" :is-collapsed="!isCollapsed" :is-open="openGroupKey === getMenuGroupKey(section)" :data="section" :nested-open-states="nestedOpenStates" @toggle="toggleGroup(getMenuGroupKey(section))" @navigate="handleNavigate" @toggle-nested="toggleNestedGroup"/>
        </li>
        </ul>
      </div>
      <MenuToolbar
        :is-collapsed="isCollapsed"
        :is-hovering="showMenuLabels"
        :is-layout-sync="isLayoutTransitionActive"
        @dropdown-state-change="setToolbarDropdownActive"
      />
    </div>
  </aside>
</template>

<style scoped lang="scss">
@import "./MenuList.scoped.scss";
</style>
