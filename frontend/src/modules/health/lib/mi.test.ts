import { describe, expect, it } from 'vitest';

import { isRunning, runLines, type MiSyncRun } from './mi';

describe('mifit logic', () => {
  it('a run is running until it has an end status', () => {
    const run = (status: MiSyncRun['status']) => ({ status }) as MiSyncRun;
    expect(isRunning(undefined)).toBe(true);
    expect(isRunning(run('queued'))).toBe(true);
    expect(isRunning(run('succeeded'))).toBe(false);
    expect(isRunning(run('failed'))).toBe(false);
  });

  it('lists counts and failures per type', () => {
    expect(
      runLines({ sleep: { added: 2, updated: 1 }, heart_rate: { error: 'auth' }, error: 'x' }),
    ).toEqual(['sleep: 2 new, 1 updated', 'heart rate: failed (auth)']);
  });
});
