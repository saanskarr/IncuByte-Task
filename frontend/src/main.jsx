import React, { useCallback, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { request } from './api'
import { eventPath } from './booking'
import { ActionDialog } from './Dialogs'
import { BookingRow, EventCard, SearchForm } from './Programme'
import { previewEvents, previewMatches } from './preview'
import './style.css'

function savedSession() {
  try {
    const saved = JSON.parse(sessionStorage.getItem('house-list-session'))
    return saved?.access_token && saved?.user ? saved : null
  } catch {
    return null
  }
}

function App() {
  const [session, setSession] = useState(savedSession)
  const [page, setPage] = useState('programme')
  const [filters, setFilters] = useState({})
  const [action, open] = useState(null)
  const [notice, setNotice] = useState('')
  const [revision, reload] = useState(0)
  const [result, setResult] = useState(null)
  const [now, setNow] = useState(Date.now)
  const token = session?.access_token
  const admin = session?.user.role === 'admin'
  const bookings = page === 'bookings'
  const past = admin && page === 'past'
  const path = bookings ? '/bookings/me' : past ? '/events/past' : eventPath(filters)
  const requestKey = [path, revision, token].join('|')

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [])

  function logout(message) {
    sessionStorage.removeItem('house-list-session')
    setSession(null)
    setResult(null)
    setPage('programme')
    setFilters({})
    open(null)
    setNotice(message)
  }

  const api = useCallback(async (url, options = {}) => {
    try {
      return await request(url, { ...options, token })
    } catch (error) {
      if (!options.signal?.aborted && token && error.status === 401) logout('Your session expired. Sign in again.')
      throw error
    }
  }, [token])

  useEffect(() => {
    if (!token) return
    const controller = new AbortController()
    api(path, { signal: controller.signal }).then(rows => {
      if (!Array.isArray(rows)) throw new Error('The booking service returned an unexpected list.')
      if (!controller.signal.aborted) setResult({ key: requestKey, rows })
    }).catch(err => {
      if (!controller.signal.aborted) setResult({ key: requestKey, error: err.message })
    })
    return () => controller.abort()
  }, [requestKey, api, path, token])

  function login(value) {
    sessionStorage.setItem('house-list-session', JSON.stringify(value))
    setSession(value)
    setFilters({})
    setNotice('')
    open(null)
  }

  function navigate(target) {
    if (target === page) return
    setPage(target)
    setFilters({})
    setNotice('')
  }
  const active = result?.key === requestKey ? result : null
  const rows = token ? active?.rows : previewEvents.filter(event => previewMatches(event, filters))
  return <>
    <header><div className="shell bar">
      <a className="brand" href="#programme" onClick={() => navigate('programme')}><span className="mark" aria-hidden="true">H</span>House List</a>
      <nav aria-label="Main navigation"><button aria-current={!bookings ? 'page' : undefined} onClick={() => navigate('programme')}>Programme</button>
        {session && <button aria-current={bookings ? 'page' : undefined} onClick={() => navigate('bookings')}>My bookings</button>}
        <button className="outline" onClick={() => session ? logout('Signed out.') : open({ type: 'login' })}>{session ? 'Sign out' : 'Sign in'}</button>
      </nav>
    </div></header>
    <main className="shell">
      <section className="mast"><h1>{bookings ? 'My bookings' : 'The programme'}</h1>
        <div className="mast-bottom"><p>{bookings ? 'Your tickets and reservations.' : session ? 'Find your next live event.' : 'Preview the listings. Sign in for live events and tickets.'}</p>
        {admin && !bookings && <button className="primary" onClick={() => open({ type: 'create' })}>Add event</button>}</div>
      </section>
      {notice && <p role="status" className="notice">{notice}</p>}
      {!bookings && !past && <SearchForm key={token || 'preview'} onSearch={setFilters} />}
      <section aria-label={bookings ? 'Booking list' : 'Event list'} aria-busy={Boolean(token && !active)}>
        <div className="list-head"><h2>{bookings ? 'Reservations' : past ? 'Past events' : session ? 'Upcoming events' : 'Sample events'}</h2>
          {admin && !bookings && <button className="link" onClick={() => navigate(past ? 'programme' : 'past')}>
            {past ? 'Show upcoming events' : 'Show past events'}
          </button>}
          {rows && <span>{rows.length} {bookings ? (rows.length === 1 ? 'booking' : 'bookings') : (rows.length === 1 ? 'event' : 'events')}</span>}
        </div>
        {token && !active && <p role="status">Loading…</p>}
        {active?.error && <div role="alert" className="empty">{active.error} <button className="link" onClick={() => reload(n => n + 1)}>Try again</button></div>}
        {rows?.length === 0 && <p className="empty">{bookings ? 'Your booked tickets will appear here.' : past ? 'No past events.' : 'No events match this search.'}</p>}
        <div className={bookings ? 'bookings' : 'cards'}>
          {rows?.map(item => bookings ? <BookingRow key={item.id} booking={item} now={now} open={open} /> :
            <EventCard key={item.id} event={item} now={now} signedIn={Boolean(token)} admin={admin} open={open} />)}
        </div>
      </section>
    </main>
    {action && <ActionDialog key={action.type} action={action} now={now} api={api} onClose={() => open(null)} change={open} onLogin={login}
      onSuccess={(message, saved) => {
        if (action.type === 'create' || (past && action.type === 'edit' && Date.parse(saved?.starts_at) > Date.now())) {
          navigate('programme')
        }
        open(null)
        setNotice(message)
        reload(n => n + 1)
      }} />}
  </>
}
createRoot(document.getElementById('root')).render(<App />)
