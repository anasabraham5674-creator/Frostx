/**
 * Risk is a reading of four things, not one: how far the canopy is from
 * zero, whether the air is already saturated at that temperature, how fast
 * it is still falling, and whether the night is radiative at all.
 *
 * The score is monotonic in canopy minimum: colder can never mean safer.
 */

export type RiskLevel = 'low' | 'moderate' | 'high' | 'critical';

export type RiskFactorKey = 'leafMargin' | 'saturation' | 'cooling' | 'radiative';

export interface RiskInput {
  /** Expected canopy-surface minimum, °C. */
  leafMin: number;
  /** Expected screen-level minimum, °C. */
  airMin: number;
  /** Dew point, °C. */
  dewPoint: number;
  /** Cooling rate at the moment of reading, °C per hour. */
  coolingRate: number;
  /** Wind speed, m/s. */
  wind: number;
  /** Cloud cover, 0–1. */
  cloud: number;
}

export interface RiskFactor {
  key: RiskFactorKey;
  /** Contribution to the score, 0–100 scale. */
  contribution: number;
}

export interface RiskResult {
  score: number;
  level: RiskLevel;
  factors: RiskFactor[];
}

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));

export function levelFor(score: number): RiskLevel {
  if (score < 25) return 'low';
  if (score < 50) return 'moderate';
  if (score < 75) return 'high';
  return 'critical';
}

export function assessRisk(input: RiskInput): RiskResult {
  // 4 °C above zero at the canopy → no signal; −2 °C → maximum.
  const leafScore = clamp01((4 - input.leafMin) / 6) * 100;

  const saturationGap = input.leafMin - input.dewPoint;
  const saturation = clamp01((3 - saturationGap) / 3) * 10;

  const cooling = clamp01(input.coolingRate / 2) * 8;

  // A radiation frost needs calm, clear air. Wind and cloud suppress it —
  // and also make a fan useless, which is a different warning.
  const radiative = clamp01((2 - input.wind) / 2) * 5 + clamp01(1 - input.cloud) * 5;

  const factors: RiskFactor[] = [
    { key: 'leafMargin', contribution: leafScore },
    { key: 'saturation', contribution: saturation },
    { key: 'cooling', contribution: cooling },
    { key: 'radiative', contribution: radiative },
  ];

  const score = Math.min(100, Math.round(leafScore + saturation + cooling + radiative));

  return { score, level: levelFor(score), factors };
}
