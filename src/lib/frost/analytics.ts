import { dailyGdd } from './gdd';
import type { CropSpec } from './gdd';
import { BAND_OK, BAND_WARN } from './protection';

/**
 * Everything the app can honestly learn from a stream of node temperatures.
 *
 * The node reports one number per second and nothing else, so:
 *  - GDD comes from the day's measured min/max, with its coverage attached;
 *  - cold/heat exposure is duration-weighted, capped across gaps so a closed
 *    app cannot invent hours it never saw;
 *  - trends are least-squares over a short window, and are labelled as
 *    extrapolation, never as a forecast.
 */

export interface Sample {
  ts: number;
  t: number;
  pump?: boolean;
  fan?: boolean;
}

export interface DayBucket {
  /** Local calendar day, YYYY-MM-DD. */
  date: string;
  min: number;
  max: number;
  minAt: number;
  maxAt: number;
  sum: number;
  count: number;
  /** Minutes of readings, gaps capped at GAP_CAP_MIN. */
  minutes: number;
  /** Highest timestamp seen; drives the gap cap. */
  lastTs: number;
  /** Minutes at or below the warning band (3 °C). */
  coldMinutes: number;
  /** Minutes below zero. */
  frostMinutes: number;
  /** Degree-minutes below zero: severity, not just a flag. */
  coldDegreeMinutes: number;
  /** Minutes above the crop growth cap (30 °C). */
  heatMinutes: number;
  /** Minutes with the sprinkler running during a frost band. */
  pumpColdMinutes: number;
  /** Minutes with the fan running during a frost band. */
  fanColdMinutes: number;
}

const GAP_CAP_MIN = 5;
const HEAT_CAP = 30;

const pad = (value: number) => String(value).padStart(2, '0');

