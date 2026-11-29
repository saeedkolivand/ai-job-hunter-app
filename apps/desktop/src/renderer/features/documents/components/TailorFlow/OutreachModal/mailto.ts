/**
 * A `mailto:` link for an email draft whose first line is `Subject: …` (the
 * shape every email prompt asks for). Undefined without a recipient or a body —
 * a link that opens an empty compose window is worse than no link. The address
 * is user-typed: it is URI-encoded, and anything that isn't a plain single
 * address (whitespace, `,`, `;`, `?`) is rejected so it cannot smuggle extra
 * recipients or header fields into the compose window.
 */
/** C0 controls, DEL and NEL (U+0085): never valid in an address or a subject line. */
function hasControlChar(s: string): boolean {
  return Array.from(s).some((c) => {
    const n = c.charCodeAt(0);
    return n <= 0x1f || n === 0x7f || n === 0x85;
  });
}

export function buildMailto(recipient: string, rawDraft: string): string | undefined {
  const to = recipient.trim();
  if (!to || /[\s,;?&#]/.test(to) || hasControlChar(to)) return undefined;
  const firstLine = rawDraft.split(/\r?\n/)[0] ?? '';
  const m = /^Subject:\s*(.*)$/i.exec(firstLine);
  const subject = m ? (m[1]?.trim() ?? '') : '';
  if (hasControlChar(subject)) return undefined;
  const body = (m ? rawDraft.slice(firstLine.length) : rawDraft).trim();
  if (!body) return undefined;
  return `mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}
