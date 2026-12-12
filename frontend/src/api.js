export class ApiError extends Error {
  constructor(message, status) {
    super(message)
    this.status = status
  }
}

export async function request(path, { token, method = 'GET', body, signal } = {}) {
  const headers = { Accept: 'application/json' }
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  if (token) headers.Authorization = 'Bearer ' + token
  let response
  try {
    response = await fetch('/api' + path, { method, headers, signal, body: JSON.stringify(body) })
  } catch (error) {
    if (error.name === 'AbortError') throw error
    throw new ApiError('Could not reach the booking service. Check your connection and try again.', 0)
  }
  if (response.status === 204) return null
  const data = await response.json().catch(() => null)
  if (!response.ok || data === null) {
    const detail = data?.detail
    const message = Array.isArray(detail)
      ? detail.map(item => item.loc.slice(1).join('.') + ' — ' + item.msg).join('. ')
      : detail
    throw new ApiError(typeof message === 'string' ? message : 'The booking service is unavailable. Please try again.', response.status)
  }
  return data
}
