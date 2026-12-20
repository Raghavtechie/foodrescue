// Browser check of the public demo (backend started with DEMO_MODE=true), in headless Edge.
// Usage: node demo.mjs <outDir>
import { chromium } from 'playwright-core'
import { mkdirSync } from 'node:fs'

const BASE = 'http://localhost:5173'
const OUT = process.argv[2] ?? './shots-demo'
mkdirSync(OUT, { recursive: true })
const problems = []

const browser = await chromium.launch({ channel: 'msedge', headless: true, args: ['--disable-gpu'] })

async function fresh(label, viewport = { width: 1280, height: 900 }) {
  const ctx = await browser.newContext({ viewport, locale: 'en-IN' })
  const page = await ctx.newPage()
  page.on('pageerror', (e) => problems.push(`[${label}] page error: ${e.message}`))
  page.on('console', (m) => {
    // Expected 403 from the deliberate read-only checks below; WebSocket and map tile noise ignored as in run.mjs.
    if (m.type() === 'error' && !/WebSocket|ws\/notifications|tile\.openstreetmap|403/i.test(m.text())) problems.push(`[${label}] console: ${m.text()}`)
  })
  return { ctx, page }
}

async function shot(page, name) {
  await page.waitForLoadState('networkidle').catch(() => {})
  await page.waitForTimeout(600)
  await page.screenshot({ path: `${OUT}/${name}.png`, fullPage: false })
  console.log(`shot ${name}  ${page.url().replace(BASE, '')}`)
}

function expect(cond, msg) { if (!cond) problems.push(msg) }

// 1. Signed out: banner on the home page, demo panel on the login page.
{
  const { ctx, page } = await fresh('visitor')
  await page.goto(BASE + '/')
  await shot(page, '01-home-banner')
  expect(await page.getByText('Live demo with sample data').isVisible(), 'home: demo banner missing')
  await page.getByRole('link', { name: 'Try a demo account' }).click()
  await shot(page, '02-login-demo-buttons')
  expect(await page.getByRole('button', { name: 'NGO', exact: true }).isVisible(), 'login: NGO demo button missing')
  await ctx.close()
}

// 2. One click as the NGO: dashboard, then a profile change is refused politely.
{
  const { ctx, page } = await fresh('ngo')
  await page.goto(BASE + '/login')
  await page.getByRole('button', { name: 'NGO', exact: true }).click()
  await page.waitForURL(/\/dashboard/)
  await shot(page, '03-ngo-dashboard')
  expect(await page.getByText('Live demo with sample data').isVisible(), 'dashboard: demo banner missing')
  await page.goto(BASE + '/donations')
  await shot(page, '04-find-food')
  const res = await ctx.request.put(`${BASE}/api/profile`, { data: { fullName: 'Changed' } })
  expect(res.status() === 403, `ngo profile change should be refused, got ${res.status()}`)
  await ctx.close()
}

// 3. One click as the read-only admin.
{
  const { ctx, page } = await fresh('admin')
  await page.goto(BASE + '/login')
  await page.getByRole('button', { name: 'Admin (read-only)' }).click()
  await page.waitForURL(/\/admin/)
  await shot(page, '05-admin')
  await page.goto(BASE + '/admin/users')
  await shot(page, '06-admin-users')
  await ctx.close()
}

// 4. Phone-sized login page.
{
  const { ctx, page } = await fresh('mobile', { width: 390, height: 844 })
  await page.goto(BASE + '/login')
  await shot(page, '07-login-mobile')
  await ctx.close()
}

await browser.close()
if (problems.length) { console.log('PROBLEMS:\n' + problems.join('\n')); process.exit(1) }
console.log('demo check passed, no browser errors')
