import { useEffect, useRef, useState } from 'react';
import { Link, useBlocker, useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';

import { useSaveNote } from '@/modules/notes/hooks/useNotes';
import { draftOf, type Note } from '@/modules/notes/lib';
import { ConfirmDialog } from '@/platform/components/ConfirmDialog';
import { Button } from '@/platform/components/ui/button';

import { MarkdownEditor } from './MarkdownEditor';
import type { Handover } from './NoteEditor';
import { TitleField } from './TitleField';

/**
 * An empty sheet. The note is made when the title is finished (Enter, or moving
 * on), because its slug comes from the title it is created with.
 */
export function NewNote({ topic }: { topic: string }) {
  const navigate = useNavigate();
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [created, setCreated] = useState<Note | null>(null);
  const typed = useRef({ title, body });
  useEffect(() => {
    typed.current = { title, body };
  });
  const save = useSaveNote(null, setCreated);
  const sending = useRef(false);
  const create = () => {
    if (sending.current || !title.trim()) return;
    sending.current = true;
    save.mutate(
      { title: title.trim(), body, ...(topic ? { topic } : {}) },
      {
        onError: () => {
          sending.current = false;
        },
      },
    );
  };

  const dirty = !created && (title.trim() !== '' || body !== '');
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      dirty && currentLocation.pathname !== nextLocation.pathname,
  );
  const blocked = blocker.state === 'blocked';

  // Once it exists: carry on to where the owner was going, or open the note.
  useEffect(() => {
    if (!created) return;
    if (blocked) {
      blocker.proceed?.();
      return;
    }
    const now = typed.current;
    const draft = { ...draftOf(created), body: now.body };
    const state: Handover = { note: created, draft };
    navigate(`/notes/${created.id}`, { replace: true, state });
  }, [created, blocked, blocker, navigate]);

  return (
    <>
      <div className="flex min-h-14 items-center gap-3 border-b px-4 py-2">
        <Button asChild variant="ghost" size="sm" className="md:hidden">
          <Link to="/notes">
            <ArrowLeft className="mr-1 h-4 w-4" />
            Notes
          </Link>
        </Button>
        <span role="status" className="ml-auto text-xs text-muted-foreground">
          {save.isPending ? 'Creating…' : 'Type a title to create the note'}
        </span>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-16 pt-6 sm:px-8">
        <div className="mx-auto flex max-w-3xl flex-col gap-3">
          <TitleField
            autoFocus
            value={title}
            onChange={setTitle}
            onEnter={create}
            onBlur={create}
          />
          {save.error && (
            <p role="alert" className="text-sm text-destructive">
              {save.error}
            </p>
          )}
          <MarkdownEditor value={body} onChange={setBody} />
        </div>
      </div>
      {blocked && !save.isPending && !created && (
        <ConfirmDialog
          title="Leave without saving?"
          description="This note has not been created: it needs a title."
          confirmLabel="Leave"
          destructive
          onConfirm={() => blocker.proceed?.()}
          onClose={() => blocker.reset?.()}
        />
      )}
    </>
  );
}
