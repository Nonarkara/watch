// Local approval proof. Set WATCH_PLAYWRIGHT to a Playwright ESM entry if not installed here.
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'

const { chromium } = await import(process.env.WATCH_PLAYWRIGHT ?? 'playwright')
const base = process.env.WATCH_TEST_URL ?? 'http://127.0.0.1:4187'
const out = process.env.WATCH_PROOF_DIR ?? '/tmp/timepop-review'
const browser = await chromium.launch({ channel: 'chrome' })
mkdirSync(out, { recursive: true })
async function ready(page, path, selector) {
  await page.goto(new URL(path, base).href)
  await page.locator(selector).first().waitFor()
  await page.evaluate(() => document.fonts.ready)
}

try {
  for (const width of [320, 390, 768, 1024, 1280, 1440]) {
    const height = width === 1280 ? 720 : width <= 390 ? 844 : 900
    const page = await browser.newPage({ viewport: { width, height }, reducedMotion: 'reduce' })
    await ready(page, '/pom/', '#pom-collection-panel')
    assert.match(await page.locator('#pom-collection-panel').innerText(), /0\/14 priced[\s\S]*No current total/)
    assert.equal(await page.locator('#pom-collection-panel table').count(), 0, 'historical illustration must be opt-in')
    await page.getByRole('button', { name: 'Illustrate with the 2018 midpoint' }).click()
    assert.equal(await page.locator('#pom-collection-panel tbody tr').count(), 5)
    await page.getByRole('button', { name: 'Stop using the 2018 midpoint' }).click()
    const opening = await page.evaluate(() => ({
      firstActionBottom: document.querySelector('.hero-banner-btn--primary').getBoundingClientRect().bottom + scrollY,
      openingHeight: document.querySelector('.hero-banner').getBoundingClientRect().height,
      preTitleSpace: document.querySelector('.hero-banner-title').getBoundingClientRect().top + scrollY
        - document.querySelector('header').getBoundingClientRect().bottom - scrollY,
    }))
    assert(opening.firstActionBottom <= Math.min(height, 540), JSON.stringify({ width, opening }))
    if (width >= 768) assert(opening.openingHeight <= 255, 'Desktop opening must be content-sized')
    if (width === 1024) {
      const oldFails = await page.evaluate(() => {
        const grid = document.querySelector('.hero-banner-grid')
        const old = grid.style.minHeight
        grid.style.minHeight = '280px'
        const inflated = grid.getBoundingClientRect().height > 255
        grid.style.minHeight = old
        return inflated
      })
      assert(oldFails, 'Restoring the old desktop minimum height must break the budget')
    }
    await page.evaluate(() => window.scrollTo(0, 0))
    await page.screenshot({ path: join(out, `pom-after-${width}.png`) })
    await page.getByRole('link', { name: 'TRY THE VALUE LAB' }).click()
    await page.getByRole('tab', { name: /TRY YOUR WATCH/ }).click()
    await page.locator('#pom-watch-select').selectOption('unlisted')
    await page.getByLabel('Describe your watch (optional)').fill('My unlisted watch')
    await page.locator('#pom-watch-start').fill('10000')
    await page.getByLabel('What you paid · USD (optional)', { exact: false }).fill('10000')
    assert.equal(await page.locator('#pom-decision').count(), 0, 'Missing economics must not print net proceeds')
    await page.getByLabel('Exit route · verified seller fee').selectOption('owner')
    await page.getByLabel('Assumed seller fee (%)', { exact: false }).fill('5')
    await page.getByLabel('Annual ownership-cost reserve · USD').fill('100')
    await page.getByLabel('Decision horizon').selectOption('2')
    assert.match(await page.locator('.pom-net-source').innerText(), /USER ASSUMPTION/)
    await page.getByText('Full breakdown · all five holding periods').click()
    assert.equal(await page.locator('.pom-net-table tbody tr').count(), 5)
    const row = await page.locator('.pom-net-table tbody tr').nth(1).innerText()
    assert.match(row, /2 years[\s\S]*\$10,000[\s\S]*\$500[\s\S]*\$200[\s\S]*\$9,300[\s\S]*\$700/)
    await page.locator('#pom-decision-title').scrollIntoViewIfNeeded()
    await page.screenshot({ path: join(out, `collector-after-${width}.png`) })
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `Horizontal overflow at ${width}px`)
    console.log(JSON.stringify({ width, ...opening, row }))
    if (width === 390) {
      await page.evaluate(() => document.documentElement.style.fontSize = '200%')
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Enlarged root font overflows')
      await page.reload()
      await page.locator('#pom-watch-select').waitFor()
      assert.equal(await page.locator('#pom-watch-select').inputValue(), 'unlisted')
      assert.equal(await page.getByLabel('Describe your watch (optional)').inputValue(), '', 'Private description must not persist')
      assert.equal(await page.locator('#pom-decision').count(), 0)
      await ready(page, '/w/rolex-116500ln/', 'main h1')
      await page.getByRole('link', { name: /MODEL HOLDING PERIODS/ }).click()
      await page.locator('#pom-watch-select').waitFor()
      assert.equal(await page.locator('#pom-watch-select').inputValue(), 'rolex-116500ln')
      await page.getByRole('button', { name: /ADD TO MY SAVED/ }).click()
      await ready(page, '/saved/', 'main h1')
      await page.getByRole('link', { name: /MODEL SAVED WATCHES/ }).click()
      await page.locator('#pom-saved-panel').waitFor()
      assert.match(await page.locator('#pom-saved-panel').innerText(), /1\/1[\s\S]*HISTORICAL/)
      await page.reload()
      await page.locator('#pom-saved-panel').waitFor()
    }
    await page.close()
  }
} finally {
  await browser.close()
}
