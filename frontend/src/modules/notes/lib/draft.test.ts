import { describe, expect, it } from 'vitest';

import { draftOf, inputOf, isDirty, problemOf, type Draft } from './draft';
import type { Note } from './types';

const note = (over: Partial<Note> = {}): Note =>
  ({
    id: 'n1',
    slug: 'state',
    title: 'State',
    summary: '',
    body: 'one',
    status: 'private',
    topic: 'Terraform',
    tags: ['terraform', 'state'],
    project_id: null,
    task_id: null,
    published_at: null,
    created_at: '2026-10-01T00:00:00Z',
    updated_at: '2026-10-01T00:00:00Z',
    ...over,
  }) as Note;

describe('draftOf', () => {
  it('turns a note into editable strings', () => {
    expect(draftOf(note({ project_id: 'p1' }))).toEqual({
      title: 'State',
      topic: 'Terraform',
      tags: 'terraform, state',
      summary: '',
      slug: 'state',
      body: 'one',
      date: '',
    });
    expect(draftOf(note({ date: '2026-05-02' })).date).toBe('2026-05-02');
  });

  it('a missing body is an empty string', () => {
    const d = draftOf(note({ body: undefined }));
    expect(d.body).toBe('');
  });
});

describe('isDirty', () => {
  it('compares every field', () => {
    const base = draftOf(note());
    expect(isDirty(base, base)).toBe(false);
    expect(isDirty({ ...base, summary: 'x' }, base)).toBe(true);
  });
});

describe('problemOf', () => {
  it('waits for a title and a well-formed slug', () => {
    const d = draftOf(note());
    expect(problemOf(d)).toBeNull();
    expect(problemOf({ ...d, title: '  ' })).toMatch(/title/);
    expect(problemOf({ ...d, slug: 'half-' })).toMatch(/Slug/);
  });
});

describe('inputOf', () => {
  it('trims, splits the tags and sends the slug only when it changed', () => {
    const d: Draft = { ...draftOf(note()), title: ' State ', tags: 'a, b, a,' };
    expect(inputOf(d, 'state')).toMatchObject({ title: 'State', tags: ['a', 'b'], date: null });
    expect(inputOf(d, 'state')).not.toHaveProperty('slug');
    expect(inputOf({ ...d, slug: 'other' }, 'state').slug).toBe('other');
  });
});
