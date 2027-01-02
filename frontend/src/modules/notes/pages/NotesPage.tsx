import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { Plus } from 'lucide-react';

import { useNote, useNoteList } from '@/modules/notes/hooks/useNotes';
import { noteDay, noteMonth, type Note } from '@/modules/notes/lib';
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
 * Notes as one screen: filters, the list by month and the open note. On a
 * narrow screen the list and the note are two screens.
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
        'flex w-full justify-between gap-2 px-3 py-2 text-left',
        same(c.filter, filter) && 'bg-accent font-medium',
      )}
    >
      <span className="truncate">{c.label}</span>
      <span className="text-muted-foreground">{c.count}</span>
    </button>
  );

  const rows = list.data?.data ?? [];
  const months = new Map<string, Note[]>();
  for (const n of rows) months.set(noteMonth(n), [...(months.get(noteMonth(n)) ?? []), n]);

  const newButton = (
    <Button asChild>
      <Link to="/notes/new" aria-label="New note">
        <Plus className="h-4 w-4 lg:mr-1" />
        <span className="hidden lg:inline">New note</span>
      </Link>
    </Button>
  );

  return (
    <div className="flex h-[calc(100dvh-3.5rem-1px)] min-h-0">
      <aside className="hidden w-56 shrink-0 flex-col gap-1 overflow-y-auto border-r border-border p-3 lg:flex">
        {newButton}
        <div className="mt-2">{row(everything)}</div>
        {topics.length > 0 && (
          <>
            <h2 className="px-3 pt-4 text-xs text-muted-foreground">Topics</h2>
            {topics.map(row)}
          </>
        )}
        {tags.length > 0 && (
          <>
            <h2 className="px-3 pt-4 text-xs text-muted-foreground">Tags</h2>
            {tags.map(row)}
          </>
        )}
      </aside>

      <section
        aria-label="Notes"
        className={cn(
          'min-w-0 flex-col border-border md:flex md:w-80 md:shrink-0 md:border-r',
          id ? 'hidden' : 'flex w-full',
        )}
      >
        <div className="flex gap-2 p-3">
          <Input
            ref={search}
            type="search"
            aria-label="Search notes"
            placeholder="Search notes"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
          <div className="lg:hidden">{newButton}</div>
        </div>
        <div className="flex shrink-0 gap-2 overflow-x-auto px-3 pb-2 lg:hidden">
          {[{ ...everything, label: 'All' }, ...topics, ...tags].map((c) => (
            <Button
              key={c.key}
              type="button"
              size="sm"
              variant={same(c.filter, filter) ? 'default' : 'outline'}
              aria-pressed={same(c.filter, filter)}
              onClick={() => pick(c.filter)}
              className="shrink-0"
            >
              {c.label}
            </Button>
          ))}
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-3">
          {list.isPending ? (
            <p className="p-3 text-sm text-muted-foreground">Loading…</p>
          ) : list.isError ? (
            <div className="space-y-2 p-3 text-sm">
              <p role="alert" className="text-destructive">
                {apiErrorMessage(list.error)}
              </p>
              <Button variant="outline" size="sm" onClick={() => void list.refetch()}>
                Retry
              </Button>
            </div>
          ) : rows.length === 0 ? (
            <p className="p-3 text-sm text-muted-foreground">
              {q || filter.topic || filter.tag ? 'No note matches.' : 'No notes yet.'}
            </p>
          ) : (
            [...months].map(([month, notes]) => (
              <div key={month}>
                <h2 className="px-3 pb-1 pt-3 text-xs text-muted-foreground">{month}</h2>
                <ul>
                  {notes.map((n) => (
                    <li key={n.id}>
                      <Link
                        to={`/notes/${n.id}`}
                        aria-current={n.id === id ? 'page' : undefined}
                        className={cn(ITEM, 'block px-3 py-2', n.id === id && 'bg-accent')}
                      >
                        <span className="block break-words font-medium">{n.title}</span>
                        <span className="text-xs text-muted-foreground">{noteDay(n)}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))
          )}
          {(list.data?.total ?? 0) > rows.length && (
            <p className="p-3 text-xs text-muted-foreground">
              Showing {rows.length} of {list.data?.total}. Search to find older ones.
            </p>
          )}
        </div>
      </section>

      <div className={cn('min-w-0 flex-1 flex-col md:flex', id ? 'flex' : 'hidden')}>
        {id === 'new' ? (
          <NewNote topic={filter.topic ?? ''} />
        ) : id ? (
          <OpenNote key={id} id={id} />
        ) : (
          <p className="m-auto p-6 text-sm text-muted-foreground">
            Pick a note or start a new one.
          </p>
        )}
      </div>
    </div>
  );
}
