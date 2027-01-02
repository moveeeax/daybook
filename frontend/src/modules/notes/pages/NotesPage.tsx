import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { FileText, Plus, Search, X } from 'lucide-react';

import { useNote, useNoteList } from '@/modules/notes/hooks/useNotes';
import { excerpt, noteDay, noteMonth, type Note } from '@/modules/notes/lib';
import { Button } from '@/platform/components/ui/button';
import { Input } from '@/platform/components/ui/input';
import { apiErrorMessage } from '@/platform/lib/api/client';
import { cn } from '@/platform/lib/utils';

import { NewNote } from './NewNote';
import { NoteEditor, type Handover } from './NoteEditor';

import './notes.css';

interface Filter {
  topic?: string;
  tag?: string;
}

interface Choice {
  key: string;
  label: string;
  count?: number;
  filter: Filter;
}

const same = (a: Filter, b: Filter) => a.topic === b.topic && a.tag === b.tag;

const ITEM =
  'rounded-md text-sm hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

function OpenNote({ id }: { id: string }) {
  const handover = useLocation().state as Handover | null;
  const note = useNote(id, handover?.note);
  const facets = useNoteList({}).data;
  if (note.data) {
    return (
      <NoteEditor
        key={note.data.id}
        note={note.data}
        topics={facets?.topics ?? []}
        tags={facets?.tags ?? []}
      />
    );
  }
  return (
    <div className="space-y-3 p-6 text-sm">
      {note.isError ? (
        <>
          <p role="alert" className="text-destructive">
            {apiErrorMessage(note.error)}
          </p>
          <Button variant="outline" size="sm" onClick={() => void note.refetch()}>
            Retry
          </Button>
          <Link to="/notes" className="block text-muted-foreground md:hidden">
            ← All notes
          </Link>
        </>
      ) : (
        <p className="text-muted-foreground">Loading…</p>
      )}
    </div>
  );
}

/**
 * Notes as one panel of the page's width: filters, the list by month and the
 * open note. On a narrow screen the list and the note are two screens.
 */
