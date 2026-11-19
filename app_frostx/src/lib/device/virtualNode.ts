import { signalFromTemperature } from '@/lib/frost/protection';

/**
 * A virtual FrostX node: the same wire format as the board, driven by a small
 * simulation instead of a DS18B20. It exists so the app can be tried without
 * hardware — the UI labels it as virtual, and no household is protected by it.
 *
 * State lives on globalThis so a dev-server hot reload does not reset it, and
 * so the stream and control routes share one node.
 */

export interface VirtualState {
  t: number;
  pump: boolean;
  fan: boolean;
  auto: boolean;
  tick: number;
  rssi: number;
  lastAt: number;
}

const KEY = '__frostxVirtualNode';

type Bag = typeof globalThis & { [KEY]?: VirtualState };

function state(): VirtualState {
  const bag = globalThis as Bag;
  if (!bag[KEY]) {
    bag[KEY] = { t: 9.2, pump: false, fan: false, auto: true, tick: 0, rssi: -61, lastAt: 0 };
  }
  return bag[KEY]!;
}

/** One second of the node's own logic; extra viewers do not speed it up. */
export function step(): VirtualState {
  const node = state();
  const now = Date.now();
  if (now - node.lastAt < 900) return node;
  node.lastAt = now;
  node.tick += 1;
  // A real frost night cools by roughly 0.5–2 °C per hour. The virtual node
  // moves at that same pace, so its trend is believable rather than dramatic.
  node.t += (Math.sin(node.tick / 900) * 0.6 - 0.5) / 3600;
  if (node.pump) node.t += 0.5 / 3600;
  if (node.fan) node.t += 0.3 / 3600;
  node.t = Math.min(9.4, Math.max(-3.6, node.t));
  node.rssi = -58 - Math.round(Math.abs(Math.sin(node.tick / 45)) * 24);

  if (node.auto) {
    if (node.t < 3 && !node.pump) {
      node.pump = true;
      node.fan = true;
    } else if (node.t > 4 && node.pump) {
      node.pump = false;
      node.fan = false;
    }
  }

  return node;
}

export function telemetry(node: VirtualState = state()): string {
  return JSON.stringify({
    t: Number(node.t.toFixed(2)),
    ts: Math.floor(Date.now() / 1000),
    state: signalFromTemperature(node.t),
    pump: node.pump ? 1 : 0,
    fan: node.fan ? 1 : 0,
    mode: node.auto ? 'auto' : 'manual',
    // The simulator has no humidity sensor, so this is a clearly simulated
    // dawn minimum, not a measurement. The UI labels the whole channel virtual.
    forecast: Number((node.t - 4.2).toFixed(1)),
    sensor: true,
    rssi: node.rssi,
  });
}

export type VirtualCommand =
  | { cmd: 'pump'; on: boolean }
  | { cmd: 'fan'; on: boolean }
  | { cmd: 'mode'; auto: boolean };

export function applyCommand(command: VirtualCommand): { status: number; body: string } {
  const node = state();

  if (command.cmd === 'pump') {
    // The board refuses to stop protection water mid-frost; so does this.
    if (!command.on && node.pump && node.t < 3) {
      return { status: 409, body: JSON.stringify({ error: 'pump-locked-frost' }) };
    }
    node.pump = Boolean(command.on);
  } else if (command.cmd === 'fan') {
    node.fan = Boolean(command.on);
  } else if (command.cmd === 'mode') {
    node.auto = Boolean(command.auto);
    if (node.auto) {
      // Re-assert protection at once, exactly like the sketch does.
      node.pump = node.t < 4;
      node.fan = node.t < 4;
    }
  } else {
    return { status: 400, body: JSON.stringify({ error: 'unknown-command' }) };
  }

  return { status: 200, body: telemetry(node) };
}
