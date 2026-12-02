/**
 * Read every Set-Cookie value from a fetch Response. Node's undici exposes
 * `headers.getSetCookie()`, which preserves multiple cookies; other runtimes
 * fold them into a single `set-cookie` header, so fall back to that.
 */
export function readSetCookies(res: Response): string[] {
  const headers = res.headers as Headers & { getSetCookie?: () => string[] }
  if (typeof headers.getSetCookie === 'function') return headers.getSetCookie()
  const raw = res.headers.get('set-cookie')
  return raw ? [raw] : []
}
