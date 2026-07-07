import { describe, expect, it } from 'vitest'
import { server } from '../setup.ts'
import { handlers } from './handlers.ts'

describe('MSW fixture handlers (offline harness)', () => {
  it('serves the locations fixture for /v1/locations', async () => {
    server.use(...handlers)
    const res = await fetch(
      'https://transport.opendata.ch/v1/locations?query=Z%C3%BCr&type=station',
    )
    const body = (await res.json()) as { stations: { name: string }[] }
    expect(res.ok).toBe(true)
    expect(body.stations.length).toBeGreaterThan(0)
    expect(body.stations[0]?.name).toBe('Zürich HB')
  })

  it('serves the all-rail connections fixture by default', async () => {
    server.use(...handlers)
    const res = await fetch(
      'https://transport.opendata.ch/v1/connections?from=Z%C3%BCrich%20HB&to=Bern',
    )
    const body = (await res.json()) as { connections: unknown[] }
    expect(res.ok).toBe(true)
    expect(body.connections.length).toBeGreaterThan(0)
  })

  it('serves the mixed train+bus fixture when routing to Lenzerheide', async () => {
    server.use(...handlers)
    const res = await fetch(
      'https://transport.opendata.ch/v1/connections?from=Z%C3%BCrich%20HB&to=Lenzerheide%2C%20Post',
    )
    const body = (await res.json()) as {
      connections: { sections: { journey: { category?: string } | null }[] }[]
    }
    const cats = body.connections
      .flatMap((c) => c.sections)
      .map((s) => s.journey?.category)
      .filter((c): c is string => Boolean(c))
    expect(cats).toContain('B')
  })
})
