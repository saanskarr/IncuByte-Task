export function bookingState(event, quantity, now = Date.now()) {
  if (Date.parse(event.starts_at) <= now) return 'Event started'
  if (event.seats_available === 0) return 'Sold out'
  const count = Number(quantity)
  if (!Number.isSafeInteger(count) || count < 1) return 'Choose a whole number of tickets'
  if (count > event.seats_available) return 'Too many tickets for the remaining seats'
  return ''
}

export function canCancel(booking, now = Date.now()) {
  return booking.status === 'confirmed' && Date.parse(booking.event.starts_at) > now
}

export function eventPath(filters) {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(filters)) {
    const trimmed = String(value ?? '').trim()
    if (trimmed) params.set(key, trimmed)
  }
  if (params.has('date_from') || params.has('date_to')) {
    params.set('timezone', Intl.DateTimeFormat().resolvedOptions().timeZone)
  }
  return params.size ? '/events/search?' + params : '/events'
}

export const money = value => new Intl.NumberFormat('en-IN', {
  style: 'currency', currency: 'INR', minimumFractionDigits: 0, maximumFractionDigits: 2
}).format(value)

export function dateLabel(value) {
  return new Date(value).toLocaleString('en-IN', {
    day: 'numeric', month: 'short', weekday: 'short', hour: 'numeric', minute: '2-digit'
  })
}