export function NotesPage() {
  const { id } = useParams();
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState<Filter>({});
  const list = useNoteList({ q: q.trim(), ...filter });
  const all = useNoteList({}).data;
  const search = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        search.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const everything: Choice = { key: 'all', label: 'All notes', count: all?.total, filter: {} };
  const topics: Choice[] = (all?.topics ?? []).map((t) => ({
    key: `topic:${t.topic}`,
    label: t.topic ?? '',
    count: t.count,
    filter: { topic: t.topic },
  }));
  const tags: Choice[] = (all?.tags ?? []).map((t) => ({
    key: `tag:${t.tag}`,
    label: `#${t.tag}`,
    count: t.count,
    filter: { tag: t.tag },
  }));
  const pick = (f: Filter) => setFilter(same(f, filter) ? {} : f);

  const row = (c: Choice) => (
    <button
      key={c.key}
      type="button"
      aria-pressed={same(c.filter, filter)}
      onClick={() => pick(c.filter)}
      className={cn(
        ITEM,
        'flex w-full items-center justify-between gap-2 px-3 py-1.5 text-left',
        same(c.filter, filter) ? 'bg-accent font-medium' : 'text-muted-foreground',
      )}
    >
      <span className="truncate">{c.label}</span>
      <span className="text-xs tabular-nums text-muted-foreground">{c.count}</span>
    </button>
  );

  const rows = list.data?.data ?? [];
  const months = new Map<string, Note[]>();
  for (const n of rows) months.set(noteMonth(n), [...(months.get(noteMonth(n)) ?? []), n]);

  const filtered = filter.topic ?? (filter.tag ? `#${filter.tag}` : null);
  const chip = (c: Choice) => (
    <button
      key={c.key}
      type="button"
      aria-pressed={same(c.filter, filter)}
      onClick={() => pick(c.filter)}
      className={cn(
        'rounded-full border px-2.5 py-1 text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
        same(c.filter, filter)
          ? 'border-primary bg-primary text-primary-foreground'
          : 'text-muted-foreground hover:bg-accent hover:text-foreground',
      )}
    >
      {c.label}
    </button>
  );

  return (
    <div className="container mx-auto flex h-[calc(100dvh-3.5rem-1px)] min-h-[32rem] flex-col gap-4 py-4 md:py-8">
      <div className={cn('items-center justify-between gap-3 md:flex', id ? 'hidden' : 'flex')}>
        <h1 className="text-3xl font-bold">Notes</h1>
        <Button asChild>
          <Link to="/notes/new">
            <Plus className="mr-1 h-4 w-4" />
            New note
          </Link>
        </Button>
      </div>

      <div className="flex min-h-0 flex-1 overflow-hidden rounded-md border bg-card">
        <aside
          aria-label="Filters"
          className="hidden w-60 shrink-0 flex-col gap-5 overflow-y-auto border-r p-3 lg:flex"
        >
          {row(everything)}
          {topics.length > 0 && (
            <div className="space-y-1">
              <h2 className="px-3 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Topics
              </h2>
              {topics.map(row)}
            </div>
          )}
          {tags.length > 0 && (
            <div className="space-y-2">
              <h2 className="px-3 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Tags
              </h2>
              <div className="flex flex-wrap gap-1.5 px-3">{tags.map(chip)}</div>
            </div>
          )}
        </aside>

        <section
          aria-label="Notes"
          className={cn(
            'min-w-0 flex-col md:flex md:w-96 md:shrink-0 md:border-r',
            id ? 'hidden' : 'flex w-full',
          )}
        >
          <div className="space-y-2 border-b p-3">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                ref={search}
                type="search"
                aria-label="Search notes"
                placeholder="Search notes  (Ctrl K)"
                className="pl-9"
                value={q}
                onChange={(e) => setQ(e.target.value)}
              />
            </div>
            <div className="flex gap-1.5 overflow-x-auto lg:hidden">
              {[{ ...everything, label: 'All' }, ...topics, ...tags].map((c) => (
                <span key={c.key} className="shrink-0">
                  {chip(c)}
                </span>
              ))}
            </div>
            {filtered && (
              <button
                type="button"
                onClick={() => setFilter({})}
                className="hidden items-center gap-1 text-xs text-muted-foreground hover:text-foreground lg:flex"
              >
                Showing {filtered} <X className="h-3 w-3" aria-label="Clear the filter" />
              </button>
            )}
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto">
            {list.isPending ? (
              <p className="p-4 text-sm text-muted-foreground">Loading…</p>
            ) : list.isError ? (
              <div className="space-y-2 p-4 text-sm">
                <p role="alert" className="text-destructive">
                  {apiErrorMessage(list.error)}
                </p>
                <Button variant="outline" size="sm" onClick={() => void list.refetch()}>
                  Retry
                </Button>
              </div>
            ) : rows.length === 0 ? (
              <p className="p-4 text-sm text-muted-foreground">
                {q || filtered ? 'No note matches.' : 'No notes yet.'}
              </p>
            ) : (
              [...months].map(([month, notes]) => (
                <div key={month}>
                  <h2 className="sticky top-0 border-b bg-card px-4 py-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    {month}
                  </h2>
                  <ul>
                    {notes.map((n) => (
                      <li key={n.id} className="border-b">
                        <Link
                          to={`/notes/${n.id}`}
                          aria-current={n.id === id ? 'page' : undefined}
                          className={cn(
                            'block space-y-1 border-l-2 px-4 py-3 text-sm hover:bg-accent/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring',
                            n.id === id ? 'border-l-primary bg-accent' : 'border-l-transparent',
                          )}
                        >
                          <span className="line-clamp-2 break-words font-medium">{n.title}</span>
                          {n.body && (
                            <span className="line-clamp-2 break-words text-muted-foreground">
                              {excerpt(n.body)}
                            </span>
                          )}
                          <span className="flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
                            <span>{noteDay(n)}</span>
                            {n.topic && <span className="rounded border px-1.5">{n.topic}</span>}
                            {(n.tags ?? []).map((t) => (
                              <span key={t}>#{t}</span>
                            ))}
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              ))
            )}
            {(list.data?.total ?? 0) > rows.length && (
              <p className="p-4 text-xs text-muted-foreground">
                Showing {rows.length} of {list.data?.total}. Search to find older ones.
              </p>
            )}
          </div>
        </section>

        <div
          className={cn('min-w-0 flex-1 flex-col bg-background md:flex', id ? 'flex' : 'hidden')}
        >
          {id === 'new' ? (
            <NewNote topic={filter.topic ?? ''} />
          ) : id ? (
            <OpenNote key={id} id={id} />
          ) : (
            <div className="m-auto flex flex-col items-center gap-3 p-6 text-center text-sm text-muted-foreground">
              <FileText className="h-8 w-8" />
              Pick a note or start a new one.
              <Button asChild variant="outline" size="sm">
                <Link to="/notes/new">New note</Link>
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
