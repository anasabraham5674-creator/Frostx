import { applyCommand } from '@/lib/device/virtualNode';
import type { VirtualCommand } from '@/lib/device/virtualNode';

export const dynamic = 'force-dynamic';

/** Same control surface as `GET /api/control` on the board, as JSON. */
function sameOrigin(request: Request): boolean {
  const origin = request.headers.get('origin');
  if (!origin) return true; // a server-side caller has no browser origin
  try {
    return new URL(origin).host === new URL(request.url).host;
  } catch {
    return false;
  }
}

function validCommand(value: unknown): value is VirtualCommand {
  if (!value || typeof value !== 'object') return false;
  const command = value as Record<string, unknown>;
  if (command.cmd === 'pump' || command.cmd === 'fan') return typeof command.on === 'boolean';
  if (command.cmd === 'mode') return typeof command.auto === 'boolean';
  return false;
}

export async function POST(request: Request) {
  if (!sameOrigin(request)) {
    return Response.json({ error: 'forbidden-origin' }, { status: 403 });
  }

  let command: unknown;
  try {
    command = await request.json();
  } catch {
    return Response.json({ error: 'bad-json' }, { status: 400 });
  }

  if (!validCommand(command)) {
    return Response.json({ error: 'invalid-command' }, { status: 400 });
  }

  const result = applyCommand(command);
  return new Response(result.body, {
    status: result.status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });
}
