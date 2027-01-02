import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, useBlocker, useNavigate, useParams } from 'react-router-dom';

import { ConfirmDialog } from '@/platform/components/ConfirmDialog';
import { FormField } from '@/platform/components/FormField';
import { Button } from '@/platform/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/platform/components/ui/card';
import { apiErrorMessage } from '@/platform/lib/api/client';
import { useDeleteNote, useNote, useSaveNote } from '@/modules/notes/hooks/useNotes';
import { draftOf, isDirty, mergeSaved, tagsFrom, type Draft, type Note } from '@/modules/notes/lib';

import { MarkdownEditor } from './MarkdownEditor';

/** The page frame of one note, in the layout of the other pages. */
function Frame({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="container mx-auto py-8 max-w-3xl space-y-3">
      <Link to="/notes" className="text-sm text-muted-foreground hover:text-foreground">
        ← All notes
      </Link>
      <Card>
        <CardHeader>
          <CardTitle className="break-words">{title}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">{children}</CardContent>
      </Card>
    </div>
  );
}

/** One note: the fields of a blog post and one field for its Markdown. */
export function NoteEditorPage() {
  const { id = '' } = useParams();
  const note = useNote(id);
  if (note.isPending) {
    return (
      <Frame title="Note">
        <p className="text-sm text-muted-foreground">Loading…</p>
      </Frame>
    );
  }
  if (note.isError || !note.data) {
    return (
      <Frame title="Note">
        <p role="alert" className="text-sm text-destructive">
          {apiErrorMessage(note.error)}
        </p>
        <Button variant="outline" onClick={() => void note.refetch()}>
          Retry
        </Button>
      </Frame>
    );
  }
  return <Editor key={note.data.id} note={note.data} />;
}

function Editor({ note }: { note: Note }) {
  const navigate = useNavigate();
  const [d, setD] = useState<Draft>(() => draftOf(note));
  const [confirm, setConfirm] = useState(false);
  // The last version the server confirmed: what "unsaved" compares against.
  const [base, setBase] = useState<Draft>(() => draftOf(note));
  // What the save in flight sent, so words typed meanwhile survive its answer.
  const sent = useRef<Draft | null>(null);
  const save = useSaveNote(note.id, (n) => {
    const saved = draftOf(n);
    const submitted = sent.current;
    setBase(saved);
    setD((cur) => (submitted ? mergeSaved(cur, submitted, saved) : saved));
  });
  // Deleting leaves on purpose; the blocker must not ask about the draft.
  const leaving = useRef(false);
  const remove = useDeleteNote(() => {
    leaving.current = true;
    navigate('/notes');
  });
  const dirty = isDirty(d, base);
  const set = (k: keyof Draft) => (e: { target: { value: string } }) =>
    setD((cur) => ({ ...cur, [k]: e.target.value }));

  // Leaving the page with unsaved words asks first: the tab closing through
  // the browser's prompt, a move inside the app through a confirm dialog.
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      dirty && !leaving.current && currentLocation.pathname !== nextLocation.pathname,
  );

  const submit = () => {
    sent.current = d;
    save.mutate({
      title: d.title.trim(),
      topic: d.topic.trim(),
      tags: tagsFrom(d.tags),
      summary: d.summary.trim(),
      body: d.body,
      date: d.date || null,
      ...(d.slug.trim() && d.slug.trim() !== base.slug ? { slug: d.slug.trim() } : {}),
    });
  };

  return (
    <Frame title={d.title || 'Untitled'}>
      <FormField
        id="note-title"
        label="Title"
        value={d.title}
        onChange={set('title')}
        required
        maxLength={200}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField
          id="note-topic"
          label="Topic"
          value={d.topic}
          onChange={set('topic')}
          maxLength={60}
        />
        <FormField
          id="note-tags"
          label="Tags, comma between"
          value={d.tags}
          onChange={set('tags')}
        />
        <FormField
          id="note-slug"
          label="Slug"
          value={d.slug}
          onChange={set('slug')}
          maxLength={120}
          pattern="[a-z0-9]+(-[a-z0-9]+)*"
        />
        <FormField
          id="note-date"
          label="Day it is about (optional)"
          value={d.date}
          onChange={set('date')}
          type="date"
          className="dark:[color-scheme:dark]"
        />
      </div>
      <FormField
        id="note-summary"
        label="Summary"
        value={d.summary}
        onChange={set('summary')}
        maxLength={500}
        placeholder="One or two lines for a list"
      />
      {save.error && (
        <p role="alert" className="text-sm text-destructive">
          {save.error}
        </p>
      )}
      <MarkdownEditor value={d.body} onChange={(body) => setD((cur) => ({ ...cur, body }))} />
      <div className="flex items-center justify-end gap-2">
        <span className="mr-auto text-sm text-muted-foreground">
          {dirty ? 'Unsaved changes' : 'Saved'}
        </span>
        <Button variant="ghost" onClick={() => setConfirm(true)}>
          Delete
        </Button>
        <Button disabled={!dirty || save.isPending} onClick={submit}>
          {save.isPending ? 'Saving…' : 'Save'}
        </Button>
      </div>
      {confirm && (
        <ConfirmDialog
          title={`Delete “${note.title}”?`}
          description="The note goes for good."
          confirmLabel="Delete"
          destructive
          busy={remove.isPending}
          onConfirm={() => remove.mutate(note.id)}
          onClose={() => setConfirm(false)}
        />
      )}
      {blocker.state === 'blocked' && (
        <ConfirmDialog
          title="Leave without saving?"
          description="The changes to this note are not saved yet."
          confirmLabel="Leave"
          destructive
          onConfirm={() => blocker.proceed()}
          onClose={() => blocker.reset()}
        />
      )}
    </Frame>
  );
}
