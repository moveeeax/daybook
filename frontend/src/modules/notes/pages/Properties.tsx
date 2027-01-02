import { useState, type KeyboardEvent } from 'react';
import { ChevronDown, ChevronUp, X } from 'lucide-react';

import { tagsFrom, type Draft, type NoteFacet } from '@/modules/notes/lib';
import { Input } from '@/platform/components/ui/input';
import { Label } from '@/platform/components/ui/label';

/** Tags as chips: Enter or a comma adds one, the cross takes it off. */
function Tags({
  value,
  known,
  onChange,
}: {
  value: string;
  known: string[];
  onChange: (value: string) => void;
}) {
  const [text, setText] = useState('');
  const tags = tagsFrom(value);
  const add = () => {
    if (text.trim()) onChange(tagsFrom(`${value},${text}`).join(', '));
    setText('');
  };
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      add();
    }
  };
  return (
    <div className="flex flex-wrap items-center gap-2">
      {tags.map((t) => (
        <button
          key={t}
          type="button"
          aria-label={`Remove tag ${t}`}
          onClick={() => onChange(tags.filter((x) => x !== t).join(', '))}
          className="inline-flex items-center gap-1 rounded-full border border-border px-3 py-1 text-xs hover:bg-accent"
        >
          #{t}
          <X className="h-3 w-3" />
        </button>
      ))}
      <Input
        id="note-tags"
        list="note-known-tags"
        className="h-8 w-36"
        placeholder="Add a tag"
        maxLength={40}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={onKeyDown}
        onBlur={add}
      />
      <datalist id="note-known-tags">
        {known.map((t) => (
          <option key={t} value={t} />
        ))}
      </datalist>
    </div>
  );
}

const ROW = 'grid gap-1 sm:grid-cols-[6rem_1fr] sm:items-center';

/** The fields of a note beside its text, folded into one line until asked for. */
export function Properties({
  draft,
  topics,
  tags,
  onChange,
}: {
  draft: Draft;
  topics: NoteFacet[];
  tags: NoteFacet[];
  onChange: (key: keyof Draft, value: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const summary = [
    draft.topic || 'No topic',
    ...tagsFrom(draft.tags).map((t) => `#${t}`),
    draft.date,
  ].filter(Boolean);
  const Chevron = open ? ChevronUp : ChevronDown;
  const field = (key: 'topic' | 'date' | 'summary' | 'slug', label: string, extra: object) => (
    <div className={ROW}>
      <Label htmlFor={`note-${key}`} className="text-muted-foreground">
        {label}
      </Label>
      <Input
        id={`note-${key}`}
        className="h-8 dark:[color-scheme:dark]"
        value={draft[key]}
        onChange={(e) => onChange(key, e.target.value)}
        {...extra}
      />
    </div>
  );
  return (
    <div className="space-y-2">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-2 rounded text-left text-sm text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <span className="flex flex-wrap gap-x-2">
          {summary.map((bit, i) => (
            <span key={bit} className="whitespace-nowrap">
              {i > 0 && '· '}
              {bit}
            </span>
          ))}
        </span>
        <Chevron className="h-4 w-4 shrink-0" aria-label="Properties" />
      </button>
      {open && (
        <div className="space-y-3 rounded-md border border-border bg-card p-3">
          {field('topic', 'Topic', { list: 'note-known-topics', maxLength: 60 })}
          <datalist id="note-known-topics">
            {topics.map((t) => (
              <option key={t.topic} value={t.topic} />
            ))}
          </datalist>
          <div className={ROW}>
            <Label htmlFor="note-tags" className="text-muted-foreground">
              Tags
            </Label>
            <Tags
              value={draft.tags}
              known={tags.map((t) => t.tag ?? '')}
              onChange={(v) => onChange('tags', v)}
            />
          </div>
          {field('date', 'Date', { type: 'date' })}
          {field('summary', 'Summary', { maxLength: 500, placeholder: 'One or two lines' })}
          {field('slug', 'Slug', { maxLength: 120 })}
        </div>
      )}
    </div>
  );
}
