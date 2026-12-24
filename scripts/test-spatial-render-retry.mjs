/**
 * The render miss is a read failure, not a layout finding.
 *
 * A cell that is still the LOADING shell on the first load and painted on
 * the second must be measured. A cell that never leaves that shell, and a
 * cell that stays data-study-ready="false", must still fail — and once the
 * sweep has spent its three retries, the next miss fails on the first look.
 * A page that scrolls sideways must still fail, and it must not be loaded
 * twice: a finding is not a miss.
 *
 * The gate job has no browser. With no Chrome this file says so and exits
 * 0; the proof runs wherever Chrome is installed.
 */
import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const CHECK = path.join(HERE, 'spatial', 'spatial-check.mjs')
const candidates = [
  process.env.CHROME_PATH,
  '/usr/bin/google-chrome',
  '/usr/bin/google-chrome-stable',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
  '/usr/local/bin/google-chrome',
].filter(Boolean)
const chrome = candidates.find((c) => existsSync(c))
if (!chrome) {
  console.log('skip: no Chrome binary — the render-retry proof was not run')
  process.exit(0)
}

const root = mkdtempSync(path.join(tmpdir(), 'spatial-render-retry-'))
const baseline = path.join(root, 'baseline.json')
writeFileSync(baseline, JSON.stringify({
  version: 2,
  tool: 'spatial-law',
  widths: [320],
  measuredWidths: [320],
  routes: {},
  reasons: {},
}) + '\n')

function page(route, html) {
  const dir = path.join(root, route)
  mkdirSync(dir, { recursive: true })
  writeFileSync(path.join(dir, 'index.html'), html)
}

page('blank', `<!doctype html><html><head><meta charset="utf-8"></head><body>
<main><p class="boot">LOADING…</p></main>
</body></html>`)

page('slow', `<!doctype html><html><head><meta charset="utf-8"></head><body>
<main id="content"><p class="boot" id="boot">LOADING…</p></main>
<script>
(function () {
  var main = document.querySelector('main');
  if (sessionStorage.getItem('spatial-slow-seen') === '1') {
    var boot = document.getElementById('boot');
    if (boot) boot.remove();
    var h = document.createElement('h1');
    h.textContent = 'The page rendered';
    main.appendChild(h);
    return;
  }
  sessionStorage.setItem('spatial-slow-seen', '1');
})();
</script>
</body></html>`)

page('stuck', `<!doctype html><html><head><meta charset="utf-8"></head><body>
<main data-study-ready="false"><h1>Not ready</h1></main>
</body></html>`)

page('wide', `<!doctype html><html><head><meta charset="utf-8">
<style>html,body{margin:0} .wide{width:2400px;height:40px}</style>
</head><body>
<main><h1>Wide</h1><div class="wide">too wide for 320</div></main>
</body></html>`)

page('zz', `<!doctype html><html><head><meta charset="utf-8"></head><body>
<main><p class="boot">LOADING…</p></main>
</body></html>`)

function run(routes, jsonName) {
  const json = path.join(root, jsonName)
  const res = spawnSync(process.execPath, [
    CHECK,
    '--dir', root,
    '--routes', routes,
    '--widths', '320',
    '--baseline', baseline,
    '--json', json,
  ], {
    env: { ...process.env, CHROME_PATH: chrome },
    encoding: 'utf8',
    timeout: 180000,
  })
  const out = `${res.stdout || ''}\n${res.stderr || ''}`
  let measurements = null
  if (existsSync(json)) measurements = JSON.parse(readFileSync(json, 'utf8')).measurements
  return { status: res.status, out, measurements, error: res.error }
}

function assert(cond, message, extra) {
  if (cond) return
  console.error('FAIL — ' + message)
  if (extra) console.error(extra)
  process.exit(1)
}

const sweep = run('/blank/,/slow/,/stuck/,/wide/,/zz/', 'sweep.json')
assert(!sweep.error, 'the sweep did not finish', sweep.error && sweep.error.message)
assert(sweep.status === 1, 'a sweep with unread cells must fail', sweep.out)
const byRoute = new Map((sweep.measurements || []).map((m) => [m.route, m]))
for (const route of ['/blank/', '/slow/', '/stuck/', '/wide/', '/zz/']) {
  assert(byRoute.has(route), 'missing measurement for ' + route, sweep.out)
}

const blank = byRoute.get('/blank/')
assert(blank.error && blank.error.includes('never rendered measurable content'), 'blank page must stay unread', blank.error)
assert(blank.error.includes('2 attempts, retried once'), 'blank page must be loaded twice', blank.error)
assert(blank.error.includes('still showing LOADING'), 'blank page must say it was still LOADING', blank.error)
assert(sweep.out.includes('retry /blank/ @320px'), 'blank retry must be visible in the log', sweep.out)

const slow = byRoute.get('/slow/')
assert(!slow.error, 'a page that renders on the second load must be measured', JSON.stringify(slow && slow.error))
assert(slow.hierarchy && slow.hierarchy.h1Count === 1, 'the retry must measure the rendered title', JSON.stringify(slow && slow.hierarchy))
assert(sweep.out.includes('retry /slow/ @320px'), 'the slow page must record its retry', sweep.out)

const stuck = byRoute.get('/stuck/')
assert(stuck.error && stuck.error.includes('2 attempts, retried once'), 'an unready page must fail after one retry', stuck.error)
assert(stuck.error.includes('data-study-ready=false'), 'an unready page must name that state', stuck.error)

const wide = byRoute.get('/wide/')
assert(!wide.error, 'a wide page renders; the defect is the finding', wide.error)
assert((wide.findings || []).some((f) => f.kind === 'overflow'), 'sideways scroll must still be recorded', JSON.stringify(wide.findings))
assert(!sweep.out.includes('retry /wide/'), 'a finding must not be loaded again', sweep.out)

const zz = byRoute.get('/zz/')
assert(zz.error && zz.error.includes('1 attempt, retry budget spent'), 'the fourth miss must not be retried', zz.error)
assert(!sweep.out.includes('retry /zz/'), 'a spent budget must not load the page again', sweep.out)

const overflow = run('/wide/', 'wide.json')
assert(overflow.status === 1, 'sideways scroll must fail the gate', overflow.out)
assert(overflow.out.includes('scrolls sideways'), 'the verdict must name the sideways scroll', overflow.out)
assert(!overflow.out.includes('never rendered measurable content'), 'a rendered defect is not a read failure', overflow.out)
assert(!overflow.out.includes('retry /wide/'), 'the overflow page must be measured once', overflow.out)

rmSync(root, { recursive: true, force: true })
console.log('✓ render retry measures a late page, and a blank page or a sideways scroll still fails')
