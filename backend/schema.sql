CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY,
    email TEXT NOT NULL COLLATE NOCASE UNIQUE,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin'))
);
CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id),
    expires_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    event_code TEXT NOT NULL COLLATE NOCASE UNIQUE,
    name TEXT NOT NULL,
    venue TEXT NOT NULL,
    category TEXT NOT NULL,
    starts_at TEXT NOT NULL,
    price_paise INTEGER NOT NULL CHECK (price_paise >= 0),
    seats_available INTEGER NOT NULL CHECK (seats_available >= 0)
);
CREATE INDEX IF NOT EXISTS events_start ON events(starts_at);
CREATE TABLE IF NOT EXISTS bookings (
    id INTEGER PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id),
    event_id INTEGER NOT NULL REFERENCES events(id),
    tickets INTEGER NOT NULL CHECK (tickets > 0),
    total_paise INTEGER NOT NULL CHECK (total_paise >= 0),
    booked_at TEXT NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('confirmed', 'cancelled'))
);
CREATE INDEX IF NOT EXISTS bookings_user ON bookings(user_id, id);
CREATE INDEX IF NOT EXISTS bookings_event ON bookings(event_id);
