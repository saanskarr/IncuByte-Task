import programme from '../../shared/programme.json'

function eveningIn(days) {
  const date = new Date()
  date.setDate(date.getDate() + days)
  date.setHours(19, 30, 0, 0)
  return date.toISOString()
}

export const previewEvents = programme.map(({ days_ahead, ...event }) => ({
  ...event,
  id: event.event_code,
  starts_at: eveningIn(days_ahead)
}))

export function previewMatches(event, filters) {
  const textFields = ['name', 'venue', 'category']
  if (textFields.some(key => !event[key].toLowerCase().includes((filters[key] || '').trim().toLowerCase()))) return false
  const date = new Date(event.starts_at)
  const localDay = [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-')
  return (!filters.date_from || localDay >= filters.date_from) &&
    (!filters.date_to || localDay <= filters.date_to) &&
    (!filters.min_price || event.ticket_price >= Number(filters.min_price)) &&
    (!filters.max_price || event.ticket_price <= Number(filters.max_price))
}
