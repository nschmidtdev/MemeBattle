/**
 * Shared admin JSON fetch client.
 *
 * A tiny, client-safe wrapper around `fetch` for the admin UI. It is deliberately
 * free of any router or browser dependency: the caller decides what happens on a
 * 401 by passing an `onUnauthorized` callback, so the pure core stays unit-testable.
 */

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** Thrown for any non-ok response; carries the HTTP status and the parsed body. */
export class AdminApiError extends Error {
  readonly status: number
  readonly data: unknown

  constructor(message: string, status: number, data?: unknown) {
    super(message)
    this.name = 'AdminApiError'
    this.status = status
    this.data = data
  }
}

export interface AdminFetchOptions {
  /** Invoked when the server responds 401; the caller performs the redirect. */
  onUnauthorized?: () => void
  /** Fallback message for a non-ok response without a JSON `error` field. */
  errorMessage?: string | ((status: number) => string)
}

/** Reads the body as JSON, or `null` when it is empty or not valid JSON. */
async function parseJson(response: Response): Promise<unknown> {
  try {
    return await response.json()
  } catch {
    return null
  }
}

function fallbackMessage(status: number, options: AdminFetchOptions): string {
  const message = options.errorMessage
  if (typeof message === 'function') return message(status)
  return message ?? `Request failed (${status})`
}

/**
 * Performs a JSON request and normalises the shared admin error handling:
 * invalid/missing JSON is treated safely, server `error` messages are propagated,
 * and a 401 is reported to the caller through `onUnauthorized`.
 */
export async function adminFetch<T = unknown>(
  url: string,
  init?: RequestInit,
  options: AdminFetchOptions = {},
): Promise<T> {
  const response = await fetch(url, init)
  const data = await parseJson(response)

  if (response.status === 401) {
    options.onUnauthorized?.()
    throw new AdminApiError('Session expired — please sign in again.', 401, data)
  }

  if (!response.ok) {
    const message =
      isRecord(data) && typeof data.error === 'string'
        ? data.error
        : fallbackMessage(response.status, options)
    throw new AdminApiError(message, response.status, data)
  }

  return data as T
}
