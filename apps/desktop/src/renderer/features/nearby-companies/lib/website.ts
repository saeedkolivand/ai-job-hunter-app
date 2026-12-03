import { safeHttpUrl } from '@/lib/safe-http-url';

/**
 * The origin of a hand-typed website, or `null` when it is not a valid http(s) address. A bare
 * host (`zeta.example`) gets `https://`; any other scheme (`ftp:`, `javascript:`) is rejected.
 */
export function parseWebsiteInput(raw: string): string | null {
  const text = raw.trim();
  if (!text || /\s/.test(text)) return null;
  const withScheme =
    /^[a-z][a-z0-9+.-]*:/i.test(text) && !/^[^/]+:\d+(\/|$)/.test(text) ? text : `https://${text}`;
  const href = safeHttpUrl(withScheme);
  if (!href) return null;
  const url = new URL(href);
  // A usable website has a dotted host (rejects `https://x`), not an IP-less single label.
  return url.hostname.includes('.') ? url.origin : null;
}
