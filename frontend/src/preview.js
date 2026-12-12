function eveningIn(days) {
  const date = new Date()
  date.setDate(date.getDate() + days)
  date.setHours(19, 30, 0, 0)
  return date.toISOString()
}

export const previewEvents = [
  { id: 'sample-jazz', name: 'After Hours Jazz Club', venue: 'The Piano Man, Delhi', category: 'Concert', ticket_price: 850, seats_available: 18, starts_at: eveningIn(4) },
  { id: 'sample-design', name: 'Form & Function', venue: 'Capitol Complex, Chandigarh', category: 'Conference', ticket_price: 450, seats_available: 42, starts_at: eveningIn(7) },
  { id: 'sample-stage', name: 'Bodies in Motion', venue: 'Prithvi Theatre, Mumbai', category: 'Theatre', ticket_price: 650, seats_available: 0, starts_at: eveningIn(9) }
]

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
