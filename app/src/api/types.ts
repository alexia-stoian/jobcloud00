import { z } from 'zod'

/**
 * Hand-written Zod schemas covering ONLY the transport.opendata.ch fields the app
 * consumes (D-06). Shapes verified live 2026-07-07 (see ARCHITECTURE.md / PITFALLS.md).
 * The API leaves many fields null or omits them entirely, so everything the docs do
 * not guarantee is modeled as nullable/optional and defaulted defensively.
 */

const CoordinateSchema = z
  .object({
    type: z.string().nullish(),
    x: z.number().nullish(),
    y: z.number().nullish(),
  })
  .nullish()

export const StationSchema = z.object({
  id: z.string().nullable(),
  name: z.string().nullable(),
  coordinate: CoordinateSchema,
  icon: z.string().nullish(),
})

export const CheckpointSchema = z.object({
  station: StationSchema,
  departure: z.string().nullable(),
  arrival: z.string().nullable(),
  departureTimestamp: z.number().nullable(),
  arrivalTimestamp: z.number().nullable(),
  delay: z.number().nullable(),
  platform: z.string().nullable(),
})

export const JourneySchema = z.object({
  name: z.string().nullish(),
  category: z.string().nullish(),
  categoryCode: z.number().nullish(),
  number: z.string().nullish(),
  operator: z.string().nullish(),
  to: z.string().nullish(),
  passList: z.array(CheckpointSchema).default([]),
})

export const SectionSchema = z.object({
  journey: JourneySchema.nullable(),
  walk: z.object({ duration: z.number().nullable() }).nullable(),
  departure: CheckpointSchema,
  arrival: CheckpointSchema,
})

export const ConnectionSchema = z.object({
  from: CheckpointSchema,
  to: CheckpointSchema,
  duration: z.string(),
  transfers: z.number().nullish(),
  products: z.array(z.string()).default([]),
  sections: z.array(SectionSchema).default([]),
  // --- Phase 9 (Trip Occupancy) wire-in — additive/optional; delete these two fields to remove ---
  capacity1st: z
    .preprocess((value) => (value === '' || value == null ? null : Number(value)), z.number().nullable())
    .optional(),
  capacity2nd: z
    .preprocess((value) => (value === '' || value == null ? null : Number(value)), z.number().nullable())
    .optional(),
})

export const LocationsResponseSchema = z.object({
  stations: z.array(StationSchema).default([]),
})

export const ConnectionsResponseSchema = z.object({
  from: StationSchema.nullish(),
  to: StationSchema.nullish(),
  connections: z.array(ConnectionSchema).default([]),
})

export type Station = z.infer<typeof StationSchema>
export type Checkpoint = z.infer<typeof CheckpointSchema>
export type Journey = z.infer<typeof JourneySchema>
export type Section = z.infer<typeof SectionSchema>
export type Connection = z.infer<typeof ConnectionSchema>
export type LocationsResponse = z.infer<typeof LocationsResponseSchema>
export type ConnectionsResponse = z.infer<typeof ConnectionsResponseSchema>
