import { describe, expect, it } from 'vitest';

import {
  addReading,
  coverage,
  createBucket,
  dayKey,
  gddFor,
  gddTotal,
  isProvisional,
  linearTrend,
  minutesTo,
  protectionStats,
  thermalProfile,
  weekSeries,
} from '@/lib/frost/analytics';
import { CROPS } from '@/lib/frost/gdd';

const minute = 60_000;

function bucketWith(entries: Array<[number, number]>, start = new Date(2026, 2, 1, 20, 0).getTime()) {
  let bucket = createBucket(dayKey(start), start);
  for (const [offsetMinutes, value] of entries) {
    bucket = addReading(bucket, { ts: start + offsetMinutes * minute, t: value });
  }
  return bucket;
}

describe('day buckets', () => {
  it('separates the two sides of local midnight', () => {
    const late = new Date(2026, 2, 1, 23, 59).getTime();
    const early = new Date(2026, 2, 2, 0, 1).getTime();
    expect(dayKey(late)).toBe('2026-03-01');
    expect(dayKey(early)).toBe('2026-03-02');
  });

  it('tracks min, max and when they happened', () => {
    const bucket = bucketWith([
      [0, 8],
      [1, 3.5],
      [2, 11],
    ]);
    expect(bucket.min).toBe(3.5);
    expect(bucket.max).toBe(11);
    expect(bucket.count).toBe(3);
    expect(bucket.maxAt).toBeGreaterThan(bucket.minAt);
  });

  it('credits one minute between frames one minute apart', () => {
    const bucket = bucketWith([
      [0, 5],
      [1, 4],
    ]);
    expect(bucket.minutes).toBeCloseTo(1, 6);
    expect(coverage(bucket)).toBeCloseTo(1 / 60, 6);
  });

  it('caps a long gap so a closed app invents no hours', () => {
    const bucket = bucketWith([
      [0, 5],
      [30, 4],
    ]);
    expect(bucket.minutes).toBe(5);
  });

  it('counts cold time, frost time and degree-minutes', () => {
    const bucket = bucketWith([
      [0, 2],
      [10, -1],
      [20, -1],
    ]);
    // 10 min credited from the first frame paired with each following one
    expect(bucket.coldMinutes).toBeCloseTo(10, 6);
    expect(bucket.frostMinutes).toBeCloseTo(10, 6);
    expect(bucket.coldDegreeMinutes).toBeCloseTo(10, 6);
  });

  it('is provisional only while its own day is running', () => {
    const start = new Date(2026, 2, 1, 20, 0).getTime();
    const bucket = createBucket(dayKey(start), start);
    expect(isProvisional(bucket, new Date(2026, 2, 1, 22, 0).getTime())).toBe(true);
    expect(isProvisional(bucket, new Date(2026, 2, 2, 0, 30).getTime())).toBe(false);
  });
});

describe('growing degree days from measured extremes', () => {
  it('uses the crop base and cap', () => {
    const bucket = bucketWith([
      [0, 7],
      [1, 22],
    ]);
    expect(gddFor(bucket, CROPS.potato)).toBeCloseTo(7.5, 6);
  });

  it('is null until two readings exist', () => {
    const bucket = bucketWith([[0, 20]]);
    expect(gddFor(bucket, CROPS.potato)).toBeNull();
  });

  it('sums only the days that have a full pair', () => {
    const good = bucketWith([
      [0, 7],
      [1, 22],
    ]);
    const thin = bucketWith([[0, 7]], new Date(2026, 2, 2, 20, 0).getTime());
    const total = gddTotal([good, thin], CROPS.potato);
    expect(total.total).toBeCloseTo(7.5, 6);
    expect(total.days).toBe(1);
  });

  it('builds a seven-day series ending today', () => {
    const now = new Date(2026, 2, 10, 21, 0).getTime();
    const series = weekSeries([], CROPS.potato, now);
    expect(series).toHaveLength(7);
    expect(series[6].today).toBe(true);
    expect(series[6].date).toBe('2026-03-10');
    expect(series[0].gdd).toBeNull();
  });
});

describe('exposure weighting', () => {
  it('integrates the cold instead of counting frames', () => {
    const base = 0;
    // Five-minute spacing stays inside the gap cap, so every minute counts.
    const samples = [
      { ts: base, t: 4 },
      { ts: base + 5 * minute, t: 2 },
      { ts: base + 10 * minute, t: 0.5 },
      { ts: base + 15 * minute, t: -1 },
    ];
    const profile = thermalProfile(samples);
    expect(profile.minutes).toBe(15);
    expect(profile.coldHours).toBeCloseTo(10 / 60, 6);
    expect(profile.frostHours).toBeCloseTo(5 / 60, 6);
    expect(profile.coldDose).toBeCloseTo(1.25, 6);
    expect(profile.band.warn).toBeCloseTo(5 / 60, 6);
  });

  it('credits relay hours only while the band is cold', () => {
    const base = 0;
    const samples = [
      { ts: base, t: 1, pump: false },
      { ts: base + 10 * minute, t: 0.5, pump: true },
      { ts: base + 20 * minute, t: 0.2, pump: true },
      { ts: base + 30 * minute, t: 6, pump: true },
    ];
    const stats = protectionStats(samples);
    expect(stats.pumpHours).toBeCloseTo(10 / 60, 6);
  });
});

describe('trend and early warning', () => {
  it('recovers a known cooling rate', () => {
    const base = new Date(2026, 2, 1, 22, 0).getTime();
    const samples = Array.from({ length: 7 }, (_, i) => ({
      ts: base + i * 5 * minute,
      t: 10 - (i * 5 * 2) / 60,
    }));

    const trend = linearTrend(samples);
    expect(trend).not.toBeNull();
    expect(trend!.rate).toBeCloseTo(-2, 6);
    expect(trend!.spanMinutes).toBe(30);
  });

  it('refuses a trend from noise', () => {
    const base = 0;
    expect(linearTrend([{ ts: base, t: 4 }])).toBeNull();
    expect(linearTrend([
      { ts: base, t: 4 },
      { ts: base + minute, t: 4.1 },
      { ts: base + 2 * minute, t: 4.2 },
    ])).toBeNull();
  });

  it('gives minutes to a threshold only while cooling', () => {
    expect(minutesTo(-2, 5, 3)).toBeCloseTo(60, 6);
    expect(minutesTo(-1, 1, 3)).toBe(0);
    expect(minutesTo(0.2, 5, 3)).toBeNull();
    expect(minutesTo(-0.01, 5, 3)).toBeNull();
  });
});
