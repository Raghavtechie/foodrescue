// End-to-end check of the FoodRescue admin area through the real UI, in headless Edge.
// Usage: node admin.mjs <outDir>   (needs FR_ADMIN_EMAIL and FR_ADMIN_PASSWORD, and the demo data from scripts/seed-demo.ps1)
import { chromium } from 'playwright-core'
import { mkdirSync } from 'node:fs'

const BASE = 'http://localhost:5173'
const OUT = process.argv[2] ?? './shots-admin'
const DEMO_PW = 'DemoPass12345'
mkdirSync(OUT, { recursive: true })

const problems = []
const log = (...a) => console.log(...a)
const browser = await chromium.launch({ channel: 'msedge', headless: true, args: ['--disable-gpu'] })

async function as(email, password = DEMO_PW) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, locale: 'en-IN' })
  const res = await ctx.request.post(`${BASE}/api/auth/login`, { data: { email, password } })
  if (!res.ok()) throw new Error(`login ${email} -> ${res.status()} ${await res.text()}`)
  const page = await ctx.newPage()
  page.on('pageerror', (e) => problems.push(`[${email}] page error: ${e.message}`))
  page.on('console', (m) => {
    if (m.type() === 'error' && !/WebSocket|ws\/notifications|tile\.openstreetmap/i.test(m.text())) problems.push(`[${email}] console: ${m.text()}`)
  })
  page.on('response', (r) => { if (r.status() >= 400 && r.url().includes('/api/')) log(`  HTTP ${r.status()} ${r.request().method()} ${r.url().replace(BASE, '')}`) })
  return { ctx, page }
}

async function shot(page, name) {
  await page.waitForLoadState('networkidle').catch(() => {})
  await page.waitForTimeout(600)
  await page.screenshot({ path: `${OUT}/${name}.png`, fullPage: true })
  const text = (await page.locator('#root').innerText()).trim()
  if (text.length < 20) problems.push(`${name}: page looks blank`)
  if (/Something went wrong|could not load/i.test(text)) problems.push(`${name}: shows an error state`)
  log(`shot ${name}  ${page.url().replace(BASE, '')}`)
}

async function visit(page, path, name) {
  await page.goto(BASE + path)
  await shot(page, name)
}

async function step(name, fn) {
  try {
    await fn()
  } catch (e) {
    problems.push(`STEP FAILED ${name}: ${e.message.split('\n')[0]}`)
    log(`FAILED ${name}: ${e.message.split('\n')[0]}`)
  }
}

// ---------------------------------------------------------------- a listing that needs review (demo restaurant is unverified)
const donor = await as('demo-restaurant@example.com')
const title = `Veg pulao (admin test ${Date.now().toString().slice(-5)})`
await step('donor creates a listing for review', async () => {
  const now = Date.now()
  const res = await donor.ctx.request.post(`${BASE}/api/donations`, {
    data: {
      title, description: 'Admin review test.', category: 'PREPARED_MEALS', foodType: 'PREPARED', diet: 'VEG', quantity: 8, unit: 'SERVINGS',
      estimatedWeightKg: 3, preparedAt: new Date(now - 3_600_000).toISOString(), bestBefore: null, collectBy: new Date(now + 2 * 3_600_000).toISOString(),
      storage: 'ROOM_TEMPERATURE', allergens: [], hygieneAttested: true, pickupAddress: '12 MG Road', city: 'Bengaluru', latitude: 12.9756, longitude: 77.6066,
      pickupInstructions: null, confirmNotDuplicate: true,
    },
  })
  if (!res.ok()) throw new Error(`create -> ${res.status()} ${await res.text()}`)
  const body = await res.json()
  log(`listing ${body.donation.id} status ${body.donation.status}`)
  if (body.donation.status !== 'PENDING_REVIEW') problems.push(`expected PENDING_REVIEW, got ${body.donation.status}`)
})

// ---------------------------------------------------------------- admin
const admin = await as(process.env.FR_ADMIN_EMAIL, process.env.FR_ADMIN_PASSWORD)
const p = admin.page

await step('queues', async () => {
  await visit(p, '/admin', 'a01-queues')
  await p.getByText('Listings to review').waitFor()
})

await step('listing review: approve', async () => {
  await visit(p, '/admin/listings', 'a02-listing-review')
  const card = p.locator('li', { hasText: title })
  await card.getByRole('button', { name: 'Approve' }).click()
  await p.getByText('Listing approved and published.').waitFor()
  await shot(p, 'a03-listing-approved')
  const pub = await admin.ctx.request.get(`${BASE}/api/public/donations?size=50`)
  const items = (await pub.json()).items
  if (!items.some((d) => d.title === title)) problems.push('approved listing is not public')
})

