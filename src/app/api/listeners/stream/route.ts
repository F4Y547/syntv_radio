import { getListenerStore, getClientIp, checkRateLimitAsync, listenerConfig } from "@/lib/listeners";

/**
 * Short-lived SSE snapshot stream. Vercel functions have a hard 300s limit,
 * so the stream intentionally closes after MAX_STREAM_MS and asks the client
 * to reconnect. Idle keep-alive comments stop proxy timeouts in between.
 */
const MAX_STREAM_MS = 60_000;
const KEEPALIVE_MS = 15_000;

export async function GET(request: Request) {
  const ip = getClientIp(request);
  const rl = await checkRateLimitAsync(`listeners:stream:${ip}`, 30, 60_000);
  if (!rl.allowed) {
    return new Response("Too many requests", { status: 429 });
  }

  const intervalMs = Math.max(2000, listenerConfig.updateIntervalSeconds * 1000);
  const encoder = new TextEncoder();

  let closed = false;
  let timer: ReturnType<typeof setInterval> | null = null;
  let keepAliveTimer: ReturnType<typeof setInterval> | null = null;
  let maxTimer: ReturnType<typeof setTimeout> | null = null;

  const closeStream = (controller: ReadableStreamDefaultController<Uint8Array>) => {
    if (closed) return;
    closed = true;
    if (timer) clearInterval(timer);
    if (keepAliveTimer) clearInterval(keepAliveTimer);
    if (maxTimer) clearTimeout(maxTimer);
    try {
      controller.close();
    } catch {
      // Already closed by the runtime.
    }
  };

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = async (reconnect = false) => {
        if (closed) return;
        try {
          const store = getListenerStore();
          const counts = await store.getLiveCounts(Date.now());
          // The stream can close while the store query is in flight.
          if (closed) return;
          const payload = `data: ${JSON.stringify({ success: true, reconnect, ...counts })}\n\n`;
          try {
            controller.enqueue(encoder.encode(payload));
          } catch {
            // Already closed by the runtime or the client.
          }
        } catch (error) {
          if (closed) return;
          console.error("[listeners/stream]", error);
          const payload = `data: ${JSON.stringify({ success: false, error: "Listener count unavailable" })}\n\n`;
          try {
            controller.enqueue(encoder.encode(payload));
          } catch {
            // Closed while the store was resolving.
          }
        }
      };

      await send();
      if (closed) return;

      timer = setInterval(() => {
        void send();
      }, intervalMs);
      keepAliveTimer = setInterval(() => {
        if (!closed) {
          try {
            controller.enqueue(encoder.encode(": keep-alive\n\n"));
          } catch {
            closeStream(controller);
          }
        }
      }, KEEPALIVE_MS);
      maxTimer = setTimeout(() => {
        void send(true).finally(() => closeStream(controller));
      }, MAX_STREAM_MS);

      request.signal.addEventListener("abort", () => closeStream(controller), { once: true });
    },
    cancel() {
      closed = true;
      if (timer) clearInterval(timer);
      if (keepAliveTimer) clearInterval(keepAliveTimer);
      if (maxTimer) clearTimeout(maxTimer);
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-store, no-cache, must-revalidate",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
