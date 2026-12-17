import { getDomain } from 'tldts'
import { tGlobal } from '@/i18n/index.js'
import { confirmExternalLink } from '@/js/utils/confirm.js'
import { showError } from '@/js/utils/toast.js'
import {
  externalLinkSettingsKey,
  readExternalLinkPreferences,
  updateExternalLinkPreferences,
} from '@/js/utils/externalLinkPreferences.js'

function parseLink(href) {
  if (!href) return null
  try {
    return new URL(href, document.baseURI)
  } catch {
    return null
  }
}

function warningHostname(url) {
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null
  const hostname = url.hostname.replace(/\.$/, '')
  const current = window.location.hostname.replace(/\.$/, '')
  if (hostname === current) return null

  // На общем хостинге разные арендаторы могут иметь один публичный суффикс.
  const domain = getDomain(current, { allowPrivateDomains: true, extractHostname: false })
  if (domain && (hostname === domain || hostname.endsWith(`.${domain}`))) return null

  const { enabled, hosts } = readExternalLinkPreferences()
  return enabled && !hosts.includes(hostname) ? hostname : null
}

async function requestPermission(hostname) {
  const key = externalLinkSettingsKey.value
  const result = await confirmExternalLink(hostname, Boolean(key))
  if (!result || key !== externalLinkSettingsKey.value) return false
  if (key && result.remember) {
    const { hosts } = readExternalLinkPreferences()
    if (!hosts.includes(hostname) && !updateExternalLinkPreferences({ hosts: [...hosts, hostname] })) {
      showError(tGlobal('settings.security.externalLinks.saveFailed'))
    }
  }
  return true
}

export async function openWebLink(href, { beforeOpen } = {}) {
  const url = parseLink(href)
  if (!url || !['https:', 'http:', 'mailto:', 'tel:', 'blob:'].includes(url.protocol)) return false

  const hostname = warningHostname(url)
  if (hostname && !await requestPermission(hostname)) return false
  if (beforeOpen && !await beforeOpen()) return false
  window.open(url.href, '_blank', 'noopener,noreferrer')
  return true
}

async function onAnchorClick(event) {
  const anchor = event.currentTarget
  if (event.defaultPrevented || anchor.hasAttribute('download') || anchor.isContentEditable) return
  const url = parseLink(anchor.href)
  if (!url) return
  const hostname = warningHostname(url)
  if (!hostname) return

  event.preventDefault()
  event.stopPropagation()
  const newTab = event.button === 1 || event.ctrlKey || event.metaKey || event.shiftKey
  const target = newTab ? '_blank' : anchor.target || '_self'
  if (!await requestPermission(hostname)) return

  // Ссылка вне DOM не попадёт повторно в обработчик документа.
  const link = document.createElement('a')
  link.href = url.href
  link.target = target
  link.rel = 'noopener noreferrer'
  link.click()
}

function captureLink(event) {
  if (event.button !== (event.type === 'auxclick' ? 1 : 0)) return
  const anchor = event.target.closest?.('a[href]')
  // После обработчиков самой ссылки уже виден @click.prevent (просмотр фото),
  // а @click.stop в сообщениях ещё не мешает проверить переход.
  anchor?.addEventListener(event.type, onAnchorClick, { once: true })
}

export function installExternalLinkGuard() {
  document.addEventListener('click', captureLink, true)
  document.addEventListener('auxclick', captureLink, true)
  return () => {
    document.removeEventListener('click', captureLink, true)
    document.removeEventListener('auxclick', captureLink, true)
  }
}
