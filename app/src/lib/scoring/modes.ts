/**
 * Pure, React-free, network-free transport-type taxonomy for the ranking engine (RANK-02).
 *
 * Normalizes noisy HAFAS `section.journey.category` codes (IC/IR/S/RE/ICE/…) into the counted
 * counted mode classes (D-05) and correctly excludes walk legs from the distinct-type count
 * (D-09). This module imports ONLY TYPES from `../../api/types` — no react, no network.
 */

import type { Connection, Section } from '../../api/types.ts'

/** The seven counted transport-type classes (D-05). */
export type ModeClass = 'TRAIN' | 'BUS' | 'TRAM' | 'METRO' | 'BOAT' | 'CABLE' | 'OTHER'

/** A section classification: a counted {@link ModeClass} or the display-only WALK tag (D-09). */
export type SectionTag = ModeClass | 'WALK'

/**
 * Data-driven single source of truth mapping UPPER-CASE HAFAS category codes to a
 * {@link ModeClass} (D-06/D-07). Any code absent from this table falls through to OTHER
 * via {@link classifySection}. Modes derive from the category code, NOT the unreliable
 * `connection.products` array (D-07).
 */
export const CATEGORY_MODE_MAP: Record<string, ModeClass> = {
  // Rail subtypes → TRAIN (D-06)
  IC: 'TRAIN',
  ICE: 'TRAIN',
  EC: 'TRAIN',
  IR: 'TRAIN',
  RE: 'TRAIN',
  R: 'TRAIN',
  S: 'TRAIN',
  SN: 'TRAIN',
  PE: 'TRAIN',
  RJ: 'TRAIN',
  RJX: 'TRAIN',
  TGV: 'TRAIN',
  EN: 'TRAIN',
  NJ: 'TRAIN',
  ICN: 'TRAIN',
  // Bus codes → BUS
  B: 'BUS',
  BUS: 'BUS',
  NFB: 'BUS',
  EXB: 'BUS',
  KB: 'BUS',
  // Tram codes → TRAM
  T: 'TRAM',
  TRAM: 'TRAM',
  // Metro / underground (e.g. Lausanne M1/M2) → METRO
  M: 'METRO',
  METRO: 'METRO',
  U: 'METRO',
  // Boat → BOAT
  BAT: 'BOAT',
  // Cableway / funicular / gondola / chairlift → CABLE (D-06)
  FUN: 'CABLE',
  GB: 'CABLE',
  PB: 'CABLE',
  CC: 'CABLE',
  FUB: 'CABLE',
}

/**
 * Classify a single section into a {@link SectionTag}. Walk detection runs FIRST (D-09):
 * a section is WALK when `section.walk` is truthy OR its `journey` is null/undefined.
 * Otherwise the UPPER-CASED `journey.category` is looked up in {@link CATEGORY_MODE_MAP};
 * a missing/blank/unrecognized category folds to OTHER (D-08).
 */
export function classifySection(section: Section): SectionTag {
  if (section.walk || !section.journey) {
    return 'WALK'
  }
  const category = section.journey.category
  if (!category) {
    return 'OTHER'
  }
  return CATEGORY_MODE_MAP[category.toUpperCase()] ?? 'OTHER'
}

/**
 * The distinct counted modes present in a connection, WALK excluded (D-09). Order-stable
 * (first-seen order) for readable test assertions. Empty `sections` → `[]`.
 */
export function extractModes(connection: Connection): ModeClass[] {
  const seen = new Set<ModeClass>()
  const modes: ModeClass[] = []
  for (const section of connection.sections) {
    const tag = classifySection(section)
    if (tag === 'WALK') continue
    if (!seen.has(tag)) {
      seen.add(tag)
      modes.push(tag)
    }
  }
  return modes
}

/**
 * Count of distinct counted transport types in a connection, WALK excluded (D-09).
 * Empty `sections` → 0.
 */
export function countDistinctTypes(connection: Connection): number {
  return extractModes(connection).length
}
