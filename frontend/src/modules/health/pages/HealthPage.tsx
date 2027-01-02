import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';

import { Alert, AlertDescription } from '@/platform/components/ui/alert';
import { Input } from '@/platform/components/ui/input';
import { cn } from '@/platform/lib/utils';
import { ActivityTab, BodyCharts, HeartTab, SleepTab } from '@/modules/health/components/Details';
import { Measurements } from '@/modules/health/components/Measurements';
import { Overview, type Tab } from '@/modules/health/components/Overview';
import { SyncPanel } from '@/modules/health/components/SyncPanel';
import { SyncStatus } from '@/modules/health/components/SyncStatus';
import { useMiAccount } from '@/modules/health/hooks/useMiAccount';
import { PRESETS, rangeForDays, todayLocal, type DateRange } from '@/modules/health/lib/series';

const TABS: { key: Tab; label: string }[] = [
  { key: 'overview', label: 'Overview' },
  { key: 'sleep', label: 'Sleep' },
  { key: 'activity', label: 'Activity' },
  { key: 'heart', label: 'Heart' },
  { key: 'body', label: 'Body' },
  { key: 'data', label: 'Data' },
];

const PRESET_LABELS: Record<number, string> = {
  7: '7 days',
  30: '30 days',
  90: '90 days',
  365: '1 year',
};

/** Whether the typed ends make a period the API takes. */
const usable = ({ from, to }: DateRange): boolean =>
  from >= '2000-01-01' && from <= to && Date.parse(to) - Date.parse(from) <= 365 * 86_400_000;

const SEGMENT =
  'rounded px-3 py-1.5 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

/** The period of the address (?days= or ?from=&to=), 30 days without one. */
function useRange() {
  const [params, setParams] = useSearchParams();
  const today = todayLocal();
  const typed = { from: params.get('from') ?? '', to: params.get('to') ?? '' };
  const custom = usable(typed);
  const days = (PRESETS as readonly number[]).includes(Number(params.get('days')))
    ? Number(params.get('days'))
    : 30;
  const set = (values: Record<string, string>) =>
    setParams(
      (old) => {
        const next = new URLSearchParams(old);
        for (const key of ['days', 'from', 'to']) if (!(key in values)) next.delete(key);
        for (const [k, v] of Object.entries(values)) next.set(k, v);
        return next;
      },
      { replace: true },
    );
  return {
    range: custom ? typed : rangeForDays(days, today),
    preset: custom ? null : days,
    setDays: (n: number) => set({ days: String(n) }),
    setCustom: (r: DateRange) => usable(r) && set({ from: r.from, to: r.to }),
  };
}

export function HealthPage() {
  const account = useMiAccount(true);
  const [params, setParams] = useSearchParams();
  const tab = TABS.find((t) => t.key === params.get('tab'))?.key ?? 'overview';
  const { range, preset, setDays, setCustom } = useRange();
  // A date input reports every keystroke: the draft holds a half-typed one.
  const [draft, setDraft] = useState<DateRange | null>(null);
  const shown = draft ?? range;
  const status = account.data;

  const open = (next: Tab) =>
    setParams((old) => {
      const values = new URLSearchParams(old);
      values.set('tab', next);
      return values;
    });

  return (
    <div className="container mx-auto space-y-6 py-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-bold">Health</h1>
        {status && status.status === 'ok' && <SyncStatus status={status} />}
      </div>

      {(status?.status === 'none' || status?.status === 'reauth_required') && (
        <Alert>
          <AlertDescription>
            {status.status === 'none'
              ? 'No Mi account is linked.'
              : 'Xiaomi asks you to sign in again; syncing is paused.'}{' '}
            <Link to="/account" className="text-primary underline">
              Open account settings
            </Link>
          </AlertDescription>
        </Alert>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-3">
        <div role="tablist" aria-label="Sections" className="flex max-w-full gap-1 overflow-x-auto">
          {TABS.map((t) => (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={tab === t.key}
              onClick={() => open(t.key)}
              className={cn(
                SEGMENT,
                tab === t.key
                  ? 'bg-primary font-medium text-primary-foreground'
                  : 'text-muted-foreground hover:bg-accent hover:text-foreground',
              )}
            >
              {t.label}
            </button>
          ))}
        </div>
        {tab !== 'data' && (
          <div className="flex flex-wrap items-center gap-2">
            <div role="group" aria-label="Period" className="flex gap-1 rounded-md border p-1">
              {PRESETS.map((days) => (
                <button
                  key={days}
                  type="button"
                  aria-pressed={preset === days}
                  onClick={() => {
                    setDraft(null);
                    setDays(days);
                  }}
                  className={cn(
                    SEGMENT,
                    'py-1',
                    preset === days
                      ? 'bg-accent font-medium'
                      : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  {PRESET_LABELS[days]}
                </button>
              ))}
            </div>
            {(['from', 'to'] as const).map((end) => (
              <Input
                key={end}
                type="date"
                aria-label={end === 'from' ? 'From' : 'To'}
                className="h-9 w-36 px-2 dark:[color-scheme:dark] sm:w-40 sm:px-3"
                max={todayLocal()}
                value={shown[end]}
                onChange={(e) => {
                  const next = { ...shown, [end]: e.target.value };
                  setDraft(next);
                  setCustom(next);
                }}
                onBlur={() => setDraft(null)}
              />
            ))}
          </div>
        )}
      </div>

      {tab === 'overview' && <Overview range={range} open={open} />}
      {tab === 'sleep' && <SleepTab range={range} />}
      {tab === 'activity' && <ActivityTab range={range} />}
      {tab === 'heart' && <HeartTab range={range} />}
      {tab === 'body' && (
        <div className="space-y-4">
          <BodyCharts range={range} />
          <Measurements />
        </div>
      )}
      {tab === 'data' &&
        (status && status.status !== 'none' ? (
          <SyncPanel />
        ) : (
          <p className="text-sm text-muted-foreground">Link a Mi account to sync data.</p>
        ))}
    </div>
  );
}
