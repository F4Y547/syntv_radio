import { checkRateLimitAsync, getClientIp, rateLimitHeaders } from "@/lib/listeners";

/** Same-origin image proxy for third-party station logos. */
const REQUEST_TIMEOUT_MS = 6_000;
const MAX_IMAGE_BYTES = 512 * 1024;
const ALLOWED_TYPES = /^image\/(png|jpeg|webp|gif|avif|svg\+xml|x-icon)$/i;

// Returned as a successful image so a broken third-party logo never produces
// a browser console error or a blank tile.
const FALLBACK_LOGO = `<svg xmlns="http://www.w3.org/2000/svg" width="80" height="80" viewBox="0 0 80 80"><rect width="80" height="80" rx="16" fill="#0f2230"/><circle cx="40" cy="42" r="16" fill="none" stroke="#67e8f9" stroke-width="4"/><circle cx="40" cy="42" r="5" fill="#67e8f9"/><path d="M29 31 L51 53" stroke="#67e8f9" stroke-width="4" stroke-linecap="round"/><circle cx="24" cy="58" r="5" fill="#67e8f9"/></svg>`;

function fallbackResponse(rlHeaders: HeadersInit) {
  return new Response(FALLBACK_LOGO, {
    headers: {
      "Content-Type": "image/svg+xml; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
      ...rlHeaders,
    },
  });
}

function isPrivateHost(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (host === "localhost" || host.endsWith(".localhost") || host === "::1") return true;
  if (host.startsWith("fc") || host.startsWith("fd") || host.startsWith("fe80")) return true;
  const octets = host.match(/^\d{1,3}(?:\.\d{1,3}){3}$/);
  if (!octets) return false;
  const [a, b] = octets[0].split(".").map(Number);
  return (
    a === 0 ||
    a === 10 ||
    a === 127 ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 100 && b >= 64 && b <= 127)
  );
}

export async function GET(request: Request) {
  const ip = getClientIp(request);
  const rl = await checkRateLimitAsync(`favicon:${ip}`, 120, 60_000);
  const headers = rateLimitHeaders(rl);
  if (!rl.allowed) return new Response("Too many requests", { status: 429, headers });

  const raw = new URL(request.url).searchParams.get("url");
  if (!raw) return fallbackResponse(headers);

  let target: URL;
  try {
    target = new URL(raw);
  } catch {
    return fallbackResponse(headers);
  }
  if (target.protocol !== "https:" || isPrivateHost(target.hostname)) {
    return fallbackResponse(headers);
  }

  try {
    const response = await fetch(target, {
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      redirect: "follow",
      headers: { Accept: "image/*", "User-Agent": "SyntvRadio/1.0 FaviconProxy/1.0" },
    });
    const finalUrl = new URL(response.url || target.toString());
    const contentType = response.headers.get("content-type") ?? "";
    if (
      !response.ok ||
      finalUrl.protocol !== "https:" ||
      isPrivateHost(finalUrl.hostname) ||
      !ALLOWED_TYPES.test(contentType)
    ) {
      return fallbackResponse(headers);
    }

    const body = await response.arrayBuffer();
    if (body.byteLength > MAX_IMAGE_BYTES) return fallbackResponse(headers);

    return new Response(body, {
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "public, max-age=86400, stale-while-revalidate=604800",
        ...headers,
      },
    });
  } catch {
    return fallbackResponse(headers);
  }
}
