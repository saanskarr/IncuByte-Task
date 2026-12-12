import React, { useState } from 'react'
import { bookingState, canCancel, dateLabel, money } from './booking'

export function SearchForm({ onSearch }) {
  const [error, setError] = useState('')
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
    onSearch(fields)
  }
  return <form role="search" onSubmit={submit} className="search" onReset={() => { setError(''); onSearch({}) }}>
    <div className="search-main">
      <label className="query"><span className="sr-only">Event name</span>
        <input type="search" name="name" placeholder="Search by event name" /></label>
      <button className="primary">Search</button>
    </div>
    <details><summary>Filters</summary><div className="filter-grid">
      <label>Venue<input name="venue" /></label><label>Category<input name="category" /></label>
      <label>From date<input type="date" name="date_from" /></label><label>To date<input type="date" name="date_to" /></label>
      <label>Min price (₹)<input type="number" min="0" step=".01" name="min_price" /></label>
      <label>Max price (₹)<input type="number" min="0" step=".01" name="max_price" /></label>
      <button className="outline">Apply filters</button><button className="link" type="reset">Clear search</button>
    </div></details>
    {error && <p role="alert" className="error">{error}</p>}
  </form>
}

const artwork = { concert: 'jazz', theatre: 'theatre', conference: 'design' }

export function EventCard({ event, now, signedIn, admin, open }) {
  const blocked = bookingState(event, 1, now)
  const image = event.image_url || (artwork[event.category.toLowerCase()] && '/artwork/' + artwork[event.category.toLowerCase()] + '.webp')
  const date = new Date(event.starts_at)
  return <article className="card">
    <div className="poster">
      {image && <img src={image} alt="" loading="lazy" />}
      <time dateTime={event.starts_at} className="date-tab">
        <span>{date.toLocaleString('en-IN', { month: 'short' })}</span>
        <strong>{date.getDate()}</strong>
      </time>
    </div>
    <div className="card-meta"><span>{event.category}</span><span>{date.toLocaleTimeString('en-IN', {hour: 'numeric', minute: '2-digit'})}</span></div>
    <h2>{event.name}</h2><p className="venue">{event.venue}</p>
    <div className="card-foot"><div><strong>{money(event.ticket_price)}</strong><small>{event.seats_available} seats left</small></div>
      <button className="outline" disabled={Boolean(blocked)} onClick={() => open(signedIn ? { type: 'book', event } : { type: 'login' })}>{blocked || (signedIn ? 'Book tickets' : 'Sign in to book')}</button>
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
