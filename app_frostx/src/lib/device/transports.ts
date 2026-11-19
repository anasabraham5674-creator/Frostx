import { isLocalHost } from './endpoint';
import { createLineSplitter, encodeCommand, parseLine } from './protocol';
import { isNativeApp } from './runtime';
import type {
  ControlKeySource,
  DeviceCommand,
  DeviceTransport,
  TransportHandlers,
  TransportKind,
} from './types';
import { applyCommand, step, telemetry } from './virtualNode';

/* ── USB / Web Serial ─────────────────────────────────────── */

export class SerialTransport implements DeviceTransport {
  readonly kind = 'serial' as const;
  readonly readOnly = false;
  private port: SerialPort | null = null;
  private reader: ReadableStreamDefaultReader<Uint8Array> | null = null;
  private stopped = false;
  private decoder = new TextDecoder();

  constructor(private handlers: TransportHandlers) {}

  static isSupported(): boolean {
    return typeof navigator !== 'undefined' && Boolean(navigator.serial);
  }

  async connect(): Promise<void> {
    if (!navigator.serial) throw new Error('serial-unsupported');
    this.handlers.onStatus('connecting');

    // Must be called from a user gesture.
    const port = await navigator.serial.requestPort();
    await port.open({ baudRate: 115200 });

    this.port = port;
    this.stopped = false;
    this.handlers.onStatus('connected');
    void this.readLoop();
  }

  private async readLoop(): Promise<void> {
    const readable = this.port?.readable;
    if (!readable) return;

    const reader = readable.getReader();
    this.reader = reader;

    const feed = createLineSplitter((line) => {
      const telemetry = parseLine(line);
      if (telemetry) this.handlers.onTelemetry(telemetry);
    });

    try {
      while (!this.stopped) {
        const { value, done } = await reader.read();
        if (done) break;
        if (value) feed(this.decoder.decode(value, { stream: true }));
      }
    } catch (error) {
      if (!this.stopped) {
        this.handlers.onStatus('error', error instanceof Error ? error.message : String(error));
      }
    } finally {
      try {
        reader.releaseLock();
      } catch {
        /* already released */
      }
    }
  }

  async disconnect(): Promise<void> {
    this.stopped = true;
    try {
      await this.reader?.cancel();
    } catch {
      /* the stream may already be closed */
    }
    try {
      await this.port?.close();
    } catch {
      /* closing an already-closed port is not an error worth surfacing */
    }
    this.port = null;
    this.reader = null;
    this.handlers.onStatus('idle');
  }

  async send(command: DeviceCommand): Promise<void> {
    const writable = this.port?.writable;
    if (!writable) throw new Error('port-not-writable');
    const writer = writable.getWriter();
    await writer.write(new TextEncoder().encode(encodeCommand(command)));
    writer.releaseLock();
  }
}

/* ── Local network / HTTP polling ────────────────────────── */

export class LanTransport implements DeviceTransport {
  readonly kind = 'lan' as const;
  /**
   * A browser page cannot command the board: the key travels in a custom
   * header, which forces a CORS preflight the ESP32 does not answer. In the
   * packaged app the request runs over the native bridge, so it can.
   */
  readonly readOnly = !isNativeApp();
  private timer: number | null = null;
  private stopped = true;
  private failures = 0;
  private readonly stateUrl: string;

  constructor(
    private url: string,
    private handlers: TransportHandlers,
    private controlKey: ControlKeySource = () => '',
  ) {
    this.stateUrl = stateUrlFrom(url);
  }

  async connect(): Promise<void> {
    if (!this.url) throw new Error('missing-url');
    this.stopped = false;
    this.failures = 0;
    this.handlers.onStatus('connecting');

    // The board's /api/stream closes after one frame (its WebServer cannot hold
    // a long SSE connection), so EventSource would reconnect every few seconds.
    // Poll /api/state once a second instead: one request, one fresh frame.
    const first = await this.poll();
    if (!first) {
      this.stopped = true;
      throw new Error('lan-unreachable');
    }
    this.handlers.onStatus('connected');
    this.timer = window.setInterval(() => void this.poll(), 1000);
  }

  private async poll(): Promise<boolean> {
    if (this.stopped) return false;
    try {
      const response = await fetch(this.stateUrl, { cache: 'no-store' });
      if (!response.ok) throw new Error(`lan-http-${response.status}`);
      const telemetry = parseLine(await response.text());
      if (!telemetry) throw new Error('lan-bad-frame');
      const recovered = this.failures > 0;
      this.failures = 0;
      this.handlers.onTelemetry(telemetry);
      if (recovered) this.handlers.onStatus('connected');
      return true;
    } catch (error) {
      this.failures += 1;
      if (this.failures >= 3) {
        this.handlers.onStatus('error', error instanceof Error ? error.message : String(error));
      }
      return false;
    }
  }

  async disconnect(): Promise<void> {
    this.stopped = true;
    if (this.timer !== null) window.clearInterval(this.timer);
    this.timer = null;
    this.handlers.onStatus('idle');
  }

  /**
   * POST /api/control with the key in X-FrostX-Key. The key never goes into the
   * URL, and the command itself stays in the query string where the sketch
   * reads it with server.arg(). A refusal is reported as the board's own code
   * so the UI can explain it instead of failing silently.
   */
  async send(command: DeviceCommand): Promise<void> {
    const key = this.controlKey().trim();
    if (!key) throw new Error('control-key-missing');
    if (!this.stateUrl) throw new Error('missing-url');

    const query = new URLSearchParams(
      command.cmd === 'mode'
        ? { cmd: 'mode', auto: command.auto ? '1' : '0' }
        : { cmd: command.cmd, on: command.on ? '1' : '0' },
    );

    const target = controlUrlFrom(this.stateUrl);
    target.search = query.toString();

    const response = await fetch(target.toString(), {
      method: 'POST',
      headers: { 'X-FrostX-Key': key },
      cache: 'no-store',
    });

    const body = await response.text();
    if (!response.ok) throw new Error(commandErrorCode(response.status, body));

    // A success answers with a fresh telemetry frame, exactly like the board.
    const reading = parseLine(body);
    if (reading) this.handlers.onTelemetry(reading);
  }
}

