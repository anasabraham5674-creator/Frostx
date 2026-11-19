import { createLineSplitter, encodeCommand, parseLine } from './protocol';
import type {
  DeviceCommand,
  DeviceTransport,
  TransportHandlers,
  TransportKind,
} from './types';

/* ── USB / Web Serial ─────────────────────────────────────── */

export class SerialTransport implements DeviceTransport {
  readonly kind = 'serial' as const;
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
  private timer: number | null = null;
  private stopped = true;
  private failures = 0;
  private readonly stateUrl: string;

  constructor(
    private url: string,
    private handlers: TransportHandlers,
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

  async send(): Promise<void> {
    // Read-only channel: /api/control needs the node's key and a same-origin
    // page. A hosted https page cannot reach a local http board anyway.
    throw new Error('lan-is-read-only');
  }
}

/** /api/stream → /api/state; anything else is used as provided. */
function stateUrlFrom(raw: string): string {
  try {
    const url = new URL(raw);
    if (url.pathname.endsWith('/api/stream')) {
      url.pathname = url.pathname.replace(/\/api\/stream$/, '/api/state');
    }
    return url.toString();
  } catch {
    return raw;
  }
}

/* ── WebSocket (gateway or broker) ────────────────────────── */

export class WsTransport implements DeviceTransport {
  readonly kind = 'ws' as const;
  private socket: WebSocket | null = null;

  constructor(
    private url: string,
    private handlers: TransportHandlers,
  ) {}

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
    if (this.socket?.readyState !== WebSocket.OPEN) throw new Error('socket-closed');
    this.socket.send(encodeCommand(command).trim());
  }
}

/* ── Virtual node (the app's own simulator) ───────────────── */

/**
 * Reads the same SSE frames from `/api/virtual-node/stream` and posts commands
 * to `/api/virtual-node/control`, so the app runs its whole control path with
 * no hardware. The UI labels this channel as virtual; it protects nothing.
 */
export class VirtualTransport implements DeviceTransport {
  readonly kind = 'virtual' as const;
  private source: EventSource | null = null;

  constructor(private handlers: TransportHandlers) {}

  async connect(): Promise<void> {
    this.handlers.onStatus('connecting');

    await new Promise<void>((resolve, reject) => {
      const source = new EventSource('/api/virtual-node/stream');
      this.source = source;

      source.onopen = () => {
        this.handlers.onStatus('connected');
        resolve();
      };

      source.onmessage = (event) => {
        const telemetry = parseLine(String(event.data));
        if (telemetry) this.handlers.onTelemetry(telemetry);
      };

      source.onerror = () => {
        // EventSource retries by itself; a closed stream is a real failure.
        if (this.source?.readyState === 2) this.handlers.onStatus('error', 'virtual-stream-closed');
      };
    });
  }

  async disconnect(): Promise<void> {
    this.source?.close();
    this.source = null;
    this.handlers.onStatus('idle');
  }

  async send(command: DeviceCommand): Promise<void> {
    const response = await fetch('/api/virtual-node/control', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(command),
    });

    const line = await response.text();
    const telemetry = parseLine(line);
    if (telemetry) {
      this.handlers.onTelemetry(telemetry);
      return;
    }

    // A refusal (the pump lock) carries an error, never a reading.
    if (!response.ok) throw new Error(line || `virtual-control-${response.status}`);
  }
}

export function createTransport(
  kind: TransportKind,
  url: string,
  handlers: TransportHandlers,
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
      return new LanTransport(url, handlers);
  }
}
