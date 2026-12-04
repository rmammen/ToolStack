// End-to-end test of the owner journey in a real browser. Run after `npm run build`: npm run e2e
// Starts the production server on a spare port, drives Chromium with Playwright, and fails on any broken step
// or console error. Set SHOTS=1 to save screenshots to e2e/screenshots/. Needs the playwright package
// (preinstalled in some environments; otherwise: npm i -D playwright && npx playwright install chromium).
import { spawn } from 'node:child_process'
import { mkdirSync, existsSync } from 'node:fs'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'

let chromium
// A local install first, then a global one (CommonJS require honours NODE_PATH, e.g. NODE_PATH=$(npm root -g)).
try { ({ chromium } = await import('playwright')) } catch { try { ({ chromium } = createRequire(import.meta.url)('playwright')) } catch {} }
if (!chromium) { console.error('Playwright is not installed. Run: npm i -D playwright && npx playwright install chromium'); process.exit(1) }
if (!existsSync(new URL('../dist/index.html', import.meta.url))) { console.error('Run npm run build first.'); process.exit(1) }

const PORT = 8800 + Math.floor(Math.random() * 100)
const base = `http://localhost:${PORT}`
// AI_PROVIDER=none keeps the test fast and free; the same UI shows AI results when a provider is set.
const server = spawn(process.execPath, ['server/index.js'], { env: { ...process.env, PORT: String(PORT), AI_PROVIDER: process.env.E2E_AI ? process.env.AI_PROVIDER ?? '' : 'none' }, stdio: 'ignore' })
const shots = process.env.SHOTS ? new URL('screenshots/', import.meta.url).pathname : null
if (shots) mkdirSync(shots, { recursive: true })
const results = []
const step = async (name, fn) => { const t = Date.now(); try { await fn(); results.push(['ok', name, Date.now() - t]) } catch (e) { results.push(['FAIL', name, Date.now() - t, e.message.split('\n')[0]]); throw e } }

let browser
try {
  for (let i = 0; i < 50; i++) { try { if ((await fetch(`${base}/api/health`)).ok) break } catch {} await new Promise(r => setTimeout(r, 100)) }
  browser = await chromium.launch()
  const ctx = await browser.newContext({ viewport: { width: 1360, height: 900 } })
  const p = await ctx.newPage()
  const errors = []
  p.on('console', m => m.type() === 'error' && errors.push(m.text()))
  p.on('pageerror', e => errors.push(e.message))
  const shot = async n => { if (!shots) return; await p.waitForTimeout(500); await p.screenshot({ path: `${shots}${n}.png`, fullPage: true }) }

  await step('Home page explains the product', async () => {
    await p.goto(`${base}/#/`)
    await p.getByRole('link', { name: 'Start my plan' }).first().waitFor()
    assert.equal(await p.getByText('Try an example').count(), 0)
    await p.getByRole('heading', { name: /Here is what it means/ }).waitFor()
    await shot('1-home')
  })
  await step('Vague description gets one follow-up question', async () => {
    await p.goto(`${base}/#/start`)
    await p.getByRole('textbox').first().fill('We are a small family business and want to grow with AI.')
    await p.getByRole('button', { name: /Build my AI plan/ }).click()
    await p.getByText('One quick question').waitFor({ timeout: 30000 })
  })
  await step('Example business builds a plan with a stack, cost and budget', async () => {
    await p.goto(`${base}/#/start?example=coffee`)
    await p.getByRole('button', { name: /Build my AI plan/ }).click()
    await p.waitForURL(/#\/plan/, { timeout: 30000 })
    await p.getByRole('heading', { name: 'Your recommended stack' }).waitFor()
    assert.ok(await p.getByRole('button', { name: 'Swap' }).count() >= 2, 'stack has tools')
    await p.getByRole('heading', { name: 'Monthly cost' }).waitFor()
    await p.getByRole('heading', { name: 'ToolStack Advisor summary' }).waitFor()
    await p.getByText('Your next step').waitFor()
    await shot('2-plan')
  })
  await step('Score explainer opens from the plan', async () => {
    await p.getByRole('button', { name: 'What does the score mean?' }).click()
    await p.getByRole('dialog').getByText('What the number means').waitFor()
    await p.keyboard.press('Escape')
    await p.getByRole('dialog').waitFor({ state: 'detached' })
  })
  await step('Swap panel opens and closes with Escape', async () => {
    await p.getByRole('button', { name: 'Swap' }).first().click()
    await p.getByRole('dialog').waitFor()
    await p.keyboard.press('Escape')
    await p.getByRole('dialog').waitFor({ state: 'detached' })
  })
  await step('Advisor answers a follow-up question', async () => {
    await p.getByRole('textbox', { name: 'Ask the advisor' }).fill('Is there a cheaper option?')
    await p.getByRole('button', { name: 'Send' }).click()
    await p.getByText(/known cost is \$\d+/).waitFor({ timeout: 30000 })
  })
  await step('Decision trace shows the tools the advisor used', async () => {
    await p.getByRole('button', { name: /How ToolStack decided/ }).click()
    await p.getByText(/tool check_budget/).waitFor()
    await p.keyboard.press('Escape')
  })
  await step('Compare page shows tools side by side', async () => {
    await p.getByRole('button', { name: 'Compare options' }).first().click()
    await p.waitForURL(/#\/compare/)
    await p.getByRole('heading', { name: 'Compare tools' }).waitFor()
    await p.getByText('Fit for your business').waitFor()
    await shot('3-compare')
  })
  await step('Approval unlocks the 30-day pilot', async () => {
    await p.goto(`${base}/#/plan`)
    await p.getByRole('button', { name: /Approve and start my pilot/ }).click()
    await p.waitForURL(/#\/pilot/)
    await p.getByRole('heading', { name: 'Test before you commit' }).waitFor()
    await shot('4-pilot')
  })
  await step('Plan survives a reload', async () => {
    await p.reload()
    await p.getByRole('heading', { name: 'Test before you commit' }).waitFor()
  })
  await step('Browse tools and How it works pages load', async () => {
    await p.goto(`${base}/#/tools`); await p.getByRole('heading', { level: 1 }).waitFor()
    await p.goto(`${base}/#/about`); await p.getByRole('heading', { name: 'Privacy and terms' }).waitFor()
  })
  await step('Mobile layout shows the plan and bottom bar', async () => {
    await p.setViewportSize({ width: 390, height: 844 })
    await p.goto(`${base}/#/plan`)
    await p.getByRole('heading', { name: 'Your recommended stack' }).waitFor()
    const overflow = await p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)
    assert.equal(overflow, false, 'no horizontal scrolling on mobile')
    await shot('5-mobile')
  })
  await step('No console errors', async () => assert.deepEqual(errors, []))
} catch {} finally {
  await browser?.close()
  server.kill()
  for (const [s, n, ms, why] of results) console.log(`${s === 'ok' ? 'ok  ' : 'FAIL'} ${n} (${ms} ms)${why ? `: ${why}` : ''}`)
  const failed = results.some(r => r[0] !== 'ok')
  console.log(failed ? '\nE2E FAILED' : `\nE2E passed: ${results.length} steps`)
  process.exitCode = failed ? 1 : 0
}
