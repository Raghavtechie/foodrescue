// End-to-end check of the FoodRescue dashboard through the real UI, in headless Edge.
// Usage: node run.mjs <outDir>
import { chromium } from 'playwright-core'
import { mkdirSync } from 'node:fs'

const BASE = 'http://localhost:5173'
const OUT = process.argv[2] ?? './shots'
const PW = 'DemoPass12345'
mkdirSync(OUT, { recursive: true })

const problems = []
const log = (...a) => console.log(...a)

const browser = await chromium.launch({ channel: 'msedge', headless: true, args: ['--disable-gpu'] })

async function as(email) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, locale: 'en-IN' })
  const res = await ctx.request.post(`${BASE}/api/auth/login`, { data: { email, password: PW } })
  if (!res.ok()) throw new Error(`login ${email} -> ${res.status()} ${await res.text()}`)
  const page = await ctx.newPage()
  page.on('pageerror', (e) => problems.push(`[${email}] page error: ${e.message}`))
  page.on('console', (m) => {
    if (m.type() === 'error' && !/WebSocket|ws\/notifications|tile\.openstreetmap/i.test(m.text())) problems.push(`[${email}] console: ${m.text()}`)
  })
  return { ctx, page }
}

async function settle(page) {
  await page.waitForLoadState('networkidle').catch(() => {})
  await page.waitForTimeout(600)
}

