import { describe, expect, it } from 'vitest';

import { parseLine } from '@/lib/device/protocol';

describe('device protocol', () => {
  it('does not turn an old uptime frame into 1970', () => {
    const before = Date.now();
    const reading = parseLine('{"t":9.4,"ts":412,"state":"ok"}');
    expect(reading?.ts).toBeGreaterThanOrEqual(before);
    expect(new Date(reading!.ts).getUTCFullYear()).toBeGreaterThan(2000);
  });

  it('accepts epoch seconds and epoch milliseconds', () => {
    const seconds = parseLine('{"t":9.4,"ts":1763000000}');
    const millis = parseLine('{"t":9.4,"ts":1763000000000}');
    expect(seconds?.ts).toBe(1763000000000);
    expect(millis?.ts).toBe(1763000000000);
  });

  it('uses receipt time when ts is zero or missing', () => {
    const before = Date.now();
    const zero = parseLine('{"t":9.4,"ts":0}');
    const missing = parseLine('{"t":9.4}');
    expect(zero?.ts).toBeGreaterThanOrEqual(before);
    expect(missing?.ts).toBeGreaterThanOrEqual(before);
  });

  it('keeps a measured forecast and leaves an absent one null', () => {
    expect(parseLine('{"t":9.4,"forecast":2.6}')?.forecast).toBe(2.6);
    expect(parseLine('{"t":9.4,"forecast":null}')?.forecast).toBeNull();
    expect(parseLine('{"t":9.4}')?.forecast).toBeNull();
  });

  it('does not invent a dew point when the frame has none', () => {
    expect(parseLine('{"t":9.4}')?.dew).toBeUndefined();
    // Old firmware sent a fixed -2 as if it were measured; without the flag it
    // must not reach the humidity panel.
    expect(parseLine('{"t":9.4,"dew":-2.0}')?.dew).toBeUndefined();
    expect(parseLine('{"t":9.4,"dew":-2.0,"dewMeasured":true}')?.dew).toBe(-2);
  });

  it('carries the pump runtime alarm', () => {
    expect(parseLine('{"t":9.4,"pumpLimit":true}')?.pumpLimit).toBe(true);
    expect(parseLine('{"t":9.4}')?.pumpLimit).toBe(false);
  });

  it('ignores an error acknowledgement instead of blanking the readout', () => {
    expect(parseLine('{"error":"pump-locked"}')).toBeNull();
  });
});
