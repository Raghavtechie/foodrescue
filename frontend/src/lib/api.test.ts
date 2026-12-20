import { afterEach, describe, expect, it, vi } from 'vitest'
import { api, ApiError, errorMessage, get, post, toApiError, withQuery } from './api'

afterEach(() => {
  vi.unstubAllGlobals()
})

function mockFetch(res: Response | Error) {
  const fn = vi.fn(async () => {
    if (res instanceof Error) throw res
    return res
  })
  vi.stubGlobal('fetch', fn)
  return fn
}

describe('withQuery', () => {
  it('skips empty, null and undefined values', () => {
    expect(withQuery('/api/x', { a: 1, b: '', c: null, d: undefined, e: false, f: 'hi there' })).toBe('/api/x?a=1&e=false&f=hi+there')
  })
  it('leaves the path alone when nothing is left', () => {
    expect(withQuery('/api/x', { a: '' })).toBe('/api/x')
    expect(withQuery('/api/x')).toBe('/api/x')
  })
})

describe('toApiError', () => {
  it('keeps the server code, message and field errors', async () => {
    const e = await toApiError(new Response(JSON.stringify({ code: 'VALIDATION_FAILED', message: 'Fix it.', fieldErrors: { email: 'must not be blank' } }), { status: 400 }))
    expect(e).toBeInstanceOf(ApiError)
    expect(e.status).toBe(400)
    expect(e.code).toBe('VALIDATION_FAILED')
    expect(e.message).toBe('Fix it.')
    expect(e.fieldErrors).toEqual({ email: 'must not be blank' })
  })
  it('falls back to a friendly message for a non-JSON body', async () => {
    const e = await toApiError(new Response('<html>Bad gateway</html>', { status: 502 }))
    expect(e.code).toBe('HTTP_502')
    expect(e.message).toMatch(/our side/)
    expect(e.fieldErrors).toEqual({})
  })
  it('explains common statuses', async () => {
    expect((await toApiError(new Response('', { status: 401 }))).message).toMatch(/sign in/)
    expect((await toApiError(new Response('', { status: 429 }))).message).toMatch(/Too many/)
  })
})

describe('api', () => {
  it('sends JSON with POST and parses the reply', async () => {
    const fetch = mockFetch(new Response(JSON.stringify({ ok: true }), { status: 200 }))
    await expect(post('/api/thing', { a: 1 }, { 'Idempotency-Key': 'k1' })).resolves.toEqual({ ok: true })
    const [url, init] = fetch.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe('/api/thing')
    expect(init.method).toBe('POST')
    expect(init.body).toBe('{"a":1}')
    expect(init.credentials).toBe('same-origin')
    expect((init.headers as Record<string, string>)['Content-Type']).toBe('application/json')
    expect((init.headers as Record<string, string>)['Idempotency-Key']).toBe('k1')
  })
  it('sends GET with the query string and no body', async () => {
    const fetch = mockFetch(new Response('[]', { status: 200 }))
    await get('/api/list', { page: 2, q: '' })
    const [url, init] = fetch.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe('/api/list?page=2')
    expect(init.method).toBe('GET')
    expect(init.body).toBeUndefined()
  })
  it('does not set a JSON content type for uploads', async () => {
    const fetch = mockFetch(new Response(null, { status: 204 }))
    const form = new FormData()
    form.set('docType', 'OTHER')
    await expect(api('/api/upload', { body: form })).resolves.toBeUndefined()
    const [, init] = fetch.mock.calls[0] as unknown as [string, RequestInit]
    expect((init.headers as Record<string, string>)['Content-Type']).toBeUndefined()
    expect(init.body).toBe(form)
  })
  it('throws an ApiError for a failed response', async () => {
    mockFetch(new Response(JSON.stringify({ code: 'POSSIBLE_DUPLICATE', message: 'Looks like a repeat.' }), { status: 409 }))
    await expect(get('/api/x')).rejects.toMatchObject({ status: 409, code: 'POSSIBLE_DUPLICATE' })
  })
  it('reports a network failure in plain words', async () => {
    mockFetch(new TypeError('Failed to fetch'))
    await expect(get('/api/x')).rejects.toMatchObject({ status: 0, code: 'NETWORK' })
  })
})

describe('errorMessage', () => {
  it('prefers the error message, with a generic fallback', () => {
    expect(errorMessage(new ApiError(400, 'X', 'Nope'))).toBe('Nope')
    expect(errorMessage(new Error('Boom'))).toBe('Boom')
    expect(errorMessage('weird')).toMatch(/Something went wrong/)
  })
})
