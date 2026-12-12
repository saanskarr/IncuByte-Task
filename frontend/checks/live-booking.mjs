import assert from 'node:assert/strict'
import { execFileSync, spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'

const root = fileURLToPath(new URL('../../', import.meta.url))
const scratch = await mkdtemp(join(tmpdir(), 'house-list-e2e-'))
const env = { ...process.env, HOUSE_LIST_DB: join(scratch, 'live.sqlite3') }
const python = process.env.PYTHON || 'python3'
const errors = []
let server, browser

async function start(port = '0') {
  server = spawn(python, ['-m', 'uvicorn', 'backend.main:app', '--host', '127.0.0.1', '--port', port],
    { cwd: root, env, stdio: ['ignore', 'ignore', 'pipe'] })
  return new Promise((resolve, reject) => {
    let logs = ''
    const timeout = setTimeout(() => reject(Error('FastAPI startup timed out. ' + logs)), 15000)
    server.once('error', err => { clearTimeout(timeout); reject(err) })
    server.once('exit', code => { clearTimeout(timeout); reject(Error('FastAPI exited (' + code + '). ' + logs)) })
    server.stderr.on('data', data => {
      logs += data
      const url = logs.match(/Uvicorn running on (http:\/\/127\.0\.0\.1:\d+)/)
      if (url) { clearTimeout(timeout); resolve(url[1]) }
    })
  })
}

async function stop() {
  if (!server?.pid || server.exitCode !== null || server.signalCode !== null) return
  const exit = once(server, 'exit')
  server.kill('SIGTERM')
  await exit
}

try {
  const origin = await start()
  browser = await chromium.launch({ headless: true, channel: 'chrome' })
  const page = await browser.newPage()
  page.on('pageerror', err => errors.push(err.message))
  page.on('response', res => {
    if (res.url().startsWith(origin + '/api/') && !res.ok()) errors.push(res.status() + ' ' + res.url())
  })
  const button = name => page.getByRole('button', { name, exact: true })
  const dialog = page.getByRole('dialog')
  const password = 'sample-test-password'
  async function register(email) {
    await button('Sign in').click()
    await dialog.getByRole('button', { name: 'Create account' }).click()
    await dialog.getByLabel('Email').fill(email)
    await dialog.getByLabel('Password').fill(password)
    await dialog.getByRole('button', { name: 'Create account' }).click()
    await dialog.getByText('Account created.', { exact: false }).waitFor()
  }
  async function signIn() {
    await dialog.getByLabel('Password').fill(password)
    await dialog.getByRole('button', { name: 'Sign in', exact: true }).click()
    await button('Sign out').waitFor()
  }

  await page.goto(origin)
  await register('organiser@example.com')
  execFileSync(python, ['-m', 'backend.manage', 'organiser@example.com'], { cwd: root, env })
  await signIn()
  await button('Add event').click()
  const evening = new Date()
  evening.setDate(evening.getDate() + 5)
  evening.setHours(19, 30, 0, 0)
  const localTime = new Date(evening.getTime() - evening.getTimezoneOffset() * 60000).toISOString().slice(0, 16)
  const fields = {
    'Event name': 'Studio Sessions', 'Event code': 'STUDIO', Venue: 'Studio A', Category: 'Concert',
    'Local date and time': localTime, 'Ticket price (₹)': '125.50', 'Available seats': '2'
  }
  for (const [label, value] of Object.entries(fields)) {
    await dialog.getByLabel(label, { exact: true }).fill(value)
  }
  const dateField = dialog.getByLabel('Local date and time')
  const oldDate = '2020-01-01T19:30'
  await dateField.fill(oldDate)
  await dialog.getByRole('button', { name: 'Add event' }).click()
  await dialog.getByText('Choose a future date and time for the new event.').waitFor()
  await dateField.fill(localTime)
  await dialog.getByRole('button', { name: 'Add event' }).click()
  const studioCard = page.getByRole('article').filter({ hasText: 'Studio Sessions' })
  await studioCard.getByRole('button', { name: 'Edit event' }).click()
  await dateField.fill(oldDate)
  await dialog.getByRole('button', { name: 'Edit event' }).click()
  await studioCard.waitFor({ state: 'hidden' })
  await button('Show past events').click()
  await studioCard.getByRole('button', { name: 'Edit event' }).click()
  await dateField.fill(localTime)
  await dialog.getByRole('button', { name: 'Edit event' }).click()
  await page.getByRole('heading', { name: 'Upcoming events' }).waitFor()
  await studioCard.waitFor()
  await button('Sign out').click()

  await register('customer@example.com')
  await signIn()
  const jazz = page.getByRole('article').filter({ hasText: 'After Hours Jazz Club' })
  await jazz.getByRole('button', { name: 'Book tickets' }).waitFor()
  await page.getByRole('searchbox').fill('Studio')
  await button('Search').click()
  const studio = page.getByRole('article').filter({ hasText: 'Studio Sessions' })
  await studio.getByRole('button', { name: 'Book tickets' }).click()
  await dialog.getByLabel('Tickets', { exact: true }).fill('2')
  await dialog.getByText('Total ₹251').waitFor()
  await button('Confirm booking').click()
  const soldOut = studio.getByRole('button', { name: 'Sold out' })
  await soldOut.waitFor()
  assert.ok(await soldOut.isDisabled())
  await button('My bookings').click()
  const reservation = page.locator('.booking-row')
  await reservation.getByText('confirmed', { exact: true }).waitFor()
  assert.equal(await reservation.locator('strong').innerText(), '₹251')

  await stop()
  await start(new URL(origin).port)
  await page.reload()
  await button('My bookings').click()
  await reservation.getByText('2 tickets', { exact: true }).waitFor()
  await reservation.getByRole('button', { name: 'Cancel booking' }).click()
  await dialog.getByRole('button', { name: 'Cancel booking' }).click()
  await reservation.getByText('cancelled', { exact: true }).waitFor()
  assert.equal(await button('Cancel booking').count(), 0)
  await button('Programme').click()
  await page.getByText('2 seats left', { exact: true }).waitFor()
  assert.deepEqual(errors, [])
  console.log('Live booking passed. Two seats sold for ₹251, survived a server restart, and returned to inventory after cancellation.')
} finally {
  await browser?.close()
  await stop()
  await rm(scratch, { recursive: true, force: true })
}
