/**
 * The normalised URL when `raw` is a well-formed `http(s)` URL, else `null`.
 * Gate for every href/opener target built from backend or scraped data: a
 * `javascript:`/`file:`/custom-scheme value never reaches the DOM or the OS.
 */
export function safeHttpUrl(raw: string | null | undefined): string | null {
  if (!raw) return null;
  try {
    const u = new URL(raw.trim());
    return u.protocol === 'http:' || u.protocol === 'https:' ? u.href : null;
  } catch {
    return null;
  }
}

// No whitespace, quotes, URL/mailto delimiters or backslash in either half.
const PLAIN_EMAIL = /^[^\s@<>"',;:?&=%#/\\]+@[^\s@<>"',;:?&=%#/\\]+\.[^\s@<>"',;:?&=%#/\\]+$/;

/** `mailto:` URL for a plainly shaped address, else `null` (no header-injection characters). */
export function safeMailto(email: string | null | undefined): string | null {
  const e = email?.trim();
  return e && PLAIN_EMAIL.test(e) ? `mailto:${e}` : null;
}
