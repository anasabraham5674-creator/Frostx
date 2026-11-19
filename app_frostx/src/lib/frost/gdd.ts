/**
 * Growing degree days: growth is heat accumulation above a crop's base
 * temperature, not the passage of days.
 *
 *   GDD = max(((min(Tmax, cap) + min(Tmin, cap)) / 2) − base, 0)
 */

export interface CropSpec {
  /** Base temperature below which no development occurs, °C. */
  base: number;
  /** Upper cut-off; days above it develop no faster. */
  cap: number;
}

export const CROPS = {
  potato: { base: 7, cap: 30 },
  tomato: { base: 10, cap: 34 },
} satisfies Record<string, CropSpec>;

export type CropId = keyof typeof CROPS;

export const CROP_IDS = Object.keys(CROPS) as CropId[];

export function dailyGdd(tMax: number, tMin: number, crop: CropSpec): number {
  const hi = Math.min(tMax, crop.cap);
  const lo = Math.min(tMin, crop.cap);
  return Math.max(((hi + lo) / 2) - crop.base, 0);
}

export function accumulatedGdd(
  days: number,
  tMax: number,
  tMin: number,
  crop: CropSpec,
): number {
  return dailyGdd(tMax, tMin, crop) * Math.max(0, Math.round(days));
}
