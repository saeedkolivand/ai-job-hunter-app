import { describe, expect, it } from 'vitest';

import { filterByRole, toggleRole } from './role-filter';

const roles = [
  { id: 'a', title: 'A' },
  { id: 'b', title: 'B' },
  { id: 'c', title: 'C' },
];
const rows = [{ baseResumeId: 'a' }, { baseResumeId: 'b' }, {}];

describe('toggleRole', () => {
  it('deselects one role out of "all"', () => {
    expect(toggleRole(roles, null, 'b')).toEqual(['a', 'c']);
  });
  it('collapses back to all when every role is selected again', () => {
    expect(toggleRole(roles, ['a', 'c'], 'b')).toBeNull();
  });
  it('never empties the selection', () => {
    expect(toggleRole(roles, ['a'], 'a')).toBeNull();
  });
});

describe('filterByRole', () => {
  it('shows everything by default', () => {
    expect(filterByRole(rows, roles, null)).toHaveLength(3);
  });
  it('hides rows whose base résumé is not selected, keeping rows with none recorded', () => {
    expect(filterByRole(rows, roles, ['a'])).toEqual([{ baseResumeId: 'a' }, {}]);
  });
  it('ignores a selection that names only deleted résumés', () => {
    expect(filterByRole(rows, roles, ['gone'])).toHaveLength(3);
  });
  it('does nothing below two base résumés', () => {
    expect(filterByRole(rows, roles.slice(0, 1), ['a'])).toHaveLength(3);
  });
});
