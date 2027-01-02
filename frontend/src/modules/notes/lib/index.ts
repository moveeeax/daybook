export type * from './types';
export * from './draft';

/** "otel, tracing , otel" → ["otel", "tracing"]: trimmed, no empties, no repeats. */
export function tagsFrom(text: string): string[] {
  const out: string[] = [];
  for (const t of text.split(',')) {
    const tag = t.trim();
    if (tag && !out.includes(tag)) out.push(tag);
  }
  return out;
}

/**
 * The day a note's row shows: the day it is about when set (the list sorts by
 * it), else the day it was written, read in the browser's zone.
 */
export function noteDay(n: { date?: string | null; created_at: string }): string {
  return new Date(n.date ? `${n.date}T00:00:00Z` : n.created_at).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: n.date ? 'UTC' : undefined,
  });
}
