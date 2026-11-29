import { describe, expect, it } from 'vitest';

import { buildMailto } from './mailto';

describe('buildMailto', () => {
  it('splits the Subject line from the body and encodes both', () => {
    expect(buildMailto(' rita@example.com ', 'Subject: Hello & hi\n\nLine one\nLine two')).toBe(
      'mailto:rita%40example.com?subject=Hello%20%26%20hi&body=Line%20one%0ALine%20two'
    );
  });

  it('parses a CRLF draft: the Subject line carries no stray carriage return', () => {
    expect(buildMailto('a@b.co', 'Subject: Hi\r\n\r\nBody one\r\nBody two')).toBe(
      'mailto:a%40b.co?subject=Hi&body=Body%20one%0D%0ABody%20two'
    );
  });

  it('uses the whole draft as the body when there is no Subject line', () => {
    expect(buildMailto('a@b.co', 'Just a body')).toBe(
      'mailto:a%40b.co?subject=&body=Just%20a%20body'
    );
  });

  it('rejects control characters (NUL, DEL, U+0085) in the recipient and the subject', () => {
    const nul = String.fromCharCode(0);
    const nel = String.fromCharCode(0x85);
    const del = String.fromCharCode(0x7f);
    const body = '\n\nbody';
    expect(buildMailto(`a@b.co${nul}`, `Subject: x${body}`)).toBeUndefined();
    expect(buildMailto(`a${nel}@b.co`, `Subject: x${body}`)).toBeUndefined();
    expect(buildMailto('a@b.co', `Subject: hi${nul}there${body}`)).toBeUndefined();
    expect(buildMailto('a@b.co', `Subject: hi${nel}there${body}`)).toBeUndefined();
    expect(buildMailto('a@b.co', `Subject: hi${del}${body}`)).toBeUndefined();
    expect(buildMailto('a@b.co', `Subject: fine${body}`)).toBeDefined();
  });

  it.each([
    ['no recipient', '  ', 'Subject: x\n\nbody'],
    ['no body', 'a@b.co', 'Subject: only a subject'],
    ['a second recipient', 'a@b.co,c@d.co', 'Subject: x\n\nbody'],
    ['a header-injection attempt', 'a@b.co?bcc=evil@x.co', 'Subject: x\n\nbody'],
    ['whitespace in the address', 'a@b.co c@d.co', 'Subject: x\n\nbody'],
  ])('returns undefined for %s', (_name, to, draft) => {
    expect(buildMailto(to, draft)).toBeUndefined();
  });
});
