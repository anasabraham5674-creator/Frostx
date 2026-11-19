/**
 * Minimum-temperature forecast for a radiation frost night.
 *
 * Basis: FAO (Snyder & Melo-Abreu, "Frost protection: fundamentals,
 * practice and economics", ch. 5), after Allen (1957). A locally calibrated
 * linear regression on the air temperature and dew point two hours after
 * sunset predicts the minimum at sunrise; a square-root curve describes the
 * fall in between.
 *
 *   Tp = b1·T0 + b2·Td + a3
 *   T(t) = T0 − ((T0 − Tp) / √h) · √t
 *
 * The default coefficients are the worked example published with the FAO
 * method; they must be re-fitted against local logged nights before the
 * number is treated as more than indicative.
 */

export interface ModelCoefficients {
  /** Coefficient on air temperature two hours after sunset. */
  b1: number;
  /** Coefficient on dew point. */
  b2: number;
  /** Intercept. */
  a3: number;
}

export const FAO_ALLEN_DEFAULTS: ModelCoefficients = {
  b1: 0.494,
  b2: 0.027,
  a3: -5.783,
};

/** Root-mean-square error published for this class of model, °C. */
export const MODEL_RMSE_C = 1.4;

export interface NightInput {
  /** Air temperature two hours after sunset, °C. */
  t0: number;
  /** Dew point at the same time, °C. */
  td: number;
  /** Hours between t0 and sunrise. */
  hoursToSunrise: number;
}

export function predictMinimumTemperature(
  t0: number,
  td: number,
  coefficients: ModelCoefficients = FAO_ALLEN_DEFAULTS,
): number {
  return coefficients.b1 * t0 + coefficients.b2 * td + coefficients.a3;
}

/**
 * Temperature at `hoursAfter` past t0, along the square-root cooling curve.
 * Clamped to the window and never rises above t0 or falls below Tp.
 */
export function temperatureTrend(
  t0: number,
  tp: number,
  hoursToSunrise: number,
  hoursAfter: number,
): number {
  const h = Math.max(0.5, hoursToSunrise);
  const t = Math.min(Math.max(hoursAfter, 0), h);
  const dropPerRootHour = (t0 - tp) / Math.sqrt(h);
  return t0 - dropPerRootHour * Math.sqrt(t);
}

/** Instantaneous cooling rate in °C per hour, from the same curve. */
export function coolingRate(
  t0: number,
  tp: number,
  hoursToSunrise: number,
  hoursAfter: number,
): number {
  const h = Math.max(0.5, hoursToSunrise);
  const t = Math.max(0.25, Math.min(hoursAfter, h));
  const b = (t0 - tp) / Math.sqrt(h);
  return b / (2 * Math.sqrt(t));
}

export function hoursToSunriseFrom(clockHour: number, sunriseHour: number): number {
  return (sunriseHour - clockHour + 24) % 24;
}
