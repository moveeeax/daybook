import { describe, expect, it } from 'vitest';

import { alignToDays, dailyStats, dayOfInstant, daysInRange, nights, rangeForDays } from './series';
import type { SleepSession } from './types';

describe('health series', () => {
  it('counts the end day in the period', () => {
    expect(rangeForDays(3, '2026-03-02')).toEqual({ from: '2026-02-28', to: '2026-03-02' });
    expect(daysInRange({ from: '2026-02-28', to: '2026-03-02' })).toEqual([
      '2026-02-28',
      '2026-03-01',
      '2026-03-02',
    ]);
  });

  it('groups samples by the local day', () => {
    expect(dayOfInstant('2026-03-01T19:30:00+00:00', 420)).toBe('2026-03-02');
    expect(
      dailyStats(
        [
          { timestamp: '2026-03-01T10:00:00Z', value: 50 },
          { timestamp: '2026-03-01T11:00:00Z', value: 70 },
        ],
        0,
      ),
    ).toEqual([{ date: '2026-03-01', min: 50, avg: 60, max: 70, count: 2 }]);
  });

  it('keeps the longest staged session of a night', () => {
    const base: SleepSession = {
      sleep_id: 'a',
      start_at: '2026-03-01T22:00:00Z',
      end_at: '2026-03-02T05:00:00Z',
      duration_minutes: 420,
      time_asleep_minutes: 400,
      sleep_score: 80,
      is_nap: false,
      stages: [{ stage: 'deep', minutes: 90 }],
    };
    const nap = { ...base, sleep_id: 'b', duration_minutes: 900, is_nap: true };
    expect(nights([base, nap], 0)).toMatchObject([{ date: '2026-03-02', deep: 90, score: 80 }]);
  });

  it('leaves a gap for a day without a value', () => {
    expect(
      alignToDays(
        ['a', 'b'],
        [{ d: 'b', v: 1 }],
        (r) => r.d,
        (r) => r.v,
      ),
    ).toEqual([null, 1]);
  });
});
