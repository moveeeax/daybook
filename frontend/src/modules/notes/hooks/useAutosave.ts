import { useEffect, useRef, useState } from 'react';
import { useBlocker } from 'react-router-dom';

import { useSaveNote } from '@/modules/notes/hooks/useNotes';
import { inputOf, isDirty, problemOf, type Draft } from '@/modules/notes/lib';

const PAUSE_MS = 1000;

/**
 * Saves the draft after a pause in typing, and at once when the page is being
 * left. `base` moves to what was sent, not to the server's trimmed form, so a
 * save never rewrites a field under the cursor.
 */
export function useAutosave(id: string, draft: Draft, initial: Draft) {
  const [base, setBase] = useState(initial);
  // The draft the server refused: retried only when it changes or on demand.
  const [failed, setFailed] = useState<Draft | null>(null);
  const sent = useRef(draft);
  const save = useSaveNote(id, () => setBase(sent.current));
  const { mutate, isPending } = save;
  const dirty = isDirty(draft, base);
  const problem = problemOf(draft);
  // Deleting leaves on purpose.
  const leaving = useRef(false);
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      dirty && !leaving.current && currentLocation.pathname !== nextLocation.pathname,
  );
  const blocked = blocker.state === 'blocked';
  const savable = dirty && !problem && draft !== failed;

  const send = useRef(() => {});
  useEffect(() => {
    send.current = () => {
      sent.current = draft;
      setFailed(null);
      mutate(inputOf(draft, base.slug), { onError: () => setFailed(draft) });
    };
  });

  useEffect(() => {
    if (!savable || isPending) return;
    const timer = setTimeout(() => send.current(), blocked ? 0 : PAUSE_MS);
    return () => clearTimeout(timer);
  }, [draft, savable, isPending, blocked]);

  useEffect(() => {
    if (blocked && !dirty) blocker.proceed?.();
  }, [blocked, dirty, blocker]);

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const stuck = dirty && (problem !== null || draft === failed);
  return {
    status: isPending ? 'Saving…' : stuck ? 'Not saved' : dirty ? 'Unsaved' : 'Saved',
    error: problem && dirty ? problem : draft === failed ? save.error : null,
    retry: draft === failed ? () => send.current() : null,
    /** Set when leaving needs the owner's word: the words cannot be saved. */
    ask: blocked && stuck ? blocker : null,
    leave: () => {
      leaving.current = true;
    },
  };
}
