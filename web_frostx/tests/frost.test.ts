import { describe, expect, it } from 'vitest';

import {
  coolingRate,
  FAO_ALLEN_DEFAULTS,
  hoursToSunriseFrom,
  predictMinimumTemperature,
  temperatureTrend,
} from '@/lib/frost/model';
import { dewPoint, frostPoint, relativeHumidity, saturationVapourPressure } from '@/lib/frost/psychro';
import { assessRisk, levelFor } from '@/lib/frost/risk';

describe('minimum-temperature model (FAO / Allen)', () => {
  it('reproduces the published worked example', () => {
    // T0 = 9 °C, Td = −5 °C → −1.47 °C
    expect(predictMinimumTemperature(9, -5)).toBeCloseTo(-1.47, 2);
  });

  it('uses the documented default coefficients', () => {
    expect(FAO_ALLEN_DEFAULTS).toEqual({ b1: 0.494, b2: 0.027, a3: -5.783 });
  });

  it('tracks a drier dew point to a lower minimum', () => {
    expect(predictMinimumTemperature(9, -12)).toBeLessThan(predictMinimumTemperature(9, -5));
  });

  it('starts the curve at T0', () => {
    expect(temperatureTrend(9, -1.5, 8, 0)).toBeCloseTo(9, 6);
  });

  it('reaches the predicted minimum at sunrise', () => {
    expect(temperatureTrend(9, -1.5, 8, 8)).toBeCloseTo(-1.5, 6);
  });

  it('falls monotonically through the night', () => {
    const samples = [0, 2, 4, 6, 8].map((h) => temperatureTrend(9, -1.5, 8, h));
    for (let i = 1; i < samples.length; i += 1) {
      expect(samples[i]).toBeLessThan(samples[i - 1]);
    }
  });

  it('flattens out near sunrise (square-root curve)', () => {
    const early = temperatureTrend(9, -1.5, 8, 2) - temperatureTrend(9, -1.5, 8, 1);
    const late = temperatureTrend(9, -1.5, 8, 8) - temperatureTrend(9, -1.5, 8, 7);
    expect(Math.abs(late)).toBeLessThan(Math.abs(early));
  });

  it('clamps outside the night window', () => {
    expect(temperatureTrend(9, -1.5, 8, -3)).toBeCloseTo(9, 6);
    expect(temperatureTrend(9, -1.5, 8, 20)).toBeCloseTo(-1.5, 6);
  });

  it('reports a cooling rate that slows as the night goes on', () => {
    const start = coolingRate(9, -1.5, 8, 1);
    const end = coolingRate(9, -1.5, 8, 7);
    expect(start).toBeGreaterThan(0);
    expect(end).toBeGreaterThan(0);
    expect(end).toBeLessThan(start);
  });

  it('counts hours to sunrise across midnight', () => {
    expect(hoursToSunriseFrom(22, 6)).toBe(8);
    expect(hoursToSunriseFrom(2, 6)).toBe(4);
    expect(hoursToSunriseFrom(6, 6)).toBe(0);
  });
});

describe('psychrometry', () => {
  it('gives 6.109 hPa at the triple point', () => {
    expect(saturationVapourPressure(0)).toBeCloseTo(6.109, 2);
  });

  it('matches the Magnus dew point at 20 °C / 50 %', () => {
    expect(dewPoint(20, 50)).toBeCloseTo(9.26, 1);
  });

  it('is exactly the air temperature at saturation', () => {
    expect(dewPoint(12, 100)).toBeCloseTo(12, 1);
  });

  it('round-trips temperature and dew point back to humidity', () => {
    const td = dewPoint(18, 62);
    expect(relativeHumidity(18, td)).toBeCloseTo(62, 4);
  });

  it('puts the frost point above the dew point below zero', () => {
    // Hoar frost forms while the screen thermometer still reads positive.
    expect(frostPoint(-5)).toBeGreaterThan(-5);
    expect(frostPoint(-5)).toBeLessThan(-4);
  });

  it('never reports humidity above 100 %', () => {
    expect(relativeHumidity(10, 20)).toBeLessThanOrEqual(100);
  });
});

describe('risk assessment', () => {
  const base = {
    leafMin: 2,
    airMin: 5,
    dewPoint: 0,
    coolingRate: 1,
    wind: 0.5,
    cloud: 0.1,
  };

  it('is monotonic in canopy minimum', () => {
    const warm = assessRisk({ ...base, leafMin: 4 }).score;
    const cool = assessRisk({ ...base, leafMin: 1 }).score;
    const frozen = assessRisk({ ...base, leafMin: -2 }).score;
    expect(cool).toBeGreaterThan(warm);
    expect(frozen).toBeGreaterThan(cool);
  });

  it('keeps the score inside 0–100', () => {
    for (const leafMin of [-20, -2, 0, 3, 4, 12]) {
      const { score } = assessRisk({ ...base, leafMin });
      expect(score).toBeGreaterThanOrEqual(0);
      expect(score).toBeLessThanOrEqual(100);
    }
  });

  it('scores a cold, calm, clear night as critical', () => {
    const result = assessRisk({ leafMin: -2, airMin: 1, dewPoint: 0, coolingRate: 1.6, wind: 0.3, cloud: 0 });
    expect(result.level).toBe('critical');
  });

  it('scores a mild night as low', () => {
    const result = assessRisk({ leafMin: 7, airMin: 9, dewPoint: 2, coolingRate: 0.2, wind: 1.4, cloud: 0.7 });
    expect(result.score).toBeLessThan(25);
    expect(result.level).toBe('low');
  });

  it('adds factor contributions up to the reported score', () => {
    const result = assessRisk({ ...base, leafMin: 0.5 });
    const sum = result.factors.reduce((n, f) => n + f.contribution, 0);
    expect(Math.round(sum)).toBe(result.score);
  });

  it('maps scores onto the four bands', () => {
    expect(levelFor(0)).toBe('low');
    expect(levelFor(24)).toBe('low');
    expect(levelFor(25)).toBe('moderate');
    expect(levelFor(49)).toBe('moderate');
    expect(levelFor(50)).toBe('high');
    expect(levelFor(74)).toBe('high');
    expect(levelFor(75)).toBe('critical');
    expect(levelFor(100)).toBe('critical');
  });
});
