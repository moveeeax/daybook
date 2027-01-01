import type { FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';

import { useSaveNote } from '@/modules/notes/hooks/useNotes';
import { tagsFrom } from '@/modules/notes/lib';
import { Sheet, useFormFields } from '@/platform/kit';

/** A new note: title, topic, tags and the day it is about; it opens in the editor. */
export function NoteSheet({ onClose }: { onClose: () => void }) {
  const navigate = useNavigate();
  const [f, set] = useFormFields({ title: '', topic: '', tags: '', date: '' });
  const save = useSaveNote(null, (n) => {
    onClose();
    navigate(`/notes/${n.id}`);
  });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    save.mutate({
      title: f.title.trim(),
      topic: f.topic.trim(),
      tags: tagsFrom(f.tags),
      ...(f.date ? { date: f.date } : {}),
    });
  };
  return (
    <Sheet title="New note" onClose={onClose} width={460}>
      <form className="k-form" onSubmit={submit}>
        <label className="k-field">
          <span>Title</span>
          <input
            required
            maxLength={200}
            value={f.title}
            onChange={set('title')}
            placeholder="What it is about"
          />
        </label>
        <div className="k-fields">
          <label className="k-field">
            <span>Topic</span>
            <input
              maxLength={60}
              value={f.topic}
              onChange={set('topic')}
              placeholder="Kubernetes"
            />
          </label>
          <label className="k-field">
            <span>Tags, comma between</span>
            <input value={f.tags} onChange={set('tags')} placeholder="otel, tracing" />
          </label>
        </div>
        <label className="k-field">
          <span>Day it is about (optional)</span>
          <input type="date" value={f.date} onChange={set('date')} />
        </label>
        {save.error && (
          <p role="alert" className="k-error">
            {save.error}
          </p>
        )}
        <div className="k-dlg-actions">
          <button type="button" className="k-btn" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="k-btn k-solid" disabled={save.isPending}>
            {save.isPending ? 'Creating…' : 'Create and write'}
          </button>
        </div>
      </form>
    </Sheet>
  );
}
