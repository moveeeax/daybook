import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';

import { useNoteList, useSaveNote } from '@/modules/notes/hooks/useNotes';
import { noteDay } from '@/modules/notes/lib';
import { Alert, AlertDescription } from '@/platform/components/ui/alert';
import { Button } from '@/platform/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/platform/components/ui/card';
import { Input } from '@/platform/components/ui/input';
import { apiErrorMessage } from '@/platform/lib/api/client';

/** A title is enough to start a note; the rest is filled in on its page. */
function NewNote() {
  const navigate = useNavigate();
  const [title, setTitle] = useState('');
  const save = useSaveNote(null, (n) => navigate(`/notes/${n.id}`));
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (title.trim()) save.mutate({ title: title.trim() });
  };
  return (
    <div className="space-y-2">
      <form className="flex gap-2" onSubmit={submit}>
        <Input
          aria-label="Title of a new note"
          placeholder="Title of a new note"
          maxLength={200}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
        <Button type="submit" disabled={!title.trim() || save.isPending}>
          {save.isPending ? 'Creating…' : 'Add'}
        </Button>
      </form>
      {save.error && (
        <p role="alert" className="text-sm text-destructive">
          {save.error}
        </p>
      )}
    </div>
  );
}

/** The notes, newest first: search, topic filter, a title and a date per row. */
export function NotesPage() {
  const [q, setQ] = useState('');
  const [topic, setTopic] = useState('');
  const notes = useNoteList({ q: q.trim(), topic });
  const topics = notes.data?.topics ?? [];
  const rows = notes.data?.data ?? [];
  return (
    <div className="container mx-auto py-8 max-w-3xl">
      <Card>
        <CardHeader>
          <CardTitle>Notes</CardTitle>
          <CardDescription>Private notes in Markdown.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <NewNote />
          <Input
            type="search"
            aria-label="Search notes"
            placeholder="Search notes"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
          {topics.length > 0 && (
            <div className="flex flex-wrap gap-2" role="group" aria-label="Topic">
              {['', ...topics.map((t) => t.topic ?? '')].map((t) => (
                <Button
                  key={t}
                  type="button"
                  size="sm"
                  variant={topic === t ? 'default' : 'outline'}
                  aria-pressed={topic === t}
                  onClick={() => setTopic(t)}
                >
                  {t || 'All'}
                </Button>
              ))}
            </div>
          )}
          {notes.isPending ? (
            <p className="text-sm text-muted-foreground">Loading…</p>
          ) : notes.isError ? (
            <Alert variant="destructive">
              <AlertDescription className="flex items-center justify-between gap-2">
                {apiErrorMessage(notes.error)}
                <Button size="sm" variant="outline" onClick={() => void notes.refetch()}>
                  Retry
                </Button>
              </AlertDescription>
            </Alert>
          ) : rows.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              {q || topic ? 'No note matches.' : 'No notes yet.'}
            </p>
          ) : (
            <ul className="divide-y divide-border">
              {rows.map((n) => (
                <li key={n.id}>
                  <Link
                    to={`/notes/${n.id}`}
                    className="flex items-baseline justify-between gap-4 rounded py-3 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <span className="min-w-0 break-words text-sm font-medium">{n.title}</span>
                    <span className="shrink-0 text-xs text-muted-foreground">{noteDay(n)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
