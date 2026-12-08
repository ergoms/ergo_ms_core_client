import { readFile } from 'node:fs/promises'
import { expect, test } from './runtime.js'

const utils = new URL('../src/js/utils/', import.meta.url)

test('a cited excerpt spans wrapped words and short words on its source page', async ({ page }) => {
  await page.route('http://viewer.test/**', async (route) => {
    const path = new URL(route.request().url()).pathname
    if (path === '/') {
      await route.fulfill({ contentType: 'text/html', body: `<!doctype html><meta charset="utf-8">
        <section class="document-viewer__sheet">Проектирование и разработка систем</section>
        <section class="document-viewer__sheet"><span>Проекти-</span><br><span>рование и </span><span>разработка</span><br><span>систем</span></section>` })
      return
    }
    const name = path.slice(1)
    if (!['documentViewerSearch.js', 'documentViewerLooseSearch.js'].includes(name)) return route.abort()
    await route.fulfill({ contentType: 'text/javascript', body: await readFile(new URL(name, utils)) })
  })
  await page.goto('http://viewer.test/')
  const matches = await page.evaluate(async () => {
    const { applyDocumentSearch } = await import('/documentViewerSearch.js')
    const sheet = document.querySelectorAll('section')[1]
    const options = { loose: true, pageExcerpt: true }
    const full = applyDocumentSearch(sheet, 'Проектирование и разработка систем', 0, options)
    const range = full.ranges[0]
    const result = {
      ranges: full.hits[0].length,
      text: range.toString(),
      inSource: sheet.contains(range.startContainer) && sheet.contains(range.endContainer),
    }
    const changed = applyDocumentSearch(sheet, 'Проектирование и разработка иных систем', 0, options)
    return { ...result, changed: changed.total, painted: CSS.highlights.has('document-viewer-hit-current') }
  })
  expect(matches).toEqual({
    ranges: 1,
    text: 'Проекти-рование и разработкасистем',
    inSource: true,
    changed: 0,
    painted: false,
  })
})
