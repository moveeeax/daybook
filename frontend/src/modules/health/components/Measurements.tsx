import { useState, type FormEvent } from 'react';

import { ConfirmDialog } from '@/platform/components/ConfirmDialog';
import { Modal } from '@/platform/components/Modal';
import { Button } from '@/platform/components/ui/button';
import { Input } from '@/platform/components/ui/input';
import { Label } from '@/platform/components/ui/label';
import { Block } from '@/modules/health/components/Block';
import {
  useDeleteMeasurement,
  useMeasurements,
  useSaveMeasurement,
} from '@/modules/health/hooks/useHealth';
import {
  GIRTHS,
  changeFrom,
  formatCm,
  measurementBody,
  measurementForm,
  measurementProblem,
  type TapeMeasurement,
} from '@/modules/health/lib/measurements';
import { todayLocal } from '@/modules/health/lib/series';

const SHOWN = 5;

function Form({ m, onClose }: { m?: TapeMeasurement; onClose: () => void }) {
  const [f, setF] = useState(() => measurementForm(todayLocal(), m));
  const [problem, setProblem] = useState<string | null>(null);
  const save = useSaveMeasurement(m?.id ?? null, onClose);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const wrong = measurementProblem(f);
    setProblem(wrong);
    if (!wrong) save.mutate(measurementBody(f));
  };
  const field = (key: keyof typeof f, label: string, props: Record<string, unknown>) => (
    <div className="space-y-1">
      <Label htmlFor={`tape-${key}`}>{label}</Label>
      <Input
        id={`tape-${key}`}
        value={f[key]}
        onChange={(e) => setF({ ...f, [key]: e.target.value })}
        {...props}
      />
    </div>
  );

  return (
    <form onSubmit={submit} className="space-y-3 rounded-md border bg-card p-5">
      <h2 className="text-lg font-semibold">{m ? 'Edit the measurement' : 'New measurement'}</h2>
      {field('date', 'Day', { type: 'date', max: todayLocal(), required: true })}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {GIRTHS.map(({ key, label }) => (
          <div key={key}>{field(key, `${label}, cm`, { inputMode: 'decimal' })}</div>
        ))}
      </div>
      {field('note', 'Note', { maxLength: 500 })}
      {(problem || save.error) && (
        <p role="alert" className="text-sm text-destructive">
          {problem ?? save.error}
        </p>
      )}
      <div className="flex gap-2">
        <Button type="submit" disabled={save.isPending}>
          {m ? 'Save' : 'Add'}
        </Button>
        <Button type="button" variant="outline" onClick={onClose}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

/** The girths measured by hand, newest first; they need no Mi account. */
export function Measurements() {
  const query = useMeasurements();
  const remove = useDeleteMeasurement();
  // undefined: no form; null: a new measurement.
  const [editing, setEditing] = useState<TapeMeasurement | null | undefined>(undefined);
  const [deleting, setDeleting] = useState<TapeMeasurement | null>(null);
  const [all, setAll] = useState(false);
  const rows = query.data ?? [];

  return (
    <Block
      title="Tape measurements"
      hint="Girths in cm, with the change since the measurement before."
      query={query}
      action={
        <Button size="sm" onClick={() => setEditing(null)}>
          Add measurement
        </Button>
      }
    >
      {rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">No measurements yet.</p>
      ) : (
        <div className="relative overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b text-left text-xs uppercase tracking-wide text-muted-foreground">
                <th scope="col" className="py-2 pr-4 font-medium">
                  Day
                </th>
                {GIRTHS.map((g) => (
                  <th key={g.key} scope="col" className="py-2 pr-4 font-medium">
                    {g.label}
                  </th>
                ))}
                <th scope="col" className="py-2 pr-4 font-medium">
                  Note
                </th>
                <th scope="col">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {(all ? rows : rows.slice(0, SHOWN)).map((m, i) => {
                const change = changeFrom(m, rows[i + 1]);
                return (
                  <tr key={m.id} className="border-b last:border-0 hover:bg-muted/50">
                    <td className="whitespace-nowrap py-2 pr-4 font-medium">{m.date}</td>
                    {GIRTHS.map(({ key }) => {
                      const v = m[key];
                      const d = change[key];
                      return (
                        <td key={key} className="whitespace-nowrap py-2 pr-4 tabular-nums">
                          {v == null ? '–' : formatCm(v)}
                          {d ? (
                            <span className="ml-1 text-xs text-muted-foreground">
                              {d > 0 ? `+${d}` : d}
                            </span>
                          ) : null}
                        </td>
                      );
                    })}
                    <td className="py-2 pr-4 text-muted-foreground">{m.note}</td>
                    <td className="whitespace-nowrap py-2 text-right">
                      <Button variant="ghost" size="sm" onClick={() => setEditing(m)}>
                        Edit
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-destructive"
                        onClick={() => setDeleting(m)}
                      >
                        Delete
                      </Button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {rows.length > SHOWN && (
        <Button variant="link" className="h-auto p-0" onClick={() => setAll((v) => !v)}>
          {all ? 'Show fewer' : `Show all ${rows.length}`}
        </Button>
      )}
      {remove.error && (
        <p role="alert" className="text-sm text-destructive">
          {remove.error}
        </p>
      )}
      {editing !== undefined && (
        <Modal onClose={() => setEditing(undefined)}>
          <Form
            key={editing?.id ?? 'new'}
            m={editing ?? undefined}
            onClose={() => setEditing(undefined)}
          />
        </Modal>
      )}
      {deleting && (
        <ConfirmDialog
          title={`Delete the measurement of ${deleting.date}?`}
          description="This cannot be undone."
          confirmLabel="Delete"
          destructive
          busy={remove.isPending}
          onConfirm={() => remove.mutate(deleting.id, { onSettled: () => setDeleting(null) })}
          onClose={() => setDeleting(null)}
        />
      )}
    </Block>
  );
}
