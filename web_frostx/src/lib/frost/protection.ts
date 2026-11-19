/**
 * Thresholds and protection rules.
 *
 * The bands match the firmware: over 7 °C is clear, 3–7 °C is a warning,
 * below 3 °C is frost. A release at 4 °C adds the hysteresis the original
 * sketch lacked, so a relay resting exactly on 3.0 °C cannot chatter.
 */

export const BAND_OK = 7;
export const BAND_WARN = 3;
export const RELEASE_AT = 4;

export type Signal = 'ok' | 'warn' | 'frost' | 'unknown';

export function signalFromTemperature(temp: number | null | undefined): Signal {
  if (temp === null || temp === undefined || !Number.isFinite(temp)) return 'unknown';
  if (temp > BAND_OK) return 'ok';
  if (temp >= BAND_WARN) return 'warn';
  return 'frost';
}

/**
 * Frost state with hysteresis: engage below 3 °C, release above 4 °C.
 * This is what the firmware should do instead of re-evaluating a bare threshold.
 */
export function withHysteresis(tempC: number, frostActive: boolean): boolean {
  if (frostActive) return tempC <= RELEASE_AT;
  return tempC < BAND_WARN;
}

/**
 * Sprinklers protect by freezing water on the tissue and releasing latent
 * heat. Stopping them mid-event is worse than never starting: the water
 * evaporates and cools the plant further. So the stop control is locked
 * while a frost event is active.
 */
export function pumpStopAllowed(signal: Signal): boolean {
  return signal !== 'frost';
}

export type ProtectionAction = 'fan' | 'pump' | 'cover';

export interface ProtectionContext {
  /** Canopy-surface temperature, °C. */
  leafTemp: number;
  /** Screen-level temperature, °C. */
  airTemp: number;
  /** Wind speed, m/s. */
  wind: number;
  /** True when a temperature inversion is present (air aloft warmer). */
  inversion: boolean;
}

/**
 * Which defences are physically useful tonight. A fan only mixes warmer air
 * down when an inversion exists; in wind-driven (advective) frost it does
 * nothing but burn electricity.
 */
export function recommendedProtection(ctx: ProtectionContext): ProtectionAction[] {
  if (ctx.leafTemp > BAND_WARN) return [];

  const actions: ProtectionAction[] = ['pump'];

  if (ctx.inversion && ctx.wind < 2) {
    actions.push('fan');
  }

  if (ctx.leafTemp < 0) {
    actions.push('cover');
  }

  return actions;
}
