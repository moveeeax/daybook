import { useState, type FormEvent } from 'react';

import { Button } from '@/platform/components/ui/button';
import { Input } from '@/platform/components/ui/input';
import { Label } from '@/platform/components/ui/label';
import { Block } from '@/modules/health/components/Block';
import { useCoverage } from '@/modules/health/hooks/useHealth';
import { useMiSync, useProbe } from '@/modules/health/hooks/useMiAccount';
import { runLines } from '@/modules/health/lib/mi';
import { rangeForDays, todayLocal } from '@/modules/health/lib/series';
import { SYNC_DATA_TYPES } from '@/modules/health/lib/types';

const label = (type: string) => type.replaceAll('_', ' ').replace('spo2', 'SpO2');

/** What is stored per type, and a manual sync from the Xiaomi cloud. */
export function SyncPanel() {
  const coverage = useCoverage();
  const sync = useMiSync();
  const probe = useProbe();
  const [range, setRange] = useState(() => rangeForDays(2, todayLocal()));
  const [types, setTypes] = useState<string[]>([...SYNC_DATA_TYPES]);
  const valid = range.from !== '' && range.to !== '' && range.from <= range.to;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (valid && types.length > 0) sync.start.mutate({ ...range, data_types: types });
  };
  const toggle = (type: string) =>
    setTypes((all) => (all.includes(type) ? all.filter((t) => t !== type) : [...all, type]));

  return (
    <div className="grid items-start gap-4 lg:grid-cols-2">
      <Block title="Stored data" query={coverage}>
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b text-left text-xs uppercase tracking-wide text-muted-foreground">
              <th scope="col" className="py-2 pr-4 font-medium">
                Type
              </th>
              <th scope="col" className="py-2 pr-4 font-medium">
                Days
              </th>
              <th scope="col" className="py-2 text-right font-medium">
                Records
              </th>
            </tr>
          </thead>
          <tbody>
            {Object.entries(coverage.data ?? {}).map(([type, c]) => (
              <tr key={type} className="border-b last:border-0">
                <td className="py-2 pr-4 capitalize">{label(type)}</td>
                <td className="py-2 pr-4 tabular-nums text-muted-foreground">
                  {c.first_date ? `${c.first_date} – ${c.last_date}` : '–'}
                </td>
                <td className="py-2 text-right tabular-nums">
                  {c.records.toLocaleString('en-US')}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Block>
      <Block
        title="Sync a period"
        hint="Fetch any days again from Xiaomi, up to a year at once."
        query={{ isPending: false, error: null, refetch: () => null }}
      >
        <form onSubmit={submit} className="space-y-3 pt-2">
          <div className="flex flex-wrap gap-3">
            {(['from', 'to'] as const).map((end) => (
              <div key={end} className="space-y-1">
                <Label htmlFor={`sync-${end}`}>{end === 'from' ? 'From' : 'To'}</Label>
                <Input
                  id={`sync-${end}`}
                  type="date"
                  max={todayLocal()}
                  value={range[end]}
                  onChange={(e) => setRange({ ...range, [end]: e.target.value })}
                />
              </div>
            ))}
          </div>
          <fieldset className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
            <legend className="sr-only">Data types</legend>
            {SYNC_DATA_TYPES.map((type) => (
              <label key={type} className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={types.includes(type)}
                  onChange={() => toggle(type)}
                />
                {label(type)}
              </label>
            ))}
          </fieldset>
          <div className="flex flex-wrap gap-2">
            <Button type="submit" disabled={!valid || types.length === 0 || sync.busy}>
              {sync.busy ? 'Syncing…' : 'Start sync'}
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={!valid || probe.isPending || sync.busy}
              onClick={() => probe.mutate(range)}
            >
              Check cloud connection
            </Button>
          </div>
        </form>
        <div role="status" className="text-sm">
          {sync.run && <p>This sync: {sync.run.status}</p>}
          <ul className="text-muted-foreground">
            {runLines(sync.run?.result ?? {}).map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
          {probe.data && <p>Xiaomi answered: {probe.data.records} step records in these days.</p>}
        </div>
        {(sync.start.error || sync.error || probe.error) && (
          <p role="alert" className="text-sm text-destructive">
            {sync.start.error ?? sync.error ?? probe.error}
          </p>
        )}
      </Block>
    </div>
  );
}
