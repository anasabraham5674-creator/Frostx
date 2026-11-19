import {
  coolingRate,
  predictMinimumTemperature,
  temperatureTrend,
} from './model';

/**
 * The night the hero scene plays. It is a model run, not a recorded night:
 * the whole point of the scene is to show how the surface and the air
 * diverge, so both curves come from the same forecast.
 */

export interface NightScenario {
  /** Air temperature two hours after sunset, °C. */
  t0: number;
  /** Dew point at the same moment, °C. */
  td: number;
  /** Wind, m/s. */
  wind: number;
  /** Cloud cover, 0–1. */
  cloud: number;
  /** Clock hour of sunset. */
  sunsetHour: number;
  /** Clock hour of sunrise. */
  sunriseHour: number;
}

/**
 * Default: a clear, near-calm March night in El Oued. The air bottoms out
 * just under 4 °C — above zero, above the bulletin's alarm — while the
 * canopy crosses zero before dawn.
 */
export const DEFAULT_NIGHT: NightScenario = {
  t0: 19.8,
  td: -2,
  wind: 1.2,
  cloud: 0.05,
  sunsetHour: 18.6,
  sunriseHour: 6.6,
};

export interface NightPoint {
  /** Clock hour, 20.4 … 30.6 (hours past 24 roll over). */
  hour: number;
  air: number;
  leaf: number;
  /** 0–1 progress through the night. */
  progress: number;
}

export interface NightRun {
  scenario: NightScenario;
  points: NightPoint[];
  airMin: number;
  leafMin: number;
  /** Forecast minimum at screen level, °C. */
  forecastMin: number;
  startHour: number;
  endHour: number;
}

const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));

/**
 * How far the canopy surface sits below screen temperature. Large on a
 * clear, still night (radiative loss to the sky), small when cloud or wind
 * damps the loss, and it narrows as the surface approaches saturation
 * because condensing water releases latent heat.
 */
export function canopyOffset(airTemp: number, wind: number, cloud: number): number {
  const sky = 1 - clamp(cloud, 0, 1) * 0.5;
  const mixing = 1 - clamp(wind / 4, 0, 1) * 0.55;
  const base = 5 * sky * mixing;
  const nearSaturation = clamp(airTemp / 4, 0.4, 1);
  return base * nearSaturation;
}

export function buildNight(scenario: NightScenario = DEFAULT_NIGHT): NightRun {
  const startHour = scenario.sunsetHour + 2;
  const hoursToSunrise = (scenario.sunriseHour + 24 - startHour) % 24;
  const forecastMin = predictMinimumTemperature(scenario.t0, scenario.td);

  const steps = 34;
  const points: NightPoint[] = [];

  for (let i = 0; i <= steps; i += 1) {
    const progress = i / steps;
    const hoursAfter = progress * hoursToSunrise;
    const air = temperatureTrend(scenario.t0, forecastMin, hoursToSunrise, hoursAfter);
    const leaf = air - canopyOffset(air, scenario.wind, scenario.cloud);
    points.push({
      hour: startHour + hoursAfter,
      air,
      leaf,
      progress,
    });
  }

  const airMin = Math.min(...points.map((p) => p.air));
  const leafMin = Math.min(...points.map((p) => p.leaf));

  return {
    scenario,
    points,
    airMin,
    leafMin,
    forecastMin,
    startHour,
    endHour: startHour + hoursToSunrise,
  };
}

export function coolingRateAt(run: NightRun, progress: number): number {
  const hoursToSunrise = run.endHour - run.startHour;
  return coolingRate(run.scenario.t0, run.forecastMin, hoursToSunrise, progress * hoursToSunrise);
}

export function pointAt(run: NightRun, progress: number): NightPoint {
  const idx = clamp(Math.round(progress * (run.points.length - 1)), 0, run.points.length - 1);
  return run.points[idx];
}

/** "20:00" style label from a clock hour that may exceed 24. */
export function clockLabel(hour: number): string {
  const h = ((Math.floor(hour) % 24) + 24) % 24;
  const m = Math.round((hour - Math.floor(hour)) * 60);
  const mm = m === 60 ? 0 : m;
  const hh = m === 60 ? (h + 1) % 24 : h;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}
