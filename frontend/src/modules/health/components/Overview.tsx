import { Block } from '@/modules/health/components/Block';
import { TimeChart } from '@/modules/health/components/TimeChart';
import { number } from '@/modules/health/components/format';
import { useRows } from '@/modules/health/hooks/useHealth';
import {
  alignToDays,
  dailyStats,
  dayOfInstant,
  daysInRange,
  formatMinutes,
  inRange,
  mean,
  nights,
  previousRange,
  type DateRange,
} from '@/modules/health/lib/series';
import { Card } from '@/platform/components/ui/card';

export type Tab = 'overview' | 'sleep' | 'activity' | 'heart' | 'body' | 'data';

/** The means of one period. */
function useMeans(range: DateRange) {
  const activity = useRows('daily_activity', range);
  const sleep = useRows('sleep', range);
  const heart = useRows('heart_rate', range);
  const body = useRows('body_measurements', range);
  const night = nights(sleep.data ?? []).filter((n) => inRange(n.date, range));
  const resting = dailyStats(
    (heart.data ?? [])
      .filter((s) => s.sample_type === 'resting')
      .map((s) => ({ timestamp: s.timestamp, value: s.bpm })),
  ).filter((s) => inRange(s.date, range));
  const weighIns = (body.data ?? []).filter((r) => inRange(dayOfInstant(r.timestamp), range));
  return {
    queries: { activity, sleep, heart, body },
    night,
    resting,
    weighIns,
    steps: mean((activity.data ?? []).map((r) => r.steps)).value,
    asleep: mean(night.map((n) => n.durationMinutes)).value,
    pulse: mean(resting.map((r) => r.avg)).value,
    weight: weighIns.length ? weighIns[weighIns.length - 1].weight_kg : null,
  };
}

interface TileProps {
  label: string;
  value: string;
  change: number | null;
  /** How a change reads, without its sign. */
  format: (v: number) => string;
  onClick: () => void;
}

/** A mean of the period and how it moved; opens its tab. */
function Tile({ label, value, change, format, onClick }: TileProps) {
  const shown = change === null ? null : format(Math.abs(change));
  return (
    <Card className="transition-colors hover:border-primary">
      <button
        type="button"
        onClick={onClick}
        className="h-full w-full rounded-md p-4 text-left sm:p-5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <div className="text-sm text-muted-foreground">{label}</div>
        <div className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">{value}</div>
        <div className="mt-1 min-h-5 text-xs text-muted-foreground">
          {shown !== null &&
            (shown === format(0)
              ? 'Same as the previous period'
              : `${change! > 0 ? '↑' : '↓'} ${shown} vs previous period`)}
        </div>
      </button>
    </Card>
  );
}

const minus = (a: number | null, b: number | null) => (a === null || b === null ? null : a - b);

export function Overview({ range, open }: { range: DateRange; open: (tab: Tab) => void }) {
  const now = useMeans(range);
  const before = useMeans(previousRange(range));
  const days = daysInRange(range);
  const { queries } = now;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        <Tile
          label="Steps a day"
          value={number(now.steps)}
          change={minus(now.steps, before.steps)}
          format={number}
          onClick={() => open('activity')}
        />
        <Tile
          label="Sleep a night"
          value={now.asleep === null ? '–' : formatMinutes(now.asleep)}
          change={minus(now.asleep, before.asleep)}
          format={formatMinutes}
          onClick={() => open('sleep')}
        />
        <Tile
          label="Resting pulse"
          value={now.pulse === null ? '–' : `${Math.round(now.pulse)} bpm`}
          change={minus(now.pulse, before.pulse)}
          format={(v) => `${v.toFixed(1)} bpm`}
          onClick={() => open('heart')}
        />
        <Tile
          label="Weight"
          value={now.weight === null ? '–' : `${now.weight.toFixed(1)} kg`}
          change={minus(now.weight, before.weight)}
          format={(v) => `${v.toFixed(1)} kg`}
          onClick={() => open('body')}
        />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Block title="Steps" query={queries.activity}>
          <TimeChart
            title="Steps per day"
            days={days}
            kind="bars"
            series={[
              {
                name: 'Steps',
                data: alignToDays(
                  days,
                  queries.activity.data ?? [],
                  (r) => r.date,
                  (r) => r.steps,
                ),
              },
            ]}
          />
        </Block>
        <Block title="Sleep" query={queries.sleep}>
          <TimeChart
            title="Sleep per night"
            days={days}
            kind="bars"
            format={formatMinutes}
            series={[
              {
                name: 'Asleep',
                data: alignToDays(
                  days,
                  now.night,
                  (n) => n.date,
                  (n) => n.durationMinutes,
                ),
              },
            ]}
          />
        </Block>
        <Block title="Resting pulse" query={queries.heart}>
          <TimeChart
            title="Resting pulse per day"
            days={days}
            kind="lines"
            series={[
              {
                name: 'bpm',
                data: alignToDays(
                  days,
                  now.resting,
                  (r) => r.date,
                  (r) => Math.round(r.avg),
                ),
              },
            ]}
          />
        </Block>
        <Block title="Weight" query={queries.body}>
          <TimeChart
            title="Weight, kg"
            days={days}
            kind="lines"
            connect
            series={[
              {
                name: 'kg',
                data: alignToDays(
                  days,
                  now.weighIns,
                  (r) => dayOfInstant(r.timestamp),
                  (r) => r.weight_kg,
                ),
              },
            ]}
          />
        </Block>
      </div>
    </div>
  );
}
