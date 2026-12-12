import assert from 'node:assert/strict'
import test from 'node:test'
import { bookingState, canCancel, eventPath } from '../src/booking.js'

const now = Date.parse('2027-03-01T10:00:00Z')
const show = { starts_at: '2027-03-01T10:05:00Z', seats_available: 3 }

test('the last available seat can be booked', () => {
  assert.equal(bookingState(show, '3', now), '')
})
test('rejects zero, fractions, missing quantities and excess tickets', () => {
  for (const quantity of ['0', '-1', '1.5', '', '4']) {
    assert.ok(bookingState(show, quantity, now))
  }
})
test('closes sales exactly at the starting time and when sold out', () => {
  assert.equal(bookingState(show, 1, Date.parse(show.starts_at)), 'Event started')
  assert.equal(bookingState({ ...show, seats_available: 0 }, 1, now), 'Sold out')
})
test('only confirmed future bookings show a cancellation action', () => {
  const booking = { event: show, status: 'confirmed' }
  assert.equal(canCancel(booking, now), true)
  assert.equal(canCancel({ ...booking, status: 'cancelled' }, now), false)
  assert.equal(canCancel(booking, Date.parse(show.starts_at)), false)
})
test('empty filters use the list; search keeps zero prices and encodes names', () => {
  assert.equal(eventPath({ name: '  ' }), '/events')
  assert.equal(eventPath({ name: ' Night & Day ', max_price: '0' }), '/events/search?name=Night+%26+Day&max_price=0')
})

test('date filters tell the API which local calendar the customer is using', () => {
  const params = new URL(eventPath({ date_from: '2027-03-01' }), 'http://localhost').searchParams
  assert.equal(params.get('timezone'), Intl.DateTimeFormat().resolvedOptions().timeZone)
})