async function shot(page, name, full = true) {
  await settle(page)
  await page.screenshot({ path: `${OUT}/${name}.png`, fullPage: full })
  const blank = (await page.locator('#root').innerText()).trim().length < 20
  if (blank) problems.push(`${name}: page looks blank`)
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

// ---------------------------------------------------------------- donor
const donor = await as('demo-restaurant@example.com')
let newListing = null
await step('donor pages', async () => {
  await visit(donor.page, '/dashboard', '01-donor-overview')
  await visit(donor.page, '/dashboard/donations', '02-donor-listings')
  await visit(donor.page, '/dashboard/organization', '03-donor-organization')
  await visit(donor.page, '/dashboard/profile', '04-donor-profile')
})
await step('donor creates a listing through the form', async () => {
  const p = donor.page
  await p.goto(BASE + '/dashboard/donations/new')
  await settle(p)
  await p.getByLabel('What are you sharing?').fill(`Dal makhani and jeera rice (test ${Date.now() % 100000})`)
  await p.getByLabel('Quantity', { exact: true }).fill('30')
  await p.getByLabel('Pickup address').fill('14 MG Road, Bengaluru')
  await p.getByLabel(/I confirm the food was prepared/).check()
  await shot(p, '05-donor-new-listing-form')
  await p.getByRole('button', { name: 'Publish listing' }).click()
  const dup = p.getByLabel('This is a different listing, post it anyway.')
  if (await dup.waitFor({ timeout: 4000 }).then(() => true).catch(() => false)) {
    await shot(p, '05b-donor-duplicate-warning')
    await dup.check()
    await p.getByRole('button', { name: 'Publish listing' }).click()
  }
  await p.waitForURL(/\/dashboard\/donations\/[0-9a-f-]{36}$/, { timeout: 15000 })
  newListing = p.url().split('/').pop()
  await shot(p, '06-donor-listing-created')
})
await step('admin approves the listing (unverified business listings are reviewed)', async () => {
  const ctx = await browser.newContext()
  const login = await ctx.request.post(`${BASE}/api/auth/login`, { data: { email: process.env.FR_ADMIN_EMAIL, password: process.env.FR_ADMIN_PASSWORD } })
  if (!login.ok()) throw new Error(`admin login -> ${login.status()}`)
  const r = await ctx.request.post(`${BASE}/api/admin/donations/${newListing}/review`, { data: { approve: true, notes: 'E2E check' } })
  if (!r.ok()) throw new Error(`approve -> ${r.status()} ${await r.text()}`)
  await ctx.close()
  log('admin approved the listing')
})

// ---------------------------------------------------------------- NGO reserves and arranges a pickup
const ngo = await as('demo-ngo@example.com')
let missionId = null
await step('ngo overview', async () => visit(ngo.page, '/dashboard', '07-ngo-overview'))
await step('ngo reserves the new listing', async () => {
  const p = ngo.page
  await p.goto(`${BASE}/donations/${newListing}`)
  await settle(p)
  await p.getByRole('button', { name: 'Reserve', exact: true }).click()
  await p.getByLabel('How much do you need?').fill('5')
  await shot(p, '08-ngo-reserve-dialog', false)
  await p.locator('dialog').getByRole('button', { name: 'Reserve', exact: true }).click()
  await p.waitForURL(/\/dashboard\/reservations/, { timeout: 15000 })
  await shot(p, '09-ngo-reservations')
})
await step('ngo arranges a volunteer pickup', async () => {
  const p = ngo.page
  await p.getByRole('button', { name: 'Arrange pickup' }).first().click()
  await shot(p, '10-ngo-arrange-dialog', false)
  await p.getByRole('button', { name: 'Create mission' }).click()
  await p.waitForURL(/\/dashboard\/missions\/[0-9a-f-]{36}$/, { timeout: 15000 })
  missionId = p.url().split('/').pop()
  await shot(p, '11-ngo-mission-pending')
})

// ---------------------------------------------------------------- volunteer accepts and delivers
const vol = await as('demo-volunteer@example.com')
await step('volunteer overview + profile', async () => {
  await visit(vol.page, '/dashboard', '12-volunteer-overview')
  await visit(vol.page, '/dashboard/volunteer', '13-volunteer-profile')
})
await step('volunteer accepts the mission', async () => {
  const p = vol.page
  await p.goto(BASE + '/dashboard/opportunities')
  await shot(p, '14-volunteer-opportunities')
  await p.getByRole('button', { name: 'Accept mission' }).first().click()
  await p.waitForURL(/\/dashboard\/missions\/[0-9a-f-]{36}$/, { timeout: 15000 })
  await shot(p, '15-volunteer-mission-accepted')
})
await step('volunteer moves the mission to delivered', async () => {
  const p = vol.page
  for (const label of ['Start pickup', 'Mark as collected', 'Mark as delivered']) {
    await p.getByRole('button', { name: label }).click()
    await p.getByRole('button', { name: label }).waitFor({ state: 'detached', timeout: 15000 })
    await settle(p)
  }
  await shot(p, '16-volunteer-delivered')
})

// ---------------------------------------------------------------- NGO confirms and rates
await step('ngo confirms receipt and sees ratings', async () => {
  const p = ngo.page
  await p.goto(`${BASE}/dashboard/missions/${missionId}`)
  await settle(p)
  await p.getByRole('button', { name: 'Confirm we received it' }).click()
  await p.getByRole('button', { name: 'Confirm we received it' }).waitFor({ state: 'detached', timeout: 15000 })
  await shot(p, '17-ngo-mission-confirmed')
})
await step('ngo inbox pages', async () => {
  await visit(ngo.page, '/dashboard/notifications', '18-ngo-notifications')
  await visit(ngo.page, `/dashboard/complaints?new=1&donationId=${newListing}`, '19-ngo-report-form')
  await visit(ngo.page, '/dashboard/missions', '20-ngo-missions')
})

// ---------------------------------------------------------------- donor sees the outcome
await step('donor sees the completed rescue', async () => {
  await visit(donor.page, `/dashboard/donations/${newListing}`, '21-donor-listing-after')
  await visit(donor.page, '/dashboard', '22-donor-overview-after')
})

// ---------------------------------------------------------------- guards and mobile
await step('role guard: volunteer opening donor page', async () => {
  await vol.page.goto(BASE + '/dashboard/donations')
  await settle(vol.page)
  if (!/\/dashboard$/.test(vol.page.url())) problems.push(`guard: volunteer stayed on ${vol.page.url()}`)
})
await step('mobile layout', async () => {
  const m = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, locale: 'en-IN' })
  await m.request.post(`${BASE}/api/auth/login`, { data: { email: 'demo-ngo@example.com', password: PW } })
  const p = await m.newPage()
  await p.goto(BASE + '/dashboard')
  await shot(p, '23-mobile-ngo-overview', false)
  await m.close()
})

await browser.close()
log('\nPROBLEMS:', problems.length ? '\n- ' + problems.join('\n- ') : 'none')
