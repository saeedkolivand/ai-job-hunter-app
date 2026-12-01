import { describe, expect, it } from 'vitest';

import { safeHttpUrl, safeMailto } from './safe-http-url';

describe('safeHttpUrl', () => {
  it.each([
    ['https://example.com', 'https://example.com/'],
    ['http://example.com/a?b=1', 'http://example.com/a?b=1'],
    ['  https://example.com/x  ', 'https://example.com/x'],
    ['HTTPS://EXAMPLE.com', 'https://example.com/'],
  ])('accepts %j', (raw, href) => expect(safeHttpUrl(raw)).toBe(href));

  it.each([
    'javascript:alert(1)',
    'JaVaScRiPt:alert(1)',
    '  javascript:alert(1)',
    'data:text/html,<script>1</script>',
    'file:///etc/passwd',
    'ftp://example.com',
    'vbscript:x',
    'example.com',
    '//example.com',
    '',
    '   ',
    null,
    undefined,
  ])('rejects %j', (raw) => expect(safeHttpUrl(raw)).toBeNull());
});

describe('safeMailto', () => {
  it('builds a mailto for a plain address and trims it', () => {
    expect(safeMailto(' jobs@zeta.example ')).toBe('mailto:jobs@zeta.example');
    expect(safeMailto('a.b+tag@sub.example.org')).toBe('mailto:a.b+tag@sub.example.org');
  });

  it.each([
    'a@b.c?cc=evil@x.y',
    'a@b.c&bcc=x@y.z',
    'a@b.c,d@e.f',
    'a@b.c;d@e.f',
    'a b@c.d',
    'a@b.c\nBcc: x@y.z',
    '<a@b.c>',
    '"a"@b.c',
    'a@b',
    '@b.c',
    'a@@b.c',
    'noatsign',
    'a%40b@c.d',
    '',
    null,
    undefined,
  ])('rejects %j', (email) => expect(safeMailto(email)).toBeNull());
});
