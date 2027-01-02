export type * from './types';
export * from './draft';

/** The day a note is about when set (the list sorts by it), else the day it was written. */
function dayFor(n: { date?: string | null; created_at: string }) {
  return {
    at: new Date(n.date ? `${n.date}T00:00:00Z` : n.created_at),
    timeZone: n.date ? 'UTC' : undefined,
  };
}

/** "Dec 20" for a row of the list. */
export function noteDay(n: { date?: string | null; created_at: string }): string {
  const { at, timeZone } = dayFor(n);
  return at.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone });
}

/** "December 2026", the heading of a group of rows. */
export function noteMonth(n: { date?: string | null; created_at: string }): string {
  const { at, timeZone } = dayFor(n);
  return at.toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone });
}
