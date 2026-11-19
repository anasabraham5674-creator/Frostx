export type TransportKind = 'serial' | 'lan' | 'ws' | 'virtual';

/**
 * Who drives the two relays. `auto` is the node's own protection logic
 * (thresholds below), `manual` hands them to the operator.
 */
export type DeviceMode = 'auto' | 'manual';

export type DeviceSignal = 'ok' | 'warn' | 'frost' | 'unknown';

export type ConnectionStatus = 'idle' | 'connecting' | 'connected' | 'error';

/** One reading, exactly as it arrived. Nothing here is inferred. */
export interface Telemetry {
  /** Node temperature, °C. Null when the sensor read failed. */
  t: number | null;
  /** Device clock, ms since epoch. */
  ts: number;
  signal: DeviceSignal;
  /** Control mode as reported by the node; null when it does not report one. */
  mode: DeviceMode | null;
  pump: boolean;
  fan: boolean;
  sensorOk: boolean;
  /** Wi-Fi RSSI in dBm, when the transport carries it. */
  rssi?: number;
  /** Relative humidity in %, when the node carries a humidity sensor. */
  rh?: number;
  /** Dew point in °C, only when the node actually measured humidity. */
  dew?: number;
  /** Forecast minimum at screen level, °C; null when the node cannot issue one. */
  forecast: number | null;
  /** True when the sprinkler has run long enough to warrant an inspection. */
  pumpLimit?: boolean;
  /** The line as received, for the log. */
  raw: string;
}

export type DeviceCommand =
  | { cmd: 'pump'; on: boolean }
  | { cmd: 'fan'; on: boolean }
  | { cmd: 'mode'; auto: boolean };

export interface TransportHandlers {
  onTelemetry: (t: Telemetry) => void;
  onStatus: (s: ConnectionStatus, detail?: string) => void;
  onNotice: (message: string) => void;
}

export interface DeviceTransport {
  readonly kind: TransportKind;
  /**
   * True when this channel cannot command the node at all: an external
   * gateway, or a browser page whose origin the board will not accept a
   * cross-origin POST from. The UI disables the relays instead of letting a
   * tap fail silently.
   */
  readonly readOnly: boolean;
  connect(): Promise<void>;
  disconnect(): Promise<void>;
  send(command: DeviceCommand): Promise<void>;
}

/** Reads the shared control key at send time, so typing it needs no reconnect. */
export type ControlKeySource = () => string;

export function emptyTelemetry(): Telemetry {
  return {
    t: null,
    ts: 0,
    signal: 'unknown',
    mode: null,
    pump: false,
    fan: false,
    sensorOk: false,
    forecast: null,
    raw: '',
  };
}
