// End-to-end checks of the flows run.mjs and admin.mjs do not cover, in headless Edge:
// individual (home) donor + editing a listing, recipient self-pickup, business document upload + admin verification,
// and the Hindi text of the signed-in screens. Uses its own demo accounts so the main demo data is not changed.
// Usage: node more.mjs <outDir>   (needs FR_ADMIN_EMAIL and FR_ADMIN_PASSWORD; backend with DEV_MAIL_LINKS=true)
import { chromium } from 'playwright-core'
import { mkdirSync } from 'node:fs'

const BASE = 'http://localhost:5173'
const OUT = process.argv[2] ?? './shots-more'
const PW = 'DemoPass12345'
mkdirSync(OUT, { recursive: true })

const problems = []
const log = (...a) => console.log(...a)
const browser = await chromium.launch({ channel: 'msedge', headless: true, args: ['--disable-gpu'] })

/** Registers (and confirms the email of) a demo account, or signs in if it already exists. */
async function account(body) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, locale: 'en-IN' })
  const reg = await ctx.request.post(`${BASE}/api/auth/register`, {
    data: { password: PW, phone: '+91 98765 43210', city: 'Bengaluru', latitude: 12.97, longitude: 77.59, acceptTerms: true, ...body },
  })
  if (reg.ok()) {
    const url = (await reg.json()).devVerificationUrl ?? ''
    const token = decodeURIComponent(/token=([^&]+)/.exec(url)?.[1] ?? '')
    if (!token) problems.push(`${body.email}: no dev verification link (is DEV_MAIL_LINKS=true?)`)
    else await ctx.request.post(`${BASE}/api/auth/verify-email`, { data: { token } })
  }
  const res = await ctx.request.post(`${BASE}/api/auth/login`, { data: { email: body.email, password: PW } })
  if (!res.ok()) throw new Error(`login ${body.email} -> ${res.status()} ${await res.text()}`)
  return withPage(ctx, body.email)
}

async function login(email, password, lang) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, locale: 'en-IN' })
  if (lang) await ctx.addInitScript((l) => localStorage.setItem('fr.lang', l), lang)
  const res = await ctx.request.post(`${BASE}/api/auth/login`, { data: { email, password } })
  if (!res.ok()) throw new Error(`login ${email} -> ${res.status()} ${await res.text()}`)
  return withPage(ctx, email)
}

async function withPage(ctx, who) {
  const page = await ctx.newPage()
  page.on('pageerror', (e) => problems.push(`[${who}] page error: ${e.message}`))
  page.on('console', (m) => {
    if (m.type() === 'error' && !/WebSocket|ws\/notifications|tile\.openstreetmap/i.test(m.text())) problems.push(`[${who}] console: ${m.text()}`)
  })
  page.on('response', (r) => { if (r.status() >= 400 && r.url().includes('/api/')) log(`  HTTP ${r.status()} ${r.request().method()} ${r.url().replace(BASE, '')}`) })
  return { ctx, page }
}