await step('organizations + user detail + verify/reject', async () => {
  // The admin UI can only verify or reject (no way back to pending), so the reject half only runs while the
  // demo organization is still PENDING. To rerun it, reset in the local DB:
  //   UPDATE organizations SET verification_status='PENDING' WHERE name='Annapoorna Kitchen';
  const orgs = (await (await admin.ctx.request.get(`${BASE}/api/admin/organizations?type=BUSINESS&size=50`)).json()).items
  const pending = orgs.find((x) => x.organization.name === 'Annapoorna Kitchen')?.organization.verificationStatus === 'PENDING'
  await visit(p, '/admin/organizations', 'a04-orgs-pending')
  await p.locator('select').nth(1).selectOption('')
  await shot(p, 'a05-orgs-all')
  await p.getByRole('link', { name: /Annapoorna Kitchen/ }).first().click()
  await p.getByText('Verification decision').waitFor()
  await shot(p, 'a06-user-detail-org')
  const form = p.locator('div', { has: p.getByRole('heading', { name: 'Verification decision' }) }).last()
  const save = form.getByRole('button', { name: 'Save decision' })
  // No documents uploaded: verifying must be blocked.
  await form.locator('select').selectOption('VERIFIED')
  if (!(await save.isDisabled())) problems.push('verify without documents was not blocked')
  if (pending) {
    await form.locator('select').selectOption('REJECTED')
    await save.click()
    await p.getByText('Write a reason before rejecting.').waitFor()
    await form.locator('textarea').fill('Admin e2e test: please upload your FSSAI licence.')
    await save.click()
    await p.getByText('Decision saved.').first().waitFor()
    await p.waitForTimeout(800)
  } else log('  (organization not PENDING: reject check skipped)')
  await shot(p, 'a07-user-detail-history')
})

await step('volunteers', async () => {
  await visit(p, '/admin/volunteers', 'a08-volunteers-pending')
  await p.locator('select').first().selectOption('VERIFIED')
  await p.getByText('Meera Iyer').first().waitFor()
  await shot(p, 'a09-volunteers-verified')
})

await step('users + suspend/reactivate', async () => {
  await visit(p, '/admin/users', 'a10-users')
  await p.getByLabel('Name, email or phone').fill('demo-volunteer')
  await p.getByRole('button', { name: 'Search' }).click()
  await p.getByRole('link', { name: 'Meera Iyer' }).first().click()
  await p.getByRole('button', { name: 'Suspend' }).click()
  await p.getByRole('dialog').locator('textarea').fill('Admin e2e test suspension.')
  await shot(p, 'a11-suspend-dialog', false)
  await p.getByRole('dialog').getByRole('button', { name: 'Suspend account' }).click()
  await p.getByText(/Account suspended/).waitFor()
  await p.getByRole('button', { name: 'Reactivate' }).click()
  await p.getByRole('dialog').locator('textarea').fill('Admin e2e test: reactivated.')
  await p.getByRole('dialog').getByRole('button', { name: 'Reactivate account' }).click()
  await p.getByText('Account reactivated.').waitFor()
  await shot(p, 'a12-user-reactivated')
})

await step('complaints', async () => {
  await visit(p, '/admin/complaints', 'a13-complaints')
  await p.locator('select').first().selectOption('')
  await shot(p, 'a14-complaints-all')
})

await step('missions', async () => {
  await visit(p, '/admin/missions', 'a15-missions')
  const first = p.locator('a[href^="/admin/missions/"]').first()
  if (await first.count()) {
    await first.click()
    await shot(p, 'a16-mission-detail')
    if (!(await p.getByRole('link', { name: /missions/i }).first().getAttribute('href'))?.startsWith('/admin')) problems.push('mission back link not admin')
  }
})

await step('analytics', async () => {
  await visit(p, '/admin/analytics', 'a17-analytics')
  const csv = await admin.ctx.request.get(`${BASE}/api/admin/reports/organizations.csv?days=90`)
  if (!csv.ok()) problems.push(`organizations.csv -> ${csv.status()}`)
})

await step('audit', async () => {
  await visit(p, '/admin/audit', 'a18-audit')
  await p.getByLabel(/Filter by action/).fill('suspend')
  await p.getByRole('button', { name: 'Search' }).click()
  await shot(p, 'a19-audit-filtered')
})

await step('notifications + profile', async () => {
  await visit(p, '/admin/notifications', 'a20-notifications')
  await visit(p, '/admin/profile', 'a21-profile')
})

await step('mobile queues', async () => {
  await p.setViewportSize({ width: 390, height: 844 })
  await visit(p, '/admin', 'a22-mobile-queues')
})

await step('role guard: donor cannot open /admin', async () => {
  await donor.page.goto(BASE + '/admin')
  await donor.page.waitForTimeout(1200)
  if (!donor.page.url().endsWith('/dashboard')) problems.push(`donor at /admin landed on ${donor.page.url()}`)
})

await browser.close()
log('\nPROBLEMS: ' + (problems.length ? '\n- ' + problems.join('\n- ') : 'none'))
