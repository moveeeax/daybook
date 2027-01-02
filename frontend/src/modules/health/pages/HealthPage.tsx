import { useState } from 'react';
import { Link } from 'react-router-dom';

import { Alert, AlertDescription } from '@/platform/components/ui/alert';
import { Button } from '@/platform/components/ui/button';
import { Input } from '@/platform/components/ui/input';
import { Charts } from '@/modules/health/components/Charts';
import { Measurements } from '@/modules/health/components/Measurements';
import { SyncPanel } from '@/modules/health/components/SyncPanel';
import { useMiAccount } from '@/modules/health/hooks/useMiAccount';
import { PRESETS, rangeForDays, todayLocal, type DateRange } from '@/modules/health/lib/series';

/** Whether the typed ends make a period the API takes. */
const usable = ({ from, to }: DateRange): boolean =>
  from >= '2000-01-01' && from <= to && Date.parse(to) - Date.parse(from) <= 365 * 86_400_000;

export function HealthPage() {
  const account = useMiAccount(true);
  const [range, setRange] = useState(() => rangeForDays(30, todayLocal()));
  // A date input reports every keystroke: only a usable period is applied.
  const [draft, setDraft] = useState(range);
  const apply = (next: DateRange) => {
    setDraft(next);
    if (usable(next)) setRange(next);
  };
  const status = account.data?.status;

  return (
    <div className="container mx-auto max-w-3xl space-y-4 py-8">
      <h1 className="text-2xl font-semibold">Health</h1>
      {(status === 'none' || status === 'reauth_required') && (
        <Alert>
          <AlertDescription>
            {status === 'none'
              ? 'No Mi account is linked.'
              : 'Xiaomi asks you to sign in again; syncing is paused.'}{' '}
            <Link to="/account" className="text-primary underline">
              Open account settings
            </Link>
          </AlertDescription>
        </Alert>
      )}
      <div className="flex flex-wrap items-center gap-2">
        {PRESETS.map((days) => (
          <Button
            key={days}
            variant="outline"
            onClick={() => apply(rangeForDays(days, todayLocal()))}
          >
            {days} days
          </Button>
        ))}
        {(['from', 'to'] as const).map((end) => (
          <Input
            key={end}
            type="date"
            aria-label={end === 'from' ? 'From' : 'To'}
            className="w-40"
            max={todayLocal()}
            value={draft[end]}
            onChange={(e) => apply({ ...draft, [end]: e.target.value })}
          />
        ))}
      </div>
      <Charts range={range} />
      <Measurements />
      {status !== undefined && status !== 'none' && <SyncPanel />}
    </div>
  );
}
