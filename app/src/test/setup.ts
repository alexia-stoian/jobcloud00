import '@testing-library/jest-dom/vitest'
import { afterAll, afterEach, beforeAll } from 'vitest'
import { setupServer } from 'msw/node'

/**
 * Shared MSW node server with no default handlers. Individual tests register
 * their own handlers via `server.use(...)`. Any unhandled request throws so
 * tests never silently hit the real transport.opendata.ch API (D-10).
 */
export const server = setupServer()

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterEach(() => server.resetHandlers())
afterAll(() => server.close())
