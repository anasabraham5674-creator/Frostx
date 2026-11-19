import { step, telemetry } from '@/lib/device/virtualNode';

export const dynamic = 'force-dynamic';

/**
 * SSE stream in the same shape as `GET /api/stream` on the board.
 * One telemetry frame per second, held open until the client goes away.
 */
export async function GET() {
  const encoder = new TextEncoder();
  let timer: ReturnType<typeof setInterval> | null = null;

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      const send = () => {
        try {
          controller.enqueue(encoder.encode(`data: ${telemetry(step())}\n\n`));
        } catch {
          if (timer) clearInterval(timer);
          timer = null;
        }
      };

      controller.enqueue(encoder.encode(`data: ${telemetry()}\n\n`));
      timer = setInterval(send, 1000);
    },
    cancel() {
      if (timer) clearInterval(timer);
      timer = null;
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    },
  });
}
