/**
 * Psychrometry: the small amount of physics the node needs to turn a
 * temperature + humidity pair into a dew point. Without a dew point there
 * is no forecast — temperature alone cannot say where cooling stops.
 *
 * Magnus form coefficients over water (Alduchov & Eskridge, 1996).
 */

const A_WATER = 17.625;
const B_WATER = 243.04;

/** Saturation vapour pressure over water, hPa. */
export function saturationVapourPressure(tempC: number): number {
  return 6.1094 * Math.exp((A_WATER * tempC) / (B_WATER + tempC));
}

/** Dew point from air temperature (°C) and relative humidity (%). */
export function dewPoint(airTempC: number, relativeHumidity: number): number {
  const rh = Math.min(100, Math.max(0.5, relativeHumidity));
  const gamma = Math.log(rh / 100) + (A_WATER * airTempC) / (B_WATER + airTempC);
  return (B_WATER * gamma) / (A_WATER - gamma);
}

/** Relative humidity (%) from air temperature and dew point. */
export function relativeHumidity(airTempC: number, dewPointC: number): number {
  const e = saturationVapourPressure(dewPointC);
  const es = saturationVapourPressure(airTempC);
  return Math.min(100, (e / es) * 100);
}

/**
 * Frost point: the temperature at which vapour deposits as ice rather than
 * condensing as water. It sits slightly above the dew point at the same
 * vapour pressure, which is why hoar frost appears while a screen
 * thermometer still reads above zero.
 */
export function frostPoint(dewPointC: number): number {
  const e = saturationVapourPressure(dewPointC);
  const a = 22.46;
  const b = 272.62;
  const ln = Math.log(e / 6.112);
  return (b * ln) / (a - ln);
}
