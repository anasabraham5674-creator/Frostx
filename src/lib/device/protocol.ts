import { signalFromTemperature } from '@/lib/frost/protection';

import type { DeviceCommand, DeviceMode, DeviceSignal, Telemetry } from './types';

/**
 * One wire format, two tolerated dialects.
 *
 * 1. FrostX JSON, one object per line:
 *    {"t":12.6,"ts":1730000000,"state":"warn","pump":0,"fan":0,"rssi":-67}
 * 2. The plain text the current prototype sketch already prints:
 *    Temperature: 12.50 C
 *
 * Accepting both means the page works with the board as it is today, before
 * the firmware is reflashed.
 */

interface RawJson {
  t?: number;
  temp?: number;
  ts?: number;
  state?: string;
  signal?: string;
  mode?: string;
  auto?: boolean | number;
  pump?: number | boolean;
  fan?: number | boolean;
  rssi?: number;
  rh?: number;
  hum?: number;
  dew?: number;
  dewMeasured?: boolean;
  forecast?: number | null;
  pumpLimit?: boolean;
  sensor?: boolean | string;
  error?: string;
}

const SIGNALS: DeviceSignal[] = ['ok', 'warn', 'frost', 'unknown'];

function normalizeSignal(value: unknown, fallbackTemp: number | null): DeviceSignal {
  if (typeof value === 'string' && (SIGNALS as string[]).includes(value)) {
    return value as DeviceSignal;
  }
  return signalFromTemperature(fallbackTemp);
}

const toBool = (v: unknown) => v === true || v === 1 || v === '1' || v === 'on';

/**
 * The board used to send `millis()/1000` as `ts`. That is an uptime, not a
 * Unix time: multiplying it by 1000 put every reading in 1970. Accept epoch
 * milliseconds, epoch seconds, and otherwise fall back to the time the frame
 * arrived, so old firmware stays usable without inventing a 1970 date.
 */
function timestamp(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) return Date.now();
  if (value >= 1e12) return value;
  if (value >= 1e9) return value * 1000;
  return Date.now();
}

/** Older firmware has no mode field; null means "not reported", not "auto". */
function normalizeMode(data: RawJson): DeviceMode | null {
  if (typeof data.mode === 'string') {
    if (data.mode === 'auto' || data.mode === 'manual') return data.mode;
    return null;
  }
  if (typeof data.auto === 'boolean') return data.auto ? 'auto' : 'manual';
  if (typeof data.auto === 'number') return data.auto === 1 ? 'auto' : 'manual';
  return null;
}

export function parseLine(line: string): Telemetry | null {
  const text = line.trim();
  if (!text) return null;

  if (text.startsWith('{')) {
    try {
      const data = JSON.parse(text) as RawJson;
      // An acknowledgement without a reading (for example a refused command)
      // must not blank the readout.
      if (typeof data.error === 'string' && data.t === undefined && data.temp === undefined) return null;
      const temp = typeof data.t === 'number' ? data.t : typeof data.temp === 'number' ? data.temp : null;

      return {
        t: temp,
        ts: timestamp(data.ts),
        signal: normalizeSignal(data.state ?? data.signal, temp),
        mode: normalizeMode(data),
        pump: toBool(data.pump),
        fan: toBool(data.fan),
        sensorOk: data.sensor === false || data.sensor === 'fail' ? false : temp !== null,
        rssi: typeof data.rssi === 'number' ? data.rssi : undefined,
        rh:
          typeof data.rh === 'number'
            ? data.rh
            : typeof data.hum === 'number'
              ? data.hum
              : undefined,
        // An old sketch sends `dew` even when it is a fixed assumption. Only a
        // frame that explicitly says the humidity was measured may show it.
        dew:
          data.dewMeasured === true && typeof data.dew === 'number'
            ? data.dew
            : undefined,
        forecast:
          typeof data.forecast === 'number' && Number.isFinite(data.forecast)
            ? data.forecast
            : null,
        pumpLimit: data.pumpLimit === true,
        raw: text,
      };
    } catch {
      return null;
    }
  }

  // "Temperature: 12.50 C" — the original sketch's Serial output.
  const match = /(-?\d+(?:\.\d+)?)/.exec(text);
  if (match && /temp/i.test(text)) {
    const value = Number(match[1]);
    const disconnected = value <= -127 || Number.isNaN(value);
    const t = disconnected ? null : value;
    return {
      t,
      ts: Date.now(),
      signal: disconnected ? 'unknown' : signalFromTemperature(t),
      mode: null,
      pump: false,
      fan: false,
      sensorOk: !disconnected,
      forecast: null,
      raw: text,
    };
  }

  return null;
}

export function encodeCommand(command: DeviceCommand): string {
  const payload =
    command.cmd === 'mode'
      ? { cmd: 'mode', auto: command.auto }
      : { cmd: command.cmd, on: command.on };
  return `${JSON.stringify(payload)}\n`;
}

/** Splits a byte stream into lines without dropping partial chunks. */
export function createLineSplitter(onLine: (line: string) => void): (chunk: string) => void {
  let buffer = '';
  return (chunk: string) => {
    buffer += chunk;
    let index = buffer.indexOf('\n');
    while (index >= 0) {
      const line = buffer.slice(0, index).replace(/\r$/, '');
      buffer = buffer.slice(index + 1);
      if (line.trim()) onLine(line);
      index = buffer.indexOf('\n');
    }
    if (buffer.length > 4096) buffer = '';
  };
}