async function shot(page, name, full = true) {
  await page.waitForLoadState('networkidle').catch(() => {})
  await page.waitForTimeout(600)
  await page.screenshot({ path: `${OUT}/${name}.png`, fullPage: full })
  const text = (await page.locator('#root').innerText()).trim()
  if (text.length < 20) problems.push(`${name}: page looks blank`)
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

const admin = await login(process.env.FR_ADMIN_EMAIL, process.env.FR_ADMIN_PASSWORD)

// ---------------------------------------------------------------- individual donor: post, edit while in review
const home = await account({ email: 'demo-home@example.com', fullName: 'Kavya Nair', role: 'INDIVIDUAL_DONOR' })
let listingId = null
const title = `Home-made idli (test ${Date.now().toString().slice(-5)})`
await step('home donor posts a listing (goes to review)', async () => {
  await visit(home.page, '/dashboard', 'm01-home-overview')
  const now = Date.now()
  const res = await home.ctx.request.post(`${BASE}/api/donations`, {
    data: {
      title, description: 'Made this morning.', category: 'PREPARED_MEALS', foodType: 'PREPARED', diet: 'VEG', quantity: 10, unit: 'SERVINGS',
      estimatedWeightKg: 2, preparedAt: new Date(now - 3_600_000).toISOString(), bestBefore: null, collectBy: new Date(now + 2 * 3_600_000).toISOString(),
      storage: 'ROOM_TEMPERATURE', allergens: [], hygieneAttested: true, pickupAddress: '3 Church Street', city: 'Bengaluru', latitude: 12.9751, longitude: 77.6036,
      pickupInstructions: 'Ring the bell twice.', confirmNotDuplicate: true,
    },
  })
  if (!res.ok()) throw new Error(`create -> ${res.status()} ${await res.text()}`)
  const d = (await res.json()).donation
  listingId = d.id
  if (d.status !== 'PENDING_REVIEW') problems.push(`home listing: expected PENDING_REVIEW, got ${d.status}`)
  await visit(home.page, `/dashboard/donations/${listingId}`, 'm02-home-manage-in-review')
})

await step('home donor edits the listing', async () => {
  const p = home.page
  await p.getByRole('link', { name: 'Edit' }).first().click()
  await p.waitForURL(/\/edit$/)
  await p.getByLabel(/^Description/).fill('Made this morning. Soft idli with coconut chutney, packed in steel boxes.')
  await shot(p, 'm03-home-edit-form')
  await p.getByRole('button', { name: 'Save changes' }).click()
  await p.waitForURL(new RegExp(`/dashboard/donations/${listingId}$`), { timeout: 15000 })
  await shot(p, 'm04-home-after-edit')
  const d = await (await home.ctx.request.get(`${BASE}/api/public/donations/${listingId}`)).json()
  if (!d.description?.includes('coconut chutney')) problems.push('edit did not save the description')
})

await step('admin approves the home listing', async () => {
  const r = await admin.ctx.request.post(`${BASE}/api/admin/donations/${listingId}/review`, { data: { approve: true, notes: null } })
  if (!r.ok()) throw new Error(`approve -> ${r.status()} ${await r.text()}`)
})

// ---------------------------------------------------------------- recipient: reserve, self pickup to delivered
const rec = await account({ email: 'demo-recipient@example.com', fullName: 'Arjun Das', role: 'RECIPIENT' })
await step('recipient reserves and collects it themselves', async () => {
  const p = rec.page
  await visit(p, '/dashboard', 'm05-recipient-overview')
  await p.goto(`${BASE}/donations/${listingId}`)
  await p.getByRole('button', { name: 'Reserve', exact: true }).click()
  await p.getByLabel('How much do you need?').fill('2')
  await p.locator('dialog').getByRole('button', { name: 'Reserve', exact: true }).click()
  await p.waitForURL(/\/dashboard\/reservations/, { timeout: 15000 })
  await shot(p, 'm06-recipient-reservations')
  await p.getByRole('button', { name: 'Arrange pickup' }).first().click()
  await shot(p, 'm07-recipient-arrange-dialog', false)
  await p.getByRole('button', { name: 'Create mission' }).click()
  await p.waitForURL(/\/dashboard\/missions\/[0-9a-f-]{36}$/, { timeout: 15000 })
  for (const action of ['Start pickup', 'Mark as collected', 'Mark as delivered']) {
    await p.getByRole('button', { name: action }).click()
    await p.waitForTimeout(1200)
  }
  await shot(p, 'm08-recipient-mission-delivered')
  if (!(await p.getByText('Delivered').first().isVisible())) problems.push('self-pickup mission did not reach Delivered')
})

// ---------------------------------------------------------------- business: upload a document, admin verifies
const bakery = await account({
  email: 'demo-bakery@example.com', fullName: 'Farah Sheikh', role: 'BUSINESS_DONOR', organizationName: 'Demo Bakery', fssaiLicense: '10012345678901', address: '8 Residency Road, Bengaluru',
})
await step('business uploads a verification document', async () => {
  const p = bakery.page
  await visit(p, '/dashboard/organization', 'm09-bakery-organization')
  await p.getByLabel('Document type').selectOption('FSSAI_LICENCE')
  const pdf = Buffer.from('%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[]/Count 0>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n')
  await p.locator('input[type=file]').setInputFiles({ name: 'fssai-licence.pdf', mimeType: 'application/pdf', buffer: pdf })
  await p.getByText('Document uploaded.').first().waitFor({ timeout: 15000 })
  await shot(p, 'm10-bakery-document-uploaded')
})

await step('admin verifies the business', async () => {
  const p = admin.page
  await p.goto(`${BASE}/admin/organizations`)
  // The list shows PENDING by default; on a rerun the bakery is already verified, so show every status.
  await p.locator('select').nth(1).selectOption('')
  await p.getByRole('link', { name: 'Demo Bakery' }).first().click()
  // Each run uploads another copy, so the name can appear several times.
  await p.getByText('fssai-licence.pdf').first().waitFor()
  const form = p.locator('div', { has: p.getByRole('heading', { name: 'Verification decision' }) }).last()
  const verifiedNow = (await form.locator('select option').allTextContents()).every((o) => o !== 'Verified')
  if (verifiedNow) {
    log('  (Demo Bakery already verified)')
  } else {
    await form.locator('select').selectOption('VERIFIED')
    await form.getByRole('button', { name: 'Save decision' }).click()
    await p.getByText('Decision saved.').first().waitFor()
  }
  await shot(p, 'm11-admin-bakery-verified')
  const me = await (await bakery.ctx.request.get(`${BASE}/api/organizations/mine`)).json()
  if (me.verificationStatus !== 'VERIFIED') problems.push(`bakery organization is ${me.verificationStatus}, expected VERIFIED`)
})

// ---------------------------------------------------------------- Hindi: signed-in screens
const english = new Set()
async function hindi(page, path, name) {
  await page.goto(BASE + path)
  await shot(page, name)
  const lines = (await page.locator('main, header, nav, aside').allInnerTexts()).join('\n').split('\n').map((s) => s.trim()).filter(Boolean)
  for (const l of lines) {
    // Report lines made only of Latin words (3+ letters, 2+ words): likely untranslated copy. Data such as names may also appear.
    if (/^[A-Za-z][A-Za-z ,.'’:()-]*$/.test(l) && l.split(/\s+/).filter((w) => w.length >= 3).length >= 2) english.add(`${path}: ${l}`)
  }
}
await step('Hindi: donor, recipient and admin screens', async () => {
  const hBakery = await login('demo-bakery@example.com', PW, 'hi')
  for (const [path, name] of [['/dashboard', 'h01-donor-overview'], ['/dashboard/donations', 'h02-donor-listings'], ['/dashboard/donations/new', 'h03-donor-new'],
    ['/dashboard/organization', 'h04-donor-organization'], ['/dashboard/notifications', 'h05-notifications'], ['/dashboard/profile', 'h06-profile']]) await hindi(hBakery.page, path, name)
  const hRec = await login('demo-recipient@example.com', PW, 'hi')
  for (const [path, name] of [['/dashboard/reservations', 'h07-recipient-reservations'], ['/dashboard/missions', 'h08-recipient-missions'], ['/dashboard/complaints', 'h09-complaints']]) await hindi(hRec.page, path, name)
  const hVol = await login('demo-volunteer@example.com', PW, 'hi')
  for (const [path, name] of [['/dashboard/opportunities', 'h10-volunteer-open'], ['/dashboard/volunteer', 'h11-volunteer-profile']]) await hindi(hVol.page, path, name)
  const hAdmin = await login(process.env.FR_ADMIN_EMAIL, process.env.FR_ADMIN_PASSWORD, 'hi')
  for (const [path, name] of [['/admin', 'h12-admin-queues'], ['/admin/listings', 'h13-admin-listings'], ['/admin/users', 'h14-admin-users'],
    ['/admin/organizations', 'h15-admin-orgs'], ['/admin/complaints', 'h16-admin-reports'], ['/admin/analytics', 'h17-admin-analytics'], ['/admin/audit', 'h18-admin-audit']]) await hindi(hAdmin.page, path, name)
})

await browser.close()
log('\nENGLISH-LOOKING LINES ON HINDI SCREENS (review by hand; names and data are expected):\n' + [...english].join('\n'))
log('\nPROBLEMS: ' + (problems.length ? '\n- ' + problems.join('\n- ') : 'none'))
