// Exercise the actual built lazy-loading path; no production request is changed.
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'

const { chromium } = await import(process.env.WATCH_PLAYWRIGHT ?? 'playwright')
const base = process.env.WATCH_TEST_URL ?? 'http://127.0.0.1:4179'
const out = process.env.WATCH_PROOF_DIR ?? '/tmp/timepop-recovery'
const browser = await chromium.launch({ channel: 'chrome' })
mkdirSync(out, { recursive: true })
try {
  for (const width of [390, 1024, 1440]) {
    const page = await browser.newPage({ viewport: { width, height: 844 }, reducedMotion: 'reduce' })
    const url = new URL('/w/casio-dw-5600', base).href
    // A retired hash can hit the SPA fallback, not a JS resource. Reproduce
    // this on the first navigation only. The next request gets the real asset.
    await page.route(/\/assets\/Dossier-[^/]+\.js$/, route =>
      route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>SPA fallback</title>' }), { times: 1 })
    await page.goto(url, { waitUntil: 'domcontentloaded' })
    await page.getByRole('heading', { name: 'That page hit an error.' }).waitFor()
    const reload = page.getByRole('button', { name: 'Reload this page' })
    const button = await reload.boundingBox()
    assert(button && button.y + button.height <= 844 && button.height >= 44, 'Reload must be usable in the first view')
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    const compact = await page.evaluate(() => {
      const main = document.querySelector('main.shell')
      const boundary = document.querySelector('.err-boundary')
      const slack = () => main.getBoundingClientRect().bottom - boundary.getBoundingClientRect().bottom
      const fits = slack() <= 32
      main.style.minHeight = '60vh'
      const originalFails = slack() > 32
      main.style.removeProperty('min-height')
      return fits && originalFails
    })
    assert(compact, 'Recovery must not reserve the old empty panel below the action')
    await page.screenshot({ path: join(out, `recovery-${width}.png`) })
    await page.getByText('Technical details', { exact: true }).click()
    assert.match(await page.locator('.err-boundary details').innerText(), /dynamically imported module/)
    await reload.focus()
    await page.keyboard.press('Enter')
    await page.getByRole('heading', { name: /G-Shock DW-5600/ }).waitFor()
    assert.equal(page.url(), url)
    console.log(`${width}px: failure visible; keyboard reload restored the same dossier`)
    await page.close()
  }
} finally {
  await browser.close()
}
