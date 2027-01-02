import { useQuery } from '@tanstack/react-query';

import { useApiMutation } from '@/platform/hooks/useApiMutation';
import { api } from '@/platform/lib/api/client';
import { noteKeys } from '@/modules/notes/lib/queryKeys';
import type { Note, NoteFacet, NoteInput } from '@/modules/notes/lib';

const BASE = '/api/v1/notes';

/** A note write changes every list and the note itself. */
const WRITES = [noteKeys.all()] as const;

export interface NoteFilter {
  q?: string;
  topic?: string;
  tag?: string;
}

export interface NoteList {
  data: Note[];
  total: number;
  topics: NoteFacet[];
  tags: NoteFacet[];
}

export function useNoteList(filter: NoteFilter) {
  const query: Record<string, string | number> = { limit: 200 };
  for (const [k, v] of Object.entries(filter)) if (v) query[k] = v;
  return useQuery({
    queryKey: noteKeys.list(JSON.stringify(query)),
    queryFn: async ({ signal }) => await api.getJson<NoteList>(BASE, { query, signal }),
  });
}

/**
 * One note. Nothing is kept after it is closed: the editor takes its fields once,
 * so reopening must start from the server's text, not from an older copy.
 */
export function useNote(id: string, initial?: Note) {
  return useQuery({
    initialData: initial?.id === id ? initial : undefined,
    gcTime: 0,
    queryKey: noteKeys.one(id),
    queryFn: async ({ signal }) =>
      (await api.getJson<{ data: Note }>(`${BASE}/${id}`, { signal })).data,
  });
}

/** POST when `id` is null, else PATCH that note; resolves to the saved note. */
export function useSaveNote(id: string | null, onSuccess?: (n: Note) => void) {
  return useApiMutation(
    async (body: NoteInput) =>
      id
        ? (await api.patchJson<{ data: Note }>(`${BASE}/${id}`, { body })).data
        : (await api.postJson<{ data: Note }>(BASE, { body })).data,
    { invalidate: WRITES, onSuccess },
  );
}

export function useDeleteNote(onSuccess?: () => void) {
  return useApiMutation((id: string) => api.deleteJson<unknown>(`${BASE}/${id}`), {
    invalidate: WRITES,
    onSuccess,
  });
}
