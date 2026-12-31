import { tGlobal } from '@/i18n/index.js'
import { downloadBlob } from '@/js/utils/file-helpers.js'
import { buildMediaUploadOptions } from '@/js/mediaUploadLimits.js'
import { normalizeThemeAuthorForSave } from './resolveSystemThemeLabel.js'

export function createThemeFileActions(ctx) {
  const {
    currentTheme, isDraftSelected, apiClient, endpoints, fileInput, mediaApiClient, toast, loadThemes, selectTheme,
  } = ctx

  async function exportTheme() {
    try {
      let content
      if (!currentTheme.id || isDraftSelected.value) {
        const data = {
          name: currentTheme.name,
          description: currentTheme.description,
          author: normalizeThemeAuthorForSave(currentTheme.author),
          base_theme: currentTheme.base_theme,
          module_key: currentTheme.module_key,
          colors: currentTheme.colors,
          bootstrap_colors: currentTheme.bootstrap_colors,
          module_tokens: currentTheme.module_tokens,
          version: '1.1',
          exported_at: new Date().toISOString()
        }
        content = JSON.stringify(data, null, 2)
      } else {
        const result = await apiClient.downloadFile(endpoints.themes.export(currentTheme.id))
        if (!result.success || !result.data) {
          toast.error(result.message || tGlobal('settings.themes.exportError'))
          return
        }
        content = result.data
      }
      const blob = content instanceof Blob ? content : new Blob([content], { type: 'application/json' })
      downloadBlob(blob, (currentTheme.name || 'theme') + '.json')
      toast.success(tGlobal('settings.themes.exported'))
    } catch {
      toast.error(tGlobal('settings.themes.exportError'))
    }
  }

  // Импорт темы
  const importTheme = () => {
    fileInput.value?.click()
  }

  const handleFileImport = async (event) => {
    const file = event.target.files?.[0]
    if (!file) return

    try {
      const uploadResult = await mediaApiClient.upload(
        file,
        buildMediaUploadOptions({
          targetDir: 'imports/themes',
          allowedTypes: ['json'],
        }),
      )

      const res = await apiClient.post(endpoints.themes.import, {
        file_path: uploadResult.path,
      })

      if (res.success) {
        toast.success(tGlobal('settings.themes.imported'))
        await loadThemes()
        selectTheme(res.data)
      } else {
        toast.error(res.message || tGlobal('settings.themes.importError'))
      }
    } catch (e) {
      toast.error(e.message || tGlobal('settings.themes.importThemeError'))
    } finally {
      event.target.value = ''
    }
  }

  return { exportTheme, importTheme, handleFileImport }
}
