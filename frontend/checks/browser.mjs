import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'

const browser = await chromium.launch({ channel: 'chrome', headless: true })
const page = await browser.newPage({ viewport: { width: 1360, height: 940 } })
const calls = []
const failures = []
page.on('pageerror', err => failures.push(err.message))
const event = {
  id: 17, event_code: 'JAZZ', name: 'After Hours Jazz Club', venue: 'The Piano Man, Delhi',
  category: 'Concert', ticket_price: 850, seats_available: 8,
  starts_at: new Date(Date.now() + 4 * 86400000).toISOString()
}
const booking = { id: 31, event, tickets: 2, total_price: 1700, status: 'confirmed' }
let role = 'user'
let bookingExists = false
let eventExists = true

await page.route('**/api/**', async route => {
  const req = route.request()
  const method = req.method()
  const path = new URL(req.url()).pathname.replace('/api', '')
  const body = req.postDataJSON()
  calls.push({ method, path, body })
  const send = json => route.fulfill({ json })
  if (path === '/auth/register') return send({ id: 3 })
  if (path === '/auth/login') return send({ access_token: 'test-token', user: { role } })
  if (req.headers().authorization !== 'Bearer test-token') failures.push('Missing bearer token')
  if (path === '/events' && method === 'POST') { eventExists = true; return send({ ...event, ...body }) }
  if (path === '/events' || path === '/events/search') return send(eventExists ? [event] : [])
  if (path === '/events/17/book') { bookingExists = true; return send(booking) }
  if (path === '/bookings/me') return send(bookingExists ? [booking] : [])
  if (path === '/bookings/31/cancel') { booking.status = 'cancelled'; return send(booking) }
  if (path === '/events/17/add-seats') { event.seats_available += body.seats; return send(event) }
  if (path === '/events/17' && method === 'PUT') { Object.assign(event, body); return send(event) }
  if (path === '/events/17' && method === 'DELETE') { eventExists = false; return route.fulfill({ status: 204 }) }
  failures.push(method + ' ' + path)
  return route.fulfill({ status: 404 })
})
const button = name => page.getByRole('button', { name, exact: true })
const dialog = page.getByRole('dialog')

async function authenticate() {
  await dialog.getByLabel('Email').fill('tester@example.test')
  await dialog.getByLabel('Password').fill('fixture-password')
  await dialog.getByRole('button', { name: 'Sign in', exact: true }).click()
  await button('Book tickets').waitFor()
}
async function capture(name, fullPage = true) {
  if (process.env.CAPTURE_SCREENSHOTS) {
    await page.screenshot({ path: new URL('../../docs/' + name + '.png', import.meta.url).pathname, fullPage })
  }
}
try {
  await page.goto(process.env.FRONTEND_URL || 'http://127.0.0.1:4197')
  await page.getByRole('heading', { name: 'Sample events' }).waitFor()
  assert.equal(await page.getByRole('article').count(), 3)
  assert.ok(await button('Sold out').isDisabled())
  await page.waitForFunction(() => [...document.images].every(img => img.complete && img.naturalWidth > 0))
  await capture('programme')
  await page.setViewportSize({ width: 390, height: 844 })
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))
  await capture('mobile', false)
  await button('Filters').click()
  await page.getByLabel('Venue', { exact: true }).fill('Mumbai')
  await button('Apply filters').click()
  assert.equal(await page.getByRole('article').count(), 1)
  await button('Filters (1)').click()
  await button('Clear search').click()
  await button('Filters').click()
  assert.equal(await page.getByRole('article').count(), 3)
  await page.getByRole('searchbox').fill('Jazz')
  await button('Search').click()
  assert.equal(await page.getByRole('article').count(), 1)
  assert.equal(calls.length, 0)
  await button('Sign in to book').click()
  await button('Create account').click()
  await dialog.getByLabel('Email').fill('tester@example.test')
  await dialog.getByLabel('Password').fill('fixture-password')
  await dialog.getByRole('button', { name: 'Create account', exact: true }).click()
  await dialog.getByText('Account created.', {exact: false}).waitFor()
  await authenticate()
  assert.equal(await button('Add event').count(), 0)
  await page.setViewportSize({ width: 1360, height: 940 })
  await button('Book tickets').click()
  await dialog.getByLabel('Tickets', { exact: true }).fill('2')
  await dialog.getByText('Total ₹1,700').waitFor()
  await button('Confirm booking').click()
  await page.getByText('Booking confirmed.', {exact: false}).waitFor()
  assert.deepEqual(calls.find(c => c.path.endsWith('/book')).body, { tickets: 2 })
  await button('My bookings').click()
  await button('Cancel booking').click()
  await dialog.getByRole('button', { name: 'Cancel booking' }).click()
  await page.locator('.booking-row').getByText('cancelled', { exact: true }).waitFor()
  assert.equal(await button('Cancel booking').count(), 0)
  await button('Sign out').click()
  role = 'admin'
  await button('Sign in').click()
  await authenticate()
  await button('Add seats').click()
  await dialog.getByLabel('Seats to add').fill('5')
  await dialog.getByRole('button', { name: 'Add seats' }).click()
  await page.getByText('13 seats left').waitFor()
  await button('Edit event').click()
  await dialog.getByLabel('Event name').fill('New billing')
  await dialog.getByRole('button', { name: 'Edit event' }).click()
  await page.getByRole('heading', { name: 'New billing' }).waitFor()
  await button('Delete').click()
  await dialog.getByRole('button', { name: 'Delete event' }).click()
  await page.getByText('No events match this search.').waitFor()
  await button('Add event').click()
  for (const [label, value] of Object.entries({
    'Event name': 'Late set', 'Event code': 'LATE', Venue: 'Studio', Category: 'Concert',
    'Local date and time': '2030-06-10T20:00', 'Ticket price (₹)': '115.50', 'Available seats': '10'
  })) await dialog.getByLabel(label, { exact: true }).fill(value)
  await dialog.getByRole('button', { name: 'Add event' }).click()
  await page.getByText('Event saved.', {exact: true}).waitFor()
  const created = calls.find(c => c.method === 'POST' && c.path === '/events').body
  assert.equal(created.ticket_price, 115.5)
  assert.equal(created.seats_available, 10)
  assert.deepEqual(failures, [])
  console.log('Passed desktop and mobile previews, search, registration, login, booking, cancellation and admin controls against API fixtures.')
} finally {
  await browser.close()
}
