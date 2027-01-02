// Pure helpers for the Health section: date ranges, per-day aggregation of
// raw samples, night selection and tile statistics. No React, no fetch.

import type { SleepSession } from '@/modules/health/lib/types';

/** Calendar day `days` after `day` (YYYY-MM-DD). */
export function shiftDays(day: string, days: number): string {
  return new Date(Date.parse(`${day}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
}

/** Today in the browser's zone. */
export const todayLocal = (): string => dayOfInstant(new Date().toISOString());

export const PRESETS = [7, 30, 90, 365] as const;

export interface DateRange {
  from: string; // YYYY-MM-DD, inclusive
  to: string; // YYYY-MM-DD, inclusive
}

/**
 * Calendar date of an instant in a zone `offsetMin` minutes ahead of UTC.
 * Defaults to the browser's zone at that instant.
 */
export function dayOfInstant(iso: string, offsetMin?: number): string {
  const d = new Date(iso);
  const off = offsetMin ?? -d.getTimezoneOffset();
  return new Date(d.getTime() + off * 60_000).toISOString().slice(0, 10);
}

/** The last `days` days ending on `end`, both ends included. */
export function rangeForDays(days: number, end: string): DateRange {
  return { from: shiftDays(end, -(days - 1)), to: end };
}

/** Whether a calendar date lies inside the range. */
export function inRange(date: string, range: DateRange): boolean {
  return date >= range.from && date <= range.to;
}

/** Every date of the range in order. */
export function daysInRange(range: DateRange): string[] {
  const out: string[] = [];
  for (let d = range.from; d <= range.to; d = shiftDays(d, 1)) out.push(d);
  return out;
}

export interface DayStat {
  date: string;
  min: number;
  avg: number;
  max: number;
  count: number;
}

/** Min, mean and max of raw samples per local day, in date order. */
export function dailyStats(
  samples: { timestamp: string; value: number }[],
  offsetMin?: number,
): DayStat[] {
  const byDay = new Map<string, { min: number; max: number; sum: number; count: number }>();
  for (const s of samples) {
    if (!Number.isFinite(s.value)) continue;
    const date = dayOfInstant(s.timestamp, offsetMin);
    const cur = byDay.get(date);
    if (cur) {
      cur.min = Math.min(cur.min, s.value);
      cur.max = Math.max(cur.max, s.value);
      cur.sum += s.value;
      cur.count += 1;
    } else {
      byDay.set(date, { min: s.value, max: s.value, sum: s.value, count: 1 });
    }
  }
  return [...byDay.entries()]
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([date, v]) => ({ date, min: v.min, avg: v.sum / v.count, max: v.max, count: v.count }));
}

export interface Night {
  /** Local date of waking up. */
  date: string;
  durationMinutes: number;
  asleepMinutes: number;
  deep: number;
  light: number;
  rem: number;
  awake: number;
  score: number | null;
}

/**
 * One night per local wake-up date: the longest session that has stages.
 * Naps and sessions without stages (short daytime sleep) are left out.
 */
export function nights(sessions: SleepSession[], offsetMin?: number): Night[] {
  const best = new Map<string, SleepSession>();
  for (const s of sessions) {
    if (s.is_nap || !s.stages || s.stages.length === 0) continue;
    const date = dayOfInstant(s.end_at, offsetMin);
    const cur = best.get(date);
    if (!cur || s.duration_minutes > cur.duration_minutes) best.set(date, s);
  }
  return [...best.entries()]
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([date, s]) => {
      const sum = { deep: 0, light: 0, rem: 0, awake: 0 };
      for (const st of s.stages) {
        if (st.stage in sum) sum[st.stage as keyof typeof sum] += st.minutes;
      }
      return {
        date,
        durationMinutes: s.duration_minutes,
        asleepMinutes: s.time_asleep_minutes,
        ...sum,
        score: s.sleep_score,
      };
    });
}

/** Mean of the present values and how many there were. */
export function mean(values: (number | null | undefined)[]): { value: number | null; n: number } {
  const present = values.filter((v): v is number => typeof v === 'number' && Number.isFinite(v));
  if (present.length === 0) return { value: null, n: 0 };
  return { value: present.reduce((a, b) => a + b, 0) / present.length, n: present.length };
}

/** Last weight in the range and its change from the first. Rows are in time order. */
export function weightChange(rows: { timestamp: string; weight_kg: number }[]): {
  last: number | null;
  delta: number | null;
  n: number;
} {
  if (rows.length === 0) return { last: null, delta: null, n: 0 };
  const last = rows[rows.length - 1].weight_kg;
  return { last, delta: rows.length > 1 ? last - rows[0].weight_kg : null, n: rows.length };
}

/**
 * One value per day of `days`: the last row of a day that has a value. A
 * later row without the value does not erase an earlier one. Days without a
 * row, and rows outside `days`, give null.
 */
export function alignToDays<T>(
  days: string[],
  rows: T[],
  date: (row: T) => string,
  value: (row: T) => number | null | undefined,
): (number | null)[] {
  const byDate = new Map<string, number>();
  for (const row of rows) {
    const v = value(row);
    if (typeof v === 'number' && Number.isFinite(v)) byDate.set(date(row), v);
  }
  return days.map((d) => byDate.get(d) ?? null);
}

/** A change with one decimal and a sign; a change that rounds to zero is `0.0`. */
export function formatDelta(delta: number): string {
  const r = Math.round(delta * 10) / 10;
  if (r === 0) return '0.0';
  return `${r > 0 ? '+' : ''}${r.toFixed(1)}`;
}

/** Minutes as `h:mm`. */
export function formatMinutes(minutes: number): string {
  const m = Math.round(minutes);
  return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`;
}

/** The period of the same length that ends the day before `range`. */
export function previousRange({ from, to }: DateRange): DateRange {
  const length = daysInRange({ from, to }).length;
  return { from: shiftDays(from, -length), to: shiftDays(from, -1) };
}

/** Longer periods are drawn as weekly means: daily marks would be a pixel wide. */
export const WEEKLY_FROM = 120;

export function weekly(
  days: string[],
  series: (number | null)[][],
): { days: string[]; series: (number | null)[][] } {
  const starts = days.map((_, i) => i).filter((i) => i % 7 === 0);
  return {
    days: starts.map((i) => days[i]),
    series: series.map((data) => starts.map((i) => mean(data.slice(i, i + 7)).value)),
  };
}

/** Round gridline values that cover min..max, about `count` of them. */
export function niceTicks(min: number, max: number, count = 4): number[] {
  const raw = (max - min || 1) / count;
  const power = 10 ** Math.floor(Math.log10(raw));
  const step = power * ([1, 2, 2.5, 5, 10].find((m) => m * power >= raw) ?? 10);
  const first = Math.floor(min / step) * step;
  const ticks = [first];
  while (ticks[ticks.length - 1] < max) ticks.push(ticks[ticks.length - 1] + step);
  return ticks;
}

/** "Dec 4" for 2026-12-04. */
export const shortDay = (day: string): string =>
  new Date(`${day}T00:00:00Z`).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