/** Local calendar day key; midnight of the machine's own timezone. */
export function dayKey(ts: number): string {
  const date = new Date(ts);
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function createBucket(date: string, ts = 0): DayBucket {
  return {
    date,
    min: Number.POSITIVE_INFINITY,
    max: Number.NEGATIVE_INFINITY,
    minAt: ts,
    maxAt: ts,
    sum: 0,
    count: 0,
    minutes: 0,
    lastTs: 0,
    coldMinutes: 0,
    frostMinutes: 0,
    coldDegreeMinutes: 0,
    heatMinutes: 0,
    pumpColdMinutes: 0,
    fanColdMinutes: 0,
  };
}

/** Adds one reading in O(1). Returns a new bucket; the input is untouched. */
export function addReading(bucket: DayBucket, reading: Sample): DayBucket {
  if (!Number.isFinite(reading.t)) return bucket;

  const next: DayBucket = { ...bucket };

  if (reading.t < next.min) {
    next.min = reading.t;
    next.minAt = reading.ts;
  }
  if (reading.t > next.max) {
    next.max = reading.t;
    next.maxAt = reading.ts;
  }

  next.sum += reading.t;
  next.count += 1;

  // Time is credited between consecutive frames only, and never more than
  // GAP_CAP_MIN — a phone that was closed for an hour adds no phantom hour.
  const delta = bucket.lastTs
    ? Math.min(GAP_CAP_MIN, Math.max(0, (reading.ts - bucket.lastTs) / 60000))
    : 0;
  next.minutes += delta;
  next.lastTs = Math.max(bucket.lastTs, reading.ts);

  if (reading.t < BAND_WARN) {
    next.coldMinutes += delta;
    if (reading.pump) next.pumpColdMinutes += delta;
    if (reading.fan) next.fanColdMinutes += delta;
  }
  if (reading.t < 0) {
    next.frostMinutes += delta;
    next.coldDegreeMinutes += delta * -reading.t;
  }
  if (reading.t > HEAT_CAP) next.heatMinutes += delta;

  return next;
}

/** Returns a new array with today's bucket present. */
export function ensureToday(days: DayBucket[], ts: number): DayBucket[] {
  const date = dayKey(ts);
  if (days.some((bucket) => bucket.date === date)) return days;
  return [...days, createBucket(date, ts)];
}

/** Hours of actual readings behind a bucket. */
export function coverage(bucket: DayBucket | undefined): number {
  if (!bucket || bucket.count === 0) return 0;
  return bucket.minutes / 60;
}

/** True while the bucket's day is still running. */
export function isProvisional(bucket: DayBucket, now: number): boolean {
  return dayKey(now) === bucket.date;
}

/** GDD from the day's measured min/max; null until two readings exist. */
export function gddFor(bucket: DayBucket | undefined, crop: CropSpec): number | null {
  if (!bucket || bucket.count < 2) return null;
  return dailyGdd(bucket.max, bucket.min, crop);
}

export interface GddTotal {
  total: number;
  days: number;
  hours: number;
}

export function gddTotal(days: DayBucket[], crop: CropSpec): GddTotal {
  let total = 0;
  let counted = 0;
  let hours = 0;

  for (const bucket of days) {
    const value = gddFor(bucket, crop);
    if (value === null) continue;
    total += value;
    counted += 1;
    hours += coverage(bucket);
  }

  return { total, days: counted, hours };
}

export interface DayPoint {
  date: string;
  label: string;
  gdd: number | null;
  today: boolean;
}

/** The last `span` local days, oldest first, missing days included as null. */
export function weekSeries(
  days: DayBucket[],
  crop: CropSpec,
  now: number,
  span = 7,
): DayPoint[] {
  const index = new Map(days.map((bucket) => [bucket.date, bucket]));
  const today = dayKey(now);
  const points: DayPoint[] = [];

  for (let offset = span - 1; offset >= 0; offset -= 1) {
    const stamp = new Date(now);
    stamp.setHours(12, 0, 0, 0);
    stamp.setDate(stamp.getDate() - offset);
    const date = dayKey(stamp.getTime());
    const bucket = index.get(date);
    points.push({
      date,
      label: date.slice(8),
      gdd: gddFor(bucket, crop),
      today: date === today,
    });
  }

  return points;
}

export interface ThermalProfile {
  /** Hours in each band, from duration-weighted midpoints. */
  band: { ok: number; warn: number; frost: number };
  coldHours: number;
  frostHours: number;
  heatHours: number;
  /** Degree-minutes below zero. */
  coldDose: number;
  minutes: number;
}

/** Duration-weighted exposure. Gaps between frames are capped like buckets. */
export function thermalProfile(samples: Sample[], gapCapMinutes = GAP_CAP_MIN): ThermalProfile {
  const profile: ThermalProfile = {
    band: { ok: 0, warn: 0, frost: 0 },
    coldHours: 0,
    frostHours: 0,
    heatHours: 0,
    coldDose: 0,
    minutes: 0,
  };

  for (let i = 1; i < samples.length; i += 1) {
    const previous = samples[i - 1];
    const current = samples[i];
    const delta = Math.min(gapCapMinutes, Math.max(0, (current.ts - previous.ts) / 60000));
    if (!delta) continue;

    const mid = (previous.t + current.t) / 2;
    profile.minutes += delta;

    if (mid > BAND_OK) profile.band.ok += delta / 60;
    else if (mid >= BAND_WARN) profile.band.warn += delta / 60;
    else profile.band.frost += delta / 60;

    if (mid < BAND_WARN) profile.coldHours += delta / 60;
    if (mid < 0) {
      profile.frostHours += delta / 60;
      profile.coldDose += -mid * delta;
    }
    if (mid > HEAT_CAP) profile.heatHours += delta / 60;
  }

  return profile;
}

export interface ProtectionStats {
  pumpHours: number;
  fanHours: number;
}

/** Hours the relays actually ran while the canopy band was cold. */
export function protectionStats(samples: Sample[], gapCapMinutes = GAP_CAP_MIN): ProtectionStats {
  const stats: ProtectionStats = { pumpHours: 0, fanHours: 0 };

  for (let i = 1; i < samples.length; i += 1) {
    const previous = samples[i - 1];
    const current = samples[i];
    const delta = Math.min(gapCapMinutes, Math.max(0, (current.ts - previous.ts) / 60000));
    if (!delta) continue;

    const mid = (previous.t + current.t) / 2;
    if (mid >= BAND_WARN) continue;
    if (current.pump) stats.pumpHours += delta / 60;
    if (current.fan) stats.fanHours += delta / 60;
  }

  return stats;
}

export interface Trend {
  /** °C per hour; negative is cooling. */
  rate: number;
  points: number;
  /** Minutes actually covered by the window. */
  spanMinutes: number;
}

/**
 * Least-squares slope over the last `windowMs`. Below three points or under
 * three minutes of data there is no trend, only noise.
 */
export function linearTrend(
  samples: Sample[],
  windowMs = 30 * 60_000,
  nowOverride?: number,
): Trend | null {
  if (samples.length < 3) return null;
  const end = nowOverride ?? samples[samples.length - 1].ts;
  const windowed = samples.filter((sample) => sample.ts >= end - windowMs);
  if (windowed.length < 3) return null;

  const spanMinutes = (windowed[windowed.length - 1].ts - windowed[0].ts) / 60000;
  if (spanMinutes < 3) return null;

  const origin = windowed[0].ts;
  const xs = windowed.map((sample) => (sample.ts - origin) / 3600000);
  const ys = windowed.map((sample) => sample.t);
  const n = xs.length;
  const meanX = xs.reduce((sum, x) => sum + x, 0) / n;
  const meanY = ys.reduce((sum, y) => sum + y, 0) / n;

  let numerator = 0;
  let denominator = 0;
  for (let i = 0; i < n; i += 1) {
    numerator += (xs[i] - meanX) * (ys[i] - meanY);
    denominator += (xs[i] - meanX) ** 2;
  }

  if (denominator === 0) return null;
  return { rate: numerator / denominator, points: n, spanMinutes };
}

export const MIN_COOLING_RATE = -0.05;

/** Minutes until `target` at the current rate; null when not cooling. */
export function minutesTo(rate: number, from: number, target: number): number | null {
  if (rate > MIN_COOLING_RATE) return null;
  if (from <= target) return 0;
  return ((from - target) / -rate) * 60;
}
