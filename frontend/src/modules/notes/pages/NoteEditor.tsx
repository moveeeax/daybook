import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import * as Menu from '@radix-ui/react-dropdown-menu';
import { ArrowLeft, MoreHorizontal } from 'lucide-react';

import { useAutosave } from '@/modules/notes/hooks/useAutosave';
import { useDeleteNote } from '@/modules/notes/hooks/useNotes';
import { draftOf, type Draft, type Note, type NoteFacet } from '@/modules/notes/lib';
import { ConfirmDialog } from '@/platform/components/ConfirmDialog';
import { Button } from '@/platform/components/ui/button';

import { MarkdownEditor } from './MarkdownEditor';
import { Properties } from './Properties';
import { TitleField } from './TitleField';

/** What a note just created hands over: typing done while it was being made. */
export interface Handover {
  note: Note;
  draft: Draft;
}

export function NoteEditor({
  note,
  topics,
  tags,
}: {
  note: Note;
  topics: NoteFacet[];
  tags: NoteFacet[];
}) {
  const navigate = useNavigate();
  const location = useLocation();
  const handover = location.state as Handover | null;
  const [saved] = useState(() => draftOf(note));
  const [d, setD] = useState<Draft>(() => handover?.draft ?? saved);
  const [fresh] = useState(() => handover !== null);
  const [confirm, setConfirm] = useState(false);
  const autosave = useAutosave(note.id, d, saved);
  const remove = useDeleteNote(() => navigate('/notes'));
  const set = (k: keyof Draft, v: string) => setD((cur) => ({ ...cur, [k]: v }));

  // The handover is read once: history must not bring an old draft back.
  useEffect(() => {
    if (location.state) navigate(location.pathname, { replace: true, state: null });
  }, [location, navigate]);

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
          {autosave.status}
        </span>
        <Menu.Root>
          <Menu.Trigger asChild>
            <Button variant="ghost" size="sm" aria-label="Note actions">
              <MoreHorizontal className="h-4 w-4" />
            </Button>
          </Menu.Trigger>
          <Menu.Portal>
            <Menu.Content
              align="end"
              className="z-50 min-w-40 rounded-md border border-border bg-card p-1 text-sm text-card-foreground shadow-md"
            >
              <Menu.Item
                className="cursor-pointer rounded px-3 py-2 text-destructive outline-none focus:bg-accent"
                onSelect={() => setConfirm(true)}
              >
                Delete note
              </Menu.Item>
            </Menu.Content>
          </Menu.Portal>
        </Menu.Root>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-16 pt-6 sm:px-8">
        <div className="mx-auto flex max-w-3xl flex-col gap-3">
          <TitleField value={d.title} onChange={(v) => set('title', v)} />
          <Properties draft={d} topics={topics} tags={tags} onChange={set} />
          {autosave.error && (
            <p role="alert" className="flex items-center gap-2 text-sm text-destructive">
              {autosave.error}
              {autosave.retry && (
                <Button variant="outline" size="sm" onClick={autosave.retry}>
                  Retry
                </Button>
              )}
            </p>
          )}
          <MarkdownEditor value={d.body} autoFocus={fresh} onChange={(v) => set('body', v)} />
        </div>
      </div>
      {confirm && (
        <ConfirmDialog
          title={`Delete “${note.title}”?`}
          description="The note goes for good."
          confirmLabel="Delete"
          destructive
          busy={remove.isPending}
          onConfirm={() => {
            autosave.leave();
            remove.mutate(note.id);
          }}
          onClose={() => setConfirm(false)}
        />
      )}
      {autosave.ask && (
        <ConfirmDialog
          title="Leave without saving?"
          description="The last changes to this note could not be saved."
          confirmLabel="Leave"
          destructive
          onConfirm={() => autosave.ask?.proceed?.()}
          onClose={() => autosave.ask?.reset?.()}
        />
      )}
    </>
  );
}
