import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { SHELL_DESKTOP_MIN } from '@/composables/useBreakpoint.js'
import { getContentLayoutPadding, getMenuRightEdgeTarget, measureMenuRightEdge } from './menuLayoutMeasure.js'
import { readMenuCollapsedPreference, writeMenuCollapsedPreference } from './useMenuCollapsedPreference.js'

const TRANSITION_MS = 300

export function useMenuLayout(props, emit, getWidth, onShow) {
  const menuRef = ref(null)
  const isCollapsed = ref(readMenuCollapsedPreference())
  const isHovering = ref(!isCollapsed.value)
  const isLayoutTransitionActive = ref(false)
  const isVisibilityTransitionActive = ref(false)
  const isWordmarkHiding = ref(false)
  const isCollapsedLabelsHidden = computed(() => isCollapsed.value && !isHovering.value)
  let dropdownActive = false
  let frame
  let transitionTimer
  let wordmarkTimer
  let lastContentPadding

  function setWordmarkHiding(hiding) {
    clearTimeout(wordmarkTimer)
    isWordmarkHiding.value = hiding
    if (hiding) wordmarkTimer = setTimeout(() => { isWordmarkHiding.value = false }, TRANSITION_MS)
  }

  function emitLayout(measure = false) {
    const padding = getContentLayoutPadding(isCollapsed.value, getWidth())
    if (lastContentPadding !== padding) {
      lastContentPadding = padding
      emit('left-padding', padding)
    }
    const edge = measure ? measureMenuRightEdge(menuRef.value) : null
    emit('menu-right-edge', edge ?? getMenuRightEdgeTarget(isCollapsed.value, isHovering.value, getWidth()))
  }

  function scheduleLayoutOffsetSync() {
    if (isLayoutTransitionActive.value) return
    cancelAnimationFrame(frame)
    frame = requestAnimationFrame(() => emitLayout(true))
  }

  function finishTransition() {
    if (!isLayoutTransitionActive.value) return
    clearTimeout(transitionTimer)
    const shown = isVisibilityTransitionActive.value && props.isVisible
    isLayoutTransitionActive.value = false
    isVisibilityTransitionActive.value = false
    emit('layout-sync-transition', false)
    if (shown) onShow()
    scheduleLayoutOffsetSync()
  }

  function beginTransition() {
    cancelAnimationFrame(frame)
    clearTimeout(transitionTimer)
    isLayoutTransitionActive.value = true
    emit('layout-sync-transition', true)
    emitLayout()
    transitionTimer = setTimeout(finishTransition, TRANSITION_MS + 20)
  }

  function onMenuTransitionEnd(event) {
    if (event.target === menuRef.value && ['transform', 'inline-size', 'width'].includes(event.propertyName)) {
      finishTransition()
    }
  }

  watch(() => props.isVisible, visible => {
    if (window.innerWidth >= SHELL_DESKTOP_MIN) isHovering.value = !visible || !isCollapsed.value
    isVisibilityTransitionActive.value = true
    beginTransition()
  })

  function toggleMenu() {
    isCollapsed.value = !isCollapsed.value
    isHovering.value = !isCollapsed.value
    setWordmarkHiding(isCollapsed.value)
    writeMenuCollapsedPreference(isCollapsed.value)
    beginTransition()
    emit('menu-state-change', isCollapsed.value, getWidth())
  }

  function handleMouseEnter() {
    if (!isCollapsed.value || isHovering.value) return
    setWordmarkHiding(false)
    isHovering.value = true
    emitLayout()
  }

  function hidePeek() {
    if (!isCollapsed.value || dropdownActive || !isHovering.value) return
    isHovering.value = false
    setWordmarkHiding(true)
    beginTransition()
  }

  function onMenuPointerLeave() {
    if (!menuRef.value?.contains(document.activeElement)) hidePeek()
  }

  function onMenuFocusOut(event) {
    if (!menuRef.value?.contains(event.relatedTarget) && !menuRef.value?.matches(':hover')) hidePeek()
  }

  function setToolbarDropdownActive(active) {
    dropdownActive = active
    if (active) handleMouseEnter()
    else if (!menuRef.value?.matches(':hover')) onMenuPointerLeave()
  }

  onBeforeUnmount(() => {
    clearTimeout(transitionTimer)
    clearTimeout(wordmarkTimer)
    cancelAnimationFrame(frame)
  })

  return {
    menuRef, isCollapsed, isHovering, isCollapsedLabelsHidden, isLayoutTransitionActive,
    isVisibilityTransitionActive, isWordmarkHiding, toggleMenu, handleMouseEnter,
    onMenuPointerLeave, onMenuFocusOut, setToolbarDropdownActive, onMenuTransitionEnd, scheduleLayoutOffsetSync,
  }
}