/**
 * Normalises what an operator is likely to type: a bare `http://192.168.1.50`
 * (or `http://frostx.local`) becomes the node's state route, and a pasted
 * `/api/stream` becomes `/api/state` because the board closes SSE after one
 * frame.
 */
function stateUrlFrom(raw: string): string {
  try {
    const url = new URL(raw);
    if (url.pathname.endsWith('/api/stream')) {
      url.pathname = url.pathname.replace(/\/api\/stream$/, '/api/state');
    } else if (url.pathname === '' || url.pathname === '/') {
      url.pathname = '/api/state';
    }
    return url.toString();
  } catch {
    return raw;
  }
}

/* ── WebSocket (gateway or broker) ────────────────────────── */

export class WsTransport implements DeviceTransport {
  readonly kind = 'ws' as const;
  /**
   * A gateway relays commands without authenticating them, so an address
   * outside the local network may only be watched: the app already warns that
   * such readings are unverified, and an unverified source must not be able to
   * switch mains relays.
   */
  readonly readOnly: boolean;
  private socket: WebSocket | null = null;

  constructor(
    private url: string,
    private handlers: TransportHandlers,
  ) {
    this.readOnly = !isLocalWebSocket(url);
  }

  async connect(): Promise<void> {
    if (!this.url) throw new Error('missing-url');
    this.handlers.onStatus('connecting');

    await new Promise<void>((resolve, reject) => {
      const socket = new WebSocket(this.url);
      this.socket = socket;

      socket.onopen = () => {
        this.handlers.onStatus('connected');
        resolve();
      };

      socket.onmessage = (event) => {
        const telemetry = parseLine(String(event.data));
        if (telemetry) this.handlers.onTelemetry(telemetry);
      };

      socket.onerror = () => {
        this.handlers.onStatus('error');
        reject(new Error('ws-failed'));
      };

      socket.onclose = () => {
        if (this.socket) this.handlers.onStatus('idle');
      };
    });
  }

  async disconnect(): Promise<void> {
    this.socket?.close();
    this.socket = null;
    this.handlers.onStatus('idle');
  }

  async send(command: DeviceCommand): Promise<void> {
    if (this.readOnly) throw new Error('ws-external-read-only');
    if (this.socket?.readyState !== WebSocket.OPEN) throw new Error('socket-closed');
    this.socket.send(encodeCommand(command).trim());
  }
}

/* ── Virtual node (the app's own simulator) ───────────────── */

/**
 * The same simulated node as `virtualNode.ts`, driven in the page instead of by
 * a server route: one frame a second, and commands answered with the board's
 * own rules (including the pump lock). The whole control path therefore runs
 * with no hardware and no backend. The UI labels this channel as virtual; it
 * protects nothing.
 */
export class VirtualTransport implements DeviceTransport {
  readonly kind = 'virtual' as const;
  readonly readOnly = false;
  private timer: number | null = null;

  constructor(private handlers: TransportHandlers) {}

  async connect(): Promise<void> {
    this.handlers.onStatus('connecting');
    const first = parseLine(telemetry());
    if (first) this.handlers.onTelemetry(first);
    this.handlers.onStatus('connected');

    this.timer = window.setInterval(() => {
      const frame = parseLine(telemetry(step()));
      if (frame) this.handlers.onTelemetry(frame);
    }, 1000);
  }

  async disconnect(): Promise<void> {
    if (this.timer !== null) window.clearInterval(this.timer);
    this.timer = null;
    this.handlers.onStatus('idle');
  }

  async send(command: DeviceCommand): Promise<void> {
    const result = applyCommand(command);
    const reading = parseLine(result.body);
    if (reading) this.handlers.onTelemetry(reading);
    // A refusal (the pump lock) carries an error object, never a reading.
    if (result.status >= 400) throw new Error(result.body);
  }
}

export function createTransport(
  kind: TransportKind,
  url: string,
  handlers: TransportHandlers,
  controlKey: ControlKeySource = () => '',
): DeviceTransport {
  switch (kind) {
    case 'virtual':
      return new VirtualTransport(handlers);
    case 'serial':
      return new SerialTransport(handlers);
    case 'ws':
      return new WsTransport(url, handlers);
    case 'lan':
    default:
      return new LanTransport(url, handlers, controlKey);
  }
}

/** /api/state → /api/control; any other path is used as given. */
function controlUrlFrom(raw: string): URL {
  const url = new URL(raw);
  url.pathname = url.pathname.replace(/\/api\/(state|stream)$/, '/api/control');
  url.search = '';
  return url;
}

function isLocalWebSocket(raw: string): boolean {
  try {
    return isLocalHost(new URL(raw).hostname);
  } catch {
    return false;
  }
}

/** The board's own refusal, as a code the UI can translate. */
function commandErrorCode(status: number, body: string): string {
  try {
    const parsed = JSON.parse(body) as { error?: string };
    if (typeof parsed.error === 'string') return parsed.error;
  } catch {
    /* a non-JSON refusal falls back to the status below */
  }
  if (status === 401) return 'unauthorized';
  if (status === 503) return 'control-disabled';
  if (status === 405) return 'method-not-allowed';
  return `control-http-${status}`;
}
