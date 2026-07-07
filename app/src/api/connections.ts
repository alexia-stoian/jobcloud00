import { request } from './client.ts'
import { ConnectionsResponseSchema, type Connection } from './types.ts'

export interface ConnectionParams {
  from: string
  to: string
  date?: string
  time?: string
  /** 1 = "Arrive by" (isArrivalTime), 0/omitted = "Depart at" (D-05). */
  isArrivalTime?: 0 | 1
  limit?: number
}

/**
 * Journey search against /v1/connections (D-05). Returns typed Connection[]
 * validated by Zod. Direct browser call — no backend/proxy.
 */
export async function connections(params: ConnectionParams): Promise<Connection[]> {
  const data = await request(
    '/connections',
    {
      from: params.from,
      to: params.to,
      date: params.date,
      time: params.time,
      isArrivalTime: params.isArrivalTime,
      limit: params.limit,
    },
    ConnectionsResponseSchema,
  )
  return data.connections
}
