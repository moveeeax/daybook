import { describe, expect, it } from 'vitest';

import {
  alignToDays,
  dailyStats,
  dayOfInstant,
  daysInRange,
  niceTicks,
  nights,
  previousRange,
  rangeForDays,
  weekly,
} from './series';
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

  it('compares with the period just before', () => {
    expect(previousRange({ from: '2026-03-08', to: '2026-03-14' })).toEqual({
      from: '2026-03-01',
      to: '2026-03-07',
    });
  });

  it('draws long periods as weekly means', () => {
    const days = daysInRange({ from: '2026-03-01', to: '2026-03-09' });
    const values = [1, 2, 3, 4, 5, 6, 7, null, 10];
    expect(weekly(days, [values])).toEqual({
      days: ['2026-03-01', '2026-03-08'],
      series: [[4, 10]],
    });
  });

  it('picks round gridlines around the data', () => {
    expect(niceTicks(0, 13980)).toEqual([0, 5000, 10000, 15000]);
    expect(niceTicks(47, 53)).toEqual([46, 48, 50, 52, 54]);
  });
});
