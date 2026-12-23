// Takes screenshots of the main pages, the NGO dashboard (demo mode) and the Hindi home page at desktop and phone width: node look.mjs <output folder> [base url]
import { chromium } from 'playwright-core'

const [out, base = 'http://localhost:5173'] = process.argv.slice(2)
const pages = [['home', '/'], ['find', '/donations'], ['donors', '/donors'], ['impact', '/impact'], ['login', '/login']]
const browser = await chromium.launch({ channel: 'msedge' })
for (const [name, width, height] of [['desktop', 1366, 800], ['phone', 375, 750]]) {
  const page = await browser.newPage({ viewport: { width, height } })
  page.on('pageerror', (e) => console.log('ERROR', name, e.message))
  for (const [p, path] of pages) {
    await page.goto(base + path, { waitUntil: 'networkidle' })
    await page.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 600) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 60)) } scrollTo(0, 0) })
    await page.waitForTimeout(300)
    const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
    if (over > 0) console.log('SIDEWAYS SCROLL', name, path, over)
    if (name === 'phone') await page.screenshot({ path: `${out}/${p}-top.png` })
    await page.screenshot({ path: `${out}/${p}-${name}.png`, fullPage: true })
  }
  await page.goto(base + '/')
  await page.evaluate(() => fetch('/api/auth/demo-login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"role":"NGO"}' }))
  await page.goto(base + '/dashboard', { waitUntil: 'networkidle' })
  await page.screenshot({ path: `${out}/ngo-${name}.png`, fullPage: true })
  await page.context().clearCookies()
  await page.goto(base + '/')
  await page.getByRole('button', { name: name === 'phone' ? 'Menu' : 'हिं' }).first().click()
  if (name === 'phone') await page.getByRole('button', { name: 'हिं' }).first().click()
  await page.goto(base + '/', { waitUntil: 'networkidle' })
  await page.screenshot({ path: `${out}/hindi-${name}.png` })
  await page.close()
}
await browser.close()
