import type { Note, NoteInput } from './types';

/** The editor's fields, all as the strings the inputs hold. */
export interface Draft {
  title: string;
  topic: string;
  tags: string;
  summary: string;
  slug: string;
  body: string;
  /** The day the note is about, YYYY-MM-DD, or ''. */
  date: string;
}

const KEYS: readonly (keyof Draft)[] = [
  'title',
  'topic',
  'tags',
  'summary',
  'slug',
  'body',
  'date',
];

export const draftOf = (n: Note): Draft => ({
  title: n.title,
  topic: n.topic,
  tags: n.tags.join(', '),
  summary: n.summary,
  slug: n.slug,
  body: n.body ?? '',
  date: n.date ?? '',
});

export const isDirty = (d: Draft, base: Draft): boolean => KEYS.some((k) => d[k] !== base[k]);

/** "otel, tracing , otel" → ["otel", "tracing"]: trimmed, no empties, no repeats. */
export function tagsFrom(text: string): string[] {
  const out: string[] = [];
  for (const t of text.split(',')) {
    const tag = t.trim();
    if (tag && !out.includes(tag)) out.push(tag);
  }
  return out;
}

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;

/** Why the draft cannot be saved yet, or null. Autosave waits instead of failing. */
export function problemOf(d: Draft): string | null {
  if (!d.title.trim()) return 'Add a title to save';
  if (d.slug && !SLUG.test(d.slug)) return 'Slug: lowercase letters, digits and single dashes';
  return null;
}

/** The PATCH body of a draft; the slug goes only when it was changed. */
export const inputOf = (d: Draft, savedSlug: string): NoteInput => ({
  title: d.title.trim(),
  topic: d.topic.trim(),
  tags: tagsFrom(d.tags),
  summary: d.summary.trim(),
  body: d.body,
  date: d.date || null,
  ...(d.slug && d.slug !== savedSlug ? { slug: d.slug } : {}),
});
