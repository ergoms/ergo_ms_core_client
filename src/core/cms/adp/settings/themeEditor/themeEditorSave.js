import { tGlobal } from '@/i18n/index.js'
import { normalizeThemeAuthorForSave } from './resolveSystemThemeLabel.js'

export function createThemeSaveActions(ctx) {
  const {
    apiClient, endpoints, toast, DRAFT_THEME_ID, saving, currentTheme, draftTheme, themes,
    isModuleScope, isDraftSelected, selectedScope, selectedPairKey, editingVariant,
    syncCurrentToDraft, persistCurrentVariantToPair, createEmptyDraft,
    loadThemes, selectTheme, selectModulePair, applyActivatedTheme,
  } = ctx

  function isSaved(source) {
    return Boolean(source?.id && source.id !== DRAFT_THEME_ID)
  }

  async function persist(source, metadata, fallback) {
    const data = {
      ...metadata,
      colors: { ...source.colors },
      bootstrap_colors: { ...source.bootstrap_colors },
      module_tokens: { ...source.module_tokens },
    }
    const result = isSaved(source)
      ? await apiClient.put(endpoints.themes.update(source.id), data)
      : await apiClient.post(endpoints.themes.create, data)
    if (!result.success) throw new Error(result.message || fallback)
    return { ...source, ...data, ...result.data }
  }

  async function saveSite(metadata) {
    const draft = isDraftSelected.value
    if (draft) syncCurrentToDraft()
    const source = draft ? { ...currentTheme, id: null } : currentTheme
    const saved = await persist(source, {
      ...metadata,
      base_theme: source.base_theme,
      module_key: source.module_key || null,
      module_pair: source.module_pair || 'default',
    }, tGlobal('settings.themes.saveError'))
    draftTheme.value = null
    toast.success(tGlobal('settings.themes.themeSaved'))
    await loadThemes()
    const theme = themes.value.find(item => item.id === saved.id)
      || themes.value.find(item => item.name === metadata.name)
    if (theme) selectTheme(theme)
    return theme
  }

  async function saveVariants(metadata, both) {
    persistCurrentVariantToPair()
    const key = selectedPairKey.value
    const variant = editingVariant.value
    const pair = themes.value.find(item => item.module_pair === key)
    if (!pair?.variants) throw new Error(tGlobal('settings.themes.pairNotFound'))

    const sibling = variant === 'dark' ? 'light' : 'dark'
    // При сохранении одного варианта обновляем общие поля уже существующей второй записи.
    const variants = both ? ['light', 'dark'] : [variant]
    if (!both && isSaved(pair.variants[sibling])) variants.push(sibling)
    const common = { ...metadata, module_key: selectedScope.value, module_pair: key }
    for (const base of variants) {
      const source = pair.variants[base] || createEmptyDraft(base)
      const fallback = both
        ? tGlobal('settings.themes.variantSaveError', { variant: base })
        : tGlobal('settings.themes.saveError')
      pair.variants[base] = await persist(source, { ...common, base_theme: base }, fallback)
    }

    const label = variant === 'dark' ? tGlobal('settings.themes.darkVariantParen') : tGlobal('settings.themes.lightVariantParen')
    toast.success(both ? tGlobal('settings.themes.pairSaved') : tGlobal('settings.themes.variantSaved', { variant: label }))
    await loadThemes()
    const saved = themes.value.find(item => item.module_pair === key)
    if (saved) selectModulePair(saved, variant)
    return saved
  }

  async function save(both) {
    if (saving.value || (both && (!isModuleScope.value || !selectedPairKey.value))) return
    if (!currentTheme.name.trim()) {
      toast.error(tGlobal('settings.themes.nameRequired'))
      return
    }

    saving.value = true
    try {
      const metadata = {
        name: currentTheme.name,
        description: currentTheme.description,
        author: normalizeThemeAuthorForSave(currentTheme.author),
      }
      const saved = isModuleScope.value ? await saveVariants(metadata, both) : await saveSite(metadata)
      if (saved?.is_active) applyActivatedTheme(saved)
    } catch (error) {
      toast.error(error.message || (both ? tGlobal('settings.themes.pairSaveError') : tGlobal('settings.themes.themeSaveError')))
    } finally {
      saving.value = false
    }
  }

  return { saveTheme: () => save(false), saveModulePair: () => save(true) }
}
