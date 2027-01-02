import { useState, type FormEvent } from 'react';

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
    <form onSubmit={submit} className="space-y-3 rounded-md border p-4">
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
  const [all, setAll] = useState(false);
  const rows = query.data ?? [];

  return (
    <Block title="Measurements" hint="Girths by tape, in cm." query={query}>
      {editing !== undefined ? (
        <Form
          key={editing?.id ?? 'new'}
          m={editing ?? undefined}
          onClose={() => setEditing(undefined)}
        />
      ) : (
        <Button variant="outline" onClick={() => setEditing(null)}>
          Add measurement
        </Button>
      )}
      <ul className="divide-y text-sm">
        {(all ? rows : rows.slice(0, SHOWN)).map((m, i) => {
          const change = changeFrom(m, rows[i + 1]);
          return (
            <li key={m.id} className="space-y-1 py-2">
              <div className="font-medium">{m.date}</div>
              <div className="flex flex-wrap gap-x-4">
                {GIRTHS.map(({ key, label }) => {
                  const v = m[key];
                  const d = change[key];
                  return v == null ? null : (
                    <span key={key}>
                      <span className="text-muted-foreground">{label}: </span>
                      {formatCm(v)}
                      {d ? ` (${d > 0 ? '+' : ''}${d})` : ''}
                    </span>
                  );
                })}
              </div>
              {m.note && <div className="text-muted-foreground">{m.note}</div>}
              <div className="flex gap-2">
                <Button variant="link" className="h-auto p-0" onClick={() => setEditing(m)}>
                  Edit
                </Button>
                <Button
                  variant="link"
                  className="h-auto p-0 text-destructive"
                  disabled={remove.isPending}
                  onClick={() => {
                    if (window.confirm(`Delete the measurement of ${m.date}?`)) remove.mutate(m.id);
                  }}
                >
                  Delete
                </Button>
              </div>
            </li>
          );
        })}
      </ul>
      {rows.length > SHOWN && (
        <Button variant="link" className="h-auto p-0" onClick={() => setAll((v) => !v)}>
          {all ? 'Show fewer' : 'Show all'}
        </Button>
      )}
      {remove.error && (
        <p role="alert" className="text-sm text-destructive">
          {remove.error}
        </p>
      )}
    </Block>
  );
}
