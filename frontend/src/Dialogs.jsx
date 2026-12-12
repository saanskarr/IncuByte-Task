import React, { useEffect, useRef, useState } from 'react'
import { bookingState, dateLabel, money } from './booking'

export function Dialog({ title, onClose, children, busy }) {
  const element = useRef(null)
  useEffect(() => {
    const dialog = element.current
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return <dialog ref={element} aria-labelledby="dialog-title" onCancel={e => {
    e.preventDefault()
    if (!busy) onClose()
  }}>
    <div className="dialog-head"><h2 id="dialog-title">{title}</h2>
      <button className="quiet" aria-label="Close dialog" disabled={busy} onClick={onClose}>×</button>
    </div>
    {children}
  </dialog>
}

function localTime(iso) {
  if (!iso) return ''
  const date = new Date(iso)
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16)
}

function EventFields({ event = {} }) {
  return <div className="fields">
    <label>Event name<input name="name" defaultValue={event.name} required /></label>
    <label>Event code<input name="event_code" defaultValue={event.event_code} required /></label>
    <label>Venue<input name="venue" defaultValue={event.venue} required /></label>
    <label>Category<input name="category" defaultValue={event.category} required /></label>
    <label>Local date and time<input type="datetime-local" name="starts_at" defaultValue={localTime(event.starts_at)} required /></label>
    <label>Ticket price (₹)<input type="number" name="ticket_price" min="0" step=".01" defaultValue={event.ticket_price} required /></label>
    {event.id == null && <label>Available seats<input type="number" name="seats_available" min="0" step="1" required /></label>}
  </div>
}

const titles = {
  login: 'Sign in', register: 'Create account', book: 'Book tickets', cancel: 'Cancel booking',
  create: 'Add event', edit: 'Edit event', seats: 'Add seats', delete: 'Delete event'
}
const actions = { book: 'Confirm booking', cancel: 'Cancel booking', delete: 'Delete event' }

export function ActionDialog({ action, onClose, change, api, onLogin, onSuccess, now }) {
  const { type, event, booking } = action
  const [quantity, setQuantity] = useState('1')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const auth = type === 'register' || type === 'login'
  const invalid = type === 'book' && bookingState(event, quantity, now)

  async function submit(e) {
    e.preventDefault()
    if (busy || invalid) return
    const data = Object.fromEntries(new FormData(e.currentTarget))
    if (type === 'create' && new Date(data.starts_at).getTime() <= Date.now()) {
      setError('Choose a future date and time for the new event.')
      return
    }
    setBusy(true)
    setError('')
    try {
      if (auth) {
        if (type === 'register') {
          await api('/auth/register', { method: 'POST', body: data })
          change({ type: 'login', registered: true, email: data.email })
        } else {
          const session = await api('/auth/login', { method: 'POST', body: data })
          if (!session?.access_token || !session.user) throw new Error('The sign-in response is missing the token or user.')
          onLogin(session)
        }
        return
      }
      let path, body, method = 'POST', message
      switch (type) {
        case 'book':
          path = '/events/' + event.id + '/book'
          body = { tickets: Number(quantity) }
          message = 'Booking confirmed. Your tickets are in My bookings.'
          break
        case 'cancel':
          path = '/bookings/' + booking.id + '/cancel'
          message = 'Booking cancelled.'
          break
        case 'seats':
          path = '/events/' + event.id + '/add-seats'
          body = { seats: Number(data.seats) }
          message = 'Seats added.'
          break
        case 'delete':
          path = '/events/' + event.id
          method = 'DELETE'
          message = 'Event deleted.'
          break
        default:
          path = type === 'create' ? '/events' : '/events/' + event.id
          method = type === 'create' ? 'POST' : 'PUT'
          body = { ...data, starts_at: new Date(data.starts_at).toISOString(), ticket_price: Number(data.ticket_price) }
          if (type === 'create') body.seats_available = Number(data.seats_available)
          message = 'Event saved.'
      }
      const saved = await api(path, { method, body })
      onSuccess(message, saved)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return <Dialog title={titles[type]} onClose={onClose} busy={busy}>
    <form onSubmit={submit}>
      {action.registered && <p role="status">Account created. Sign in to see the live programme.</p>}
      {auth && <div className="fields">
        <label>Email<input type="email" name="email" autoComplete="email" defaultValue={action.email} required /></label>
        <label>Password<input type="password" name="password" minLength={type === 'register' ? 8 : 1} maxLength={256} autoComplete={type === 'register' ? 'new-password' : 'current-password'} required /></label>
      </div>}
      {event && <p className="summary"><strong>{event.name}</strong><br />{dateLabel(event.starts_at)}<br />{event.venue}</p>}
      {type === 'book' && <>
        <label>Tickets<input type="number" min="1" max={event.seats_available} step="1" value={quantity} onChange={e => setQuantity(e.target.value)} required /></label>
        <p>{invalid || 'Total ' + money(Number(quantity) * event.ticket_price)}</p>
      </>}
      {(type === 'edit' || type === 'create') && <EventFields event={event} />}
      {type === 'seats' && <label>Seats to add<input type="number" name="seats" min="1" step="1" required /></label>}
      {type === 'delete' && <p>This will remove this event from the programme.</p>}
      {type === 'cancel' && <p>Release {booking.tickets} {booking.tickets === 1 ? 'ticket' : 'tickets'} for {booking.event.name}?</p>}
      {error && <p role="alert" className="error">{error}</p>}
      <div className="dialog-actions"><button className="primary" disabled={busy || Boolean(invalid)}>{busy ? 'Working…' : actions[type] || titles[type]}</button>
        {auth && <button type="button" className="link" disabled={busy} onClick={() => change({ type: type === 'login' ? 'register' : 'login' })}>{type === 'login' ? 'Create account' : 'Sign in'}</button>}
      </div>
    </form>
  </Dialog>
}
