/**
 * Phase 9 deletable occupancy look mapping: remove this file with the occupancy feature.
 */
export interface OccupancyLook {
  level: 'low' | 'medium' | 'high'
  label: string
  icon: string
}

const CAPACITY_LOOK: Record<1 | 2 | 3, OccupancyLook> = {
  1: { level: 'low', label: 'Low occupancy', icon: '▁' },
  2: { level: 'medium', label: 'Medium occupancy', icon: '▁▅' },
  3: { level: 'high', label: 'High occupancy', icon: '▁▅█' },
}

export function occupancyLook(capacity: number | null | undefined): OccupancyLook | null {
  if (capacity !== 1 && capacity !== 2 && capacity !== 3) return null
  return CAPACITY_LOOK[capacity]
}
