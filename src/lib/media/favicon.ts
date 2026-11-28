/** Route third-party logos through the same-origin proxy so CORP headers
 * on external image hosts cannot break station artwork in the browser. */
export function proxiedFavicon(url: string | null | undefined): string {
  if (!url) return "";
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:") return "";
    return `/api/favicon?url=${encodeURIComponent(url)}`;
  } catch {
    return "";
  }
}
