import React, { useState } from 'react'
import { bookingState, canCancel, dateLabel, money } from './booking'

export function SearchForm({ onSearch }) {
  const [error, setError] = useState('')
  const [expanded, setExpanded] = useState(false)
  const [filterCount, setFilterCount] = useState(0)
  function submit(e) {
    e.preventDefault()
    const fields = Object.fromEntries(new FormData(e.currentTarget))
    if (fields.date_from && fields.date_to && fields.date_from > fields.date_to) {
      setError('End date must be on or after the start date.')
      return
    }
    if (fields.min_price && fields.max_price && Number(fields.min_price) > Number(fields.max_price)) {
      setError('Maximum price must be at least the minimum price.')
      return
    }
    setError('')
    setFilterCount(Object.entries(fields).filter(([key, value]) => key !== 'name' && value.trim()).length)
    onSearch(fields)
    setExpanded(false)
  }
  return <form role="search" onSubmit={submit} className="search" onReset={() => { setError(''); setFilterCount(0); onSearch({}) }}>
    <div className="search-main">
      <label className="query"><span className="sr-only">Event name</span>
        <input type="search" name="name" placeholder="Search by event name" /></label>
      <button className="search-submit">Search</button>
      <button type="button" className="filter-toggle" aria-expanded={expanded} aria-controls="event-filters" onClick={() => setExpanded(!expanded)}>
        <span className="slider-icon" aria-hidden="true" />Filters{filterCount > 0 && ` (${filterCount})`}
      </button>
    </div>
    <div id="event-filters" className="filter-grid" hidden={!expanded}>
      <label>Venue<input name="venue" /></label><label>Category<input name="category" /></label>
      <label>From date<input type="date" name="date_from" /></label><label>To date<input type="date" name="date_to" /></label>
      <label>Min price (₹)<input type="number" min="0" step=".01" name="min_price" /></label>
      <label>Max price (₹)<input type="number" min="0" step=".01" name="max_price" /></label>
      <button className="outline">Apply filters</button><button className="link" type="reset">Clear search</button>
    </div>
    {error && <p role="alert" className="error">{error}</p>}
  </form>
}

const artwork = { concert: 'jazz', theatre: 'theatre', conference: 'design' }

export function EventCard({ event, now, signedIn, admin, open }) {
  const blocked = bookingState(event, 1, now)
  const category = event.category.toLowerCase()
  const demo = /^DEMO-(JAM|IMPROV)-/.exec(event.event_code || '')?.[1]
  const cover = { JAM: 'acoustic', IMPROV: 'improv' }[demo] || artwork[category]
  const image = event.image_url || (cover && '/artwork/' + cover + '.webp')
  const date = new Date(event.starts_at)
  return <article className="card">
    <div className="poster">
      {image && <img src={image} alt="" loading="lazy" />}
      <span className="category">{event.category}</span>
    </div>
    <div className="card-info">
      <time dateTime={event.starts_at} className="date-tab">
        <span>{date.toLocaleString('en-IN', { month: 'short' })}</span>
        <strong>{date.getDate()}</strong>
      </time>
      <div className="event-text">
        <p className="schedule">{date.toLocaleDateString('en-IN', {weekday: 'long'})} at {date.toLocaleTimeString('en-IN', {hour: 'numeric', minute: '2-digit'})}</p>
        <h3>{event.name}</h3><p className="venue">{event.venue}</p>
      </div>
    </div>
    <div className="card-foot"><div><strong>{money(event.ticket_price)}</strong><small>{event.seats_available} seats left</small></div>
      <button className="book" disabled={Boolean(blocked)} onClick={() => open(signedIn ? { type: 'book', event } : { type: 'login' })}>{blocked || (signedIn ? 'Book tickets' : 'Sign in to book')}</button>
    </div>
    {admin && <div className="admin-row">{[['edit','Edit event'],['seats','Add seats'],['delete','Delete']].map(([type, label]) =>
      <button className="link" key={type} onClick={() => open({type, event})}>{label}</button>)}</div>}
  </article>
}

export function BookingRow({ booking, now, open }) {
  return <article className="booking-row">
    <div><span>{booking.status}</span><h2>{booking.event.name}</h2>
      <p>{dateLabel(booking.event.starts_at)} at {booking.event.venue}</p></div>
    <div><strong>{money(booking.total_price)}</strong><small>{booking.tickets} {booking.tickets === 1 ? 'ticket' : 'tickets'}</small></div>
    {canCancel(booking, now) && <button className="outline" onClick={() => open({type: 'cancel', booking})}>Cancel booking</button>}
  </article>
}
