import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import { ApiError, buildUrl, request } from './client.ts'
import { server } from '../test/setup.ts'

const PingSchema = z.object({ ok: z.boolean() })
const BASE = 'https://transport.opendata.ch/v1'

describe('buildUrl', () => {
  it('percent-encodes every param value (spaces, commas, umlauts)', () => {
    const url = buildUrl('/locations', { query: 'Zür, Bahnhof', type: 'station' })
    expect(url).toBe(`${BASE}/locations?query=Z%C3%BCr%2C%20Bahnhof&type=station`)
  })

  it('omits undefined and empty-string params', () => {
    const url = buildUrl('/connections', {
      from: 'Bern',
      to: '',
      limit: undefined,
    })
    expect(url).toBe(`${BASE}/connections?from=Bern`)
  })
})

describe('request', () => {
  it('resolves a schema-valid 200 body to the parsed typed value', async () => {
    server.use(http.get(`${BASE}/ping`, () => HttpResponse.json({ ok: true })))
    const data = await request('/ping', {}, PingSchema)
    expect(data).toEqual({ ok: true })
  })

  it('sends no custom headers on the GET (avoids CORS preflight)', async () => {
    let seen: Headers | undefined
    server.use(
      http.get(`${BASE}/ping`, ({ request: req }) => {
        seen = req.headers
        return HttpResponse.json({ ok: true })
      }),
    )
    await request('/ping', {}, PingSchema)
    expect(seen?.get('authorization')).toBeNull()
    expect(seen?.get('content-type')).toBeNull()
  })

  it('maps a non-2xx response to ApiError kind "http" with the status', async () => {
    server.use(
      http.get(`${BASE}/ping`, () => new HttpResponse(null, { status: 429 })),
    )
    const err = await request('/ping', {}, PingSchema).catch((e: unknown) => e)
    expect(err).toBeInstanceOf(ApiError)
    expect((err as ApiError).kind).toBe('http')
    expect((err as ApiError).status).toBe(429)
  })

  it('maps a fetch/network failure to ApiError kind "network"', async () => {
    server.use(http.get(`${BASE}/ping`, () => HttpResponse.error()))
    const err = await request('/ping', {}, PingSchema).catch((e: unknown) => e)
    expect(err).toBeInstanceOf(ApiError)
    expect((err as ApiError).kind).toBe('network')
  })

  it('maps a schema-invalid 200 body to ApiError kind "parse"', async () => {
    server.use(
      http.get(`${BASE}/ping`, () => HttpResponse.json({ ok: 'nope' })),
    )
    const err = await request('/ping', {}, PingSchema).catch((e: unknown) => e)
    expect(err).toBeInstanceOf(ApiError)
    expect((err as ApiError).kind).toBe('parse')
  })
})
