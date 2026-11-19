'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import { createTransport } from './transports';
import type {
  ConnectionStatus,
  ControlKeySource,
  DeviceCommand,
  DeviceMode,
  DeviceSignal,
  DeviceTransport,
  Telemetry,
  TransportKind,
} from './types';

export type LogCode = 'connected' | 'disconnected' | 'error' | 'signal' | 'pump' | 'fan' | 'mode';

export interface LogEntry {
  id: number;
  at: number;
  code: LogCode;
  value?: string | boolean;
}

export function useDevice() {
  const [kind, setKind] = useState<TransportKind>('serial');
  const [status, setStatus] = useState<ConnectionStatus>('idle');
  const [detail, setDetail] = useState<string | null>(null);
  const [telemetry, setTelemetry] = useState<Telemetry | null>(null);
  const [log, setLog] = useState<LogEntry[]>([]);
  /** The connected channel refuses commands (external gateway, browser LAN). */
  const [readOnly, setReadOnly] = useState(false);

  const transport = useRef<DeviceTransport | null>(null);
  const sequence = useRef(0);
  const lastSignal = useRef<DeviceSignal | null>(null);
  const lastPump = useRef<boolean | null>(null);
  const lastFan = useRef<boolean | null>(null);
  const lastMode = useRef<DeviceMode | null>(null);

  const push = useCallback((code: LogCode, value?: string | boolean) => {
    sequence.current += 1;
    const entry: LogEntry = { id: sequence.current, at: Date.now(), code, value };
    setLog((prev) => [entry, ...prev].slice(0, 30));
  }, []);

  const disconnect = useCallback(async () => {
    const current = transport.current;
    transport.current = null;
    if (current) {
      await current.disconnect();
      push('disconnected');
    }
    lastSignal.current = null;
    lastPump.current = null;
    lastFan.current = null;
    lastMode.current = null;
    setStatus('idle');
    setTelemetry(null);
    setReadOnly(false);
  }, [push]);

  const connect = useCallback(
    async (nextKind: TransportKind, url: string, controlKey?: ControlKeySource) => {
      if (transport.current) await disconnect();
      setKind(nextKind);
      setDetail(null);
      setStatus('connecting');

      const instance = createTransport(nextKind, url, {
        onTelemetry: (reading) => {
          setTelemetry(reading);
          if (reading.signal !== lastSignal.current) {
            lastSignal.current = reading.signal;
            push('signal', reading.signal);
          }
          if (reading.pump !== lastPump.current) {
            lastPump.current = reading.pump;
            push('pump', reading.pump);
          }
          if (reading.fan !== lastFan.current) {
            lastFan.current = reading.fan;
            push('fan', reading.fan);
          }
          if (reading.mode && reading.mode !== lastMode.current) {
            lastMode.current = reading.mode;
            push('mode', reading.mode);
          }
        },
        onStatus: (next, info) => {
          setStatus(next);
          if (info) setDetail(info);
          if (next === 'connected') push('connected');
          if (next === 'error') push('error', info);
        },
        onNotice: () => undefined,
      }, controlKey);

      transport.current = instance;
      setReadOnly(instance.readOnly);

      try {
        await instance.connect();
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        setStatus('error');
        setDetail(message);
        push('error', message);
        transport.current = null;
      }
    },
    [disconnect, push],
  );

  const send = useCallback(
    async (command: DeviceCommand) => {
      const current = transport.current;
      if (!current) throw new Error('not-connected');
      await current.send(command);
    },
    [],
  );

  useEffect(
    () => () => {
      void transport.current?.disconnect();
    },
    [],
  );

  return { kind, status, detail, telemetry, log, readOnly, connect, disconnect, send };
}
