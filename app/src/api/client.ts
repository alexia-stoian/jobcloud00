import type { ZodType } from 'zod'

const BASE_URL = 'https://transport.opendata.ch/v1'

export type ApiErrorKind = 'network' | 'http' | 'parse'

/**
 * Single typed error for the network edge (D-07). Every failure — a rejected
 * fetch, a non-2xx response, or a Zod validation failure — is surfaced as an
 * ApiError so no raw/Zod exception escapes the api/ layer.
 */
export class ApiError extends Error {
  readonly kind: ApiErrorKind
  readonly status?: number

  constructor(
    kind: ApiErrorKind,
    message: string,
    options?: { status?: number; cause?: unknown },
  ) {
    super(message, options?.cause === undefined ? undefined : { cause: options.cause })
    this.name = 'ApiError'
    this.kind = kind
    if (options?.status !== undefined) {
      this.status = options.status
    }
  }
}

export type QueryParams = Record<string, string | number | undefined>

/**
 * Build a fully-encoded GET URL. Every param value is percent-encoded to prevent
 * request-splitting / query corruption from names with spaces, commas, or umlauts
 * (D-08, PITFALLS "Security Mistakes"). Undefined and empty-string params are dropped.
 */
export function buildUrl(path: string, params: QueryParams = {}): string {
  const pairs: string[] = []
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined) continue
    const str = String(value)
    if (str === '') continue
    pairs.push(`${encodeURIComponent(key)}=${encodeURIComponent(str)}`)
  }
  const query = pairs.length > 0 ? `?${pairs.join('&')}` : ''
  return `${BASE_URL}${path}${query}`
}

/**
 * Perform a plain GET (no custom headers, avoiding a CORS preflight — D-08) and
 * validate the JSON body against `schema`. Maps failures to a typed ApiError:
 * fetch rejection -> 'network', non-2xx -> 'http' (+status), Zod failure -> 'parse'.
 */
export async function request<T>(
  path: string,
  params: QueryParams,
  schema: ZodType<T>,
): Promise<T> {
  const url = buildUrl(path, params)

  let response: Response
  try {
    response = await fetch(url)
  } catch (cause) {
    throw new ApiError('network', `Network request to ${path} failed`, { cause })
  }

  if (!response.ok) {
    throw new ApiError('http', `Request to ${path} failed with ${response.status}`, {
      status: response.status,
    })
  }

  let json: unknown
  try {
    json = await response.json()
  } catch (cause) {
    throw new ApiError('parse', `Response from ${path} was not valid JSON`, { cause })
  }

  const result = schema.safeParse(json)
  if (!result.success) {
    throw new ApiError('parse', `Response from ${path} failed schema validation`, {
      cause: result.error,
    })
  }
  return result.data
}
