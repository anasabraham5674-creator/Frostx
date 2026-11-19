import type { TransportKind } from './types';

/**
 * Address rules for the device page.
 *
 * The endpoint is entered by the operator, but it can also arrive in a
 * shareable link (`?channel=ws&url=…`). A crafted link must not be able to
 * point the page at somebody else's server and have its numbers presented as
 * this farm's node, so the link is only trusted when it names the local
 * network. Typing an address by hand is an explicit act and stays allowed.
 */

const SCHEMES: Record<'lan' | 'ws', string[]> = {
  lan: ['http:', 'https:'],
  ws: ['ws:', 'wss:'],
};

const LOCAL_SUFFIXES = ['.local', '.lan', '.home.arpa', '.internal'];

/** Loopback, private ranges, link-local, mDNS names and bare hostnames. */
export function isLocalHost(hostname: string): boolean {
  const host = hostname.replace(/^\[|\]$/g, '').toLowerCase();
  if (!host) return false;
  if (host === 'localhost' || host.endsWith('.localhost')) return true;
  if (host === '::1') return true;

  const v4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(host);
  if (v4) {
    const parts = v4.slice(1).map(Number);
    if (parts.some((part) => part > 255)) return false;
    const [a, b] = parts;
    return (
      a === 127 ||
      a === 10 ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 169 && b === 254)
    );
  }

  if (LOCAL_SUFFIXES.some((suffix) => host.endsWith(suffix))) return true;

  // A single label such as "frostx" resolves on the local network, never on the
  // public internet, so it cannot name a remote host.
  return !host.includes('.');
}

export interface EndpointCheck {
  /** The address is well formed and speaks this channel's scheme. */
  ok: boolean;
  /** The address points inside the local network. */
  local: boolean;
  url?: string;
}

export function checkEndpoint(raw: string, kind: TransportKind): EndpointCheck {
  if (kind === 'serial' || kind === 'virtual') return { ok: true, local: true };

  const trimmed = raw.trim();
  if (!trimmed) return { ok: false, local: false };

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { ok: false, local: false };
  }

  if (!SCHEMES[kind].includes(parsed.protocol)) return { ok: false, local: false };
  if (!parsed.hostname) return { ok: false, local: false };

  return { ok: true, local: isLocalHost(parsed.hostname), url: parsed.toString() };
}
