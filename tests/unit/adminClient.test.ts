import { afterEach, describe, expect, it, vi } from 'vitest'
import { AdminApiError, adminFetch } from '../../src/lib/adminClient'

/** A minimal stand-in for `Response`; adminFetch only reads ok/status/json. */
function jsonResponse(status: number, body: unknown): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: () => Promise.resolve(body),
  } as unknown as Response
}

/** A response whose body is not valid JSON (e.g. an HTML error page). */
function badJsonResponse(status: number): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: () => Promise.reject(new SyntaxError('Unexpected token < in JSON')),
  } as unknown as Response
}

/** Awaits a rejected promise and returns the thrown error, typed for assertions. */
async function rejected(promise: Promise<unknown>): Promise<AdminApiError> {
  try {
    await promise
  } catch (error) {
    return error as AdminApiError
  }
  throw new Error('Expected promise to reject')
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('adminFetch', () => {
  it('returns the parsed JSON body on success', async () => {
    const body = { packs: [{ id: 'p1' }] }
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse(200, body)))

    await expect(adminFetch('/api/packs')).resolves.toEqual(body)
  })

  it('throws an AdminApiError carrying the server message on a JSON error', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse(422, { error: 'Duplicate name' })))

    const error = await rejected(adminFetch('/api/packs', { method: 'POST' }))

    expect(error).toBeInstanceOf(AdminApiError)
    expect(error.message).toBe('Duplicate name')
    expect(error.status).toBe(422)
  })

  it('prefers the server error message over a custom fallback', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse(400, { error: 'Server says no' })))

    const error = await rejected(adminFetch('/api/x', undefined, { errorMessage: 'Fallback' }))

    expect(error.message).toBe('Server says no')
  })

  it('falls back to a status message when the error body is not JSON', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(badJsonResponse(500)))

    const error = await rejected(adminFetch('/api/packs'))

    expect(error).toBeInstanceOf(AdminApiError)
    expect(error.message).toBe('Request failed (500)')
    expect(error.status).toBe(500)
  })

  it('falls back when the JSON body carries no error field', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse(500, { foo: 'bar' })))

    const error = await rejected(adminFetch('/api/packs'))

    expect(error.message).toBe('Request failed (500)')
  })

  it('uses a custom fallback message when provided', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(badJsonResponse(500)))

    const error = await rejected(adminFetch('/api/packs', undefined, { errorMessage: 'Upload failed' }))

    expect(error.message).toBe('Upload failed')
  })

  it('uses a function fallback to include the status', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(badJsonResponse(503)))

    const error = await rejected(
      adminFetch('/api/x', undefined, {
        errorMessage: (status) => `Request failed (HTTP ${status})`,
      }),
    )

    expect(error.message).toBe('Request failed (HTTP 503)')
  })

  it('invokes the redirect callback and throws on 401', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse(401, { error: 'nope' })))
    const onUnauthorized = vi.fn()

    const error = await rejected(adminFetch('/api/packs', undefined, { onUnauthorized }))

    expect(onUnauthorized).toHaveBeenCalledTimes(1)
    expect(error).toBeInstanceOf(AdminApiError)
    expect(error.status).toBe(401)
    expect(error.message).toBe('Session expired — please sign in again.')
  })

  it('handles 401 even when the body is not valid JSON', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(badJsonResponse(401)))
    const onUnauthorized = vi.fn()

    const error = await rejected(adminFetch('/api/packs', undefined, { onUnauthorized }))

    expect(onUnauthorized).toHaveBeenCalledTimes(1)
    expect(error.status).toBe(401)
  })

  it('does not call the redirect callback for non-401 errors', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse(500, { error: 'boom' })))
    const onUnauthorized = vi.fn()

    await adminFetch('/api/packs', undefined, { onUnauthorized }).catch(() => {})

    expect(onUnauthorized).not.toHaveBeenCalled()
  })
})
