import { http, HttpResponse } from 'msw'
import locationsZuer from '../fixtures/locations-zuer.json' with { type: 'json' }
import connectionsAllRail from '../fixtures/connections-all-rail.json' with { type: 'json' }
import connectionsMixedMode from '../fixtures/connections-mixed-mode.json' with { type: 'json' }

const LOCATIONS_URL = 'https://transport.opendata.ch/v1/locations'
const CONNECTIONS_URL = 'https://transport.opendata.ch/v1/connections'

/**
 * Shared, opt-in MSW handlers backed by the real captured fixtures. Tests in later
 * phases register these via `server.use(...)` to exercise ranking/UI offline without
 * burning the ~1000/day API quota (RESIL-02, D-10).
 *
 * NOT auto-registered in setup.ts — setup.ts intentionally starts with no default
 * handlers so unhandled requests still error.
 *
 * The connections handler returns the mixed train+bus fixture when the `to` query
 * param mentions "Lenzerheide"; otherwise it returns the all-rail fixture.
 */
export const handlers = [
  http.get(LOCATIONS_URL, () => HttpResponse.json(locationsZuer)),
  http.get(CONNECTIONS_URL, ({ request }) => {
    const to = new URL(request.url).searchParams.get('to') ?? ''
    const body = /lenzerheide/i.test(to) ? connectionsMixedMode : connectionsAllRail
    return HttpResponse.json(body)
  }),
]

/** Explicit handler serving only the all-rail connections fixture. */
export const allRailConnectionsHandler = http.get(CONNECTIONS_URL, () =>
  HttpResponse.json(connectionsAllRail),
)

/** Explicit handler serving only the mixed train+bus connections fixture. */
export const mixedModeConnectionsHandler = http.get(CONNECTIONS_URL, () =>
  HttpResponse.json(connectionsMixedMode),
)
