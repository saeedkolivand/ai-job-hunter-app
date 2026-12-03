import { describe, expect, it } from 'vitest';

import { parseWebsiteInput } from './website';

describe('parseWebsiteInput', () => {
  it.each([
    ['https://zeta.example/careers', 'https://zeta.example'],
    ['  http://zeta.example  ', 'http://zeta.example'],
    ['zeta.example', 'https://zeta.example'],
    ['zeta.example:8080/x', 'https://zeta.example:8080'],
  ])('accepts %s', (input, origin) => expect(parseWebsiteInput(input)).toBe(origin));

  it.each([
    '',
    '   ',
    'ftp://zeta.example',
    'javascript:alert(1)',
    'file:///etc/passwd',
    'https://localhost',
    'not a url',
    'https://',
  ])('rejects %j', (input) => expect(parseWebsiteInput(input)).toBeNull());
});
