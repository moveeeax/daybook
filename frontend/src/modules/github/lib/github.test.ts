import { describe, expect, it } from 'vitest';

import { RULES, ago, linkOutcome, syncErrorText } from './github';

const now = new Date('2026-12-31T12:00:00Z');

describe('github words', () => {
  it('says how long ago', () => {
    expect(ago(null, now)).toBe('never');
    expect(ago('2026-12-31T11:59:30Z', now)).toBe('just now');
    expect(ago('2026-12-31T09:00:00Z', now)).toBe('3 h ago');
    expect(ago('2026-12-21T12:00:00Z', now)).toBe('10 days ago');
    expect(ago('2025-10-31T12:00:00Z', now)).toBe('14 months ago');
    expect(ago('2023-12-01T12:00:00Z', now)).toBe('3 years ago');
  });

  it('has every rule once', () => {
    expect(new Set(RULES.map((r) => r.key)).size).toBe(6);
  });

  it('words the failures', () => {
    expect(syncErrorText('token_revoked')).toContain('link the account again');
    expect(syncErrorText('other')).toBe('The last sync failed.');
    expect(linkOutcome('ok')).toBeNull();
    expect(linkOutcome('denied')).toContain('declined');
  });
});
