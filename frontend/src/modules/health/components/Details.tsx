import type { ReactNode } from 'react';

import { Block } from '@/modules/health/components/Block';
import { TimeChart } from '@/modules/health/components/TimeChart';
import { clock, number, when } from '@/modules/health/components/format';
import { dataUrl, useRows } from '@/modules/health/hooks/useHealth';
import {
  alignToDays,
  dailyStats,
  dayOfInstant,
  daysInRange,
  formatMinutes,
  inRange,
  nights,
  shortDay,
  type DateRange,
} from '@/modules/health/lib/series';

/** A scrolling table with a sticky head. */
function Table({ head, rows, empty }: { head: string[]; rows: ReactNode[][]; empty: string }) {
  if (rows.length === 0) return <p className="text-sm text-muted-foreground">{empty}</p>;
  return (
    <div className="max-h-96 overflow-auto">
      <table className="w-full text-sm">
        <thead className="sticky top-0 bg-card">
          <tr className="border-b text-left text-xs uppercase tracking-wide text-muted-foreground">
            {head.map((h) => (
              <th key={h} scope="col" className="py-2 pr-4 font-medium">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((cells, i) => (
            <tr key={i} className="border-b last:border-0 hover:bg-muted/50">
              {cells.map((cell, n) => (
                <td key={n} className="py-2 pr-4 tabular-nums">
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function SleepTab({ range }: { range: DateRange }) {
  const sleep = useRows('sleep', range);
  const days = daysInRange(range);
  const night = nights(sleep.data ?? []).filter((n) => inRange(n.date, range));
  const sessions = (sleep.data ?? [])
    .filter((s) => inRange(dayOfInstant(s.end_at), range))
    .slice()
    .reverse();

  return (
    <div className="space-y-4">
      <Block
        title="Sleep stages"
        hint="The longest session of each night."
        query={sleep}
        csv={dataUrl('sleep', range, 'csv')}
      >
        <TimeChart
          title="Minutes per sleep stage"
          days={days}
          kind="bars"
          height={280}
          format={formatMinutes}
          series={(['deep', 'light', 'rem', 'awake'] as const).map((stage) => ({
            name: stage === 'rem' ? 'REM' : stage[0].toUpperCase() + stage.slice(1),
            data: alignToDays(
              days,
              night,
              (n) => n.date,
              (n) => n[stage],
            ),
          }))}
        />
      </Block>
      <div className="grid gap-4 lg:grid-cols-2">
        <Block title="Sleep score" query={sleep}>
          <TimeChart
            title="Sleep score per night"
            days={days}
            kind="lines"
            series={[
              {
                name: 'Score',
                data: alignToDays(
                  days,
                  night,
                  (n) => n.date,
                  (n) => n.score,
                ),
              },
            ]}
          />
        </Block>
        <Block title="Sessions" query={sleep}>
          <Table
            head={['Woke up', 'From', 'To', 'Duration', 'Score']}
            empty="No sleep recorded in this period."
            rows={sessions.map((s) => [
              `${shortDay(dayOfInstant(s.end_at))}${s.is_nap ? ' · nap' : ''}`,
              clock(s.start_at),
              clock(s.end_at),
              formatMinutes(s.duration_minutes),
              s.sleep_score ?? '–',
            ])}
          />
        </Block>
      </div>
    </div>
  );
}

export function ActivityTab({ range }: { range: DateRange }) {
  const activity = useRows('daily_activity', range);
  const workouts = useRows('workouts', range);
  const days = daysInRange(range);
  const of = (value: (r: NonNullable<typeof activity.data>[number]) => number | null) =>
    alignToDays(days, activity.data ?? [], (r) => r.date, value);
  const done = (workouts.data ?? [])
    .filter((r) => inRange(dayOfInstant(r.start_at), range))
    .reverse();

  return (
    <div className="space-y-4">
      <Block title="Steps" query={activity} csv={dataUrl('daily_activity', range, 'csv')}>
        <TimeChart
          title="Steps per day"
          days={days}
          kind="bars"
          height={280}
          series={[{ name: 'Steps', data: of((r) => r.steps) }]}
        />
      </Block>
      <div className="grid gap-4 lg:grid-cols-2">
        <Block title="Active calories" query={activity}>
          <TimeChart
            title="Active calories per day"
            days={days}
            kind="bars"
            series={[{ name: 'kcal', data: of((r) => r.active_kcal) }]}
          />
        </Block>
        <Block title="Workouts" query={workouts} csv={dataUrl('workouts', range, 'csv')}>
          <Table
            head={['When', 'Type', 'Time', 'Distance', 'kcal']}
            empty="No workouts in this period."
            rows={done.map((r) => [
              when(r.start_at),
              <span key="t" className="capitalize">
                {r.activity_type.replaceAll('_', ' ')}
              </span>,
              r.duration_minutes === null ? '–' : `${r.duration_minutes} min`,
              r.distance_m === null ? '–' : `${(r.distance_m / 1000).toFixed(2)} km`,
              number(r.calories_kcal),
            ])}
          />
        </Block>
      </div>
    </div>
  );
}

export function HeartTab({ range }: { range: DateRange }) {
  const heart = useRows('heart_rate', range);
  const stress = useRows('stress', range);
  const spo2 = useRows('spo2', range);
  const days = daysInRange(range);
  const samples = heart.data ?? [];
  const perDay = (rows: { timestamp: string; value: number }[]) =>
    dailyStats(rows).filter((s) => inRange(s.date, range));
  const line = (rows: ReturnType<typeof perDay>, pick: 'min' | 'avg' | 'max') =>
    alignToDays(
      days,
      rows,
      (r) => r.date,
      (r) => Math.round(r[pick]),
    );
  const hr = perDay(samples.map((s) => ({ timestamp: s.timestamp, value: s.bpm })));
  const resting = perDay(
    samples
      .filter((s) => s.sample_type === 'resting')
      .map((s) => ({ timestamp: s.timestamp, value: s.bpm })),
  );
  const st = perDay(
    (stress.data ?? []).map((s) => ({ timestamp: s.timestamp, value: s.stress_score })),
  );
  const oxygen = perDay(
    (spo2.data ?? []).map((s) => ({ timestamp: s.timestamp, value: s.spo2_pct })),
  );

  return (
    <div className="space-y-4">
      <Block
        title="Heart rate"
        hint="Beats per minute."
        query={heart}
        csv={dataUrl('heart_rate', range, 'csv')}
      >
        <TimeChart
          title="Heart rate per day"
          days={days}
          kind="lines"
          height={280}
          series={[
            { name: 'Max', data: line(hr, 'max') },
            { name: 'Mean', data: line(hr, 'avg') },
            { name: 'Min', data: line(hr, 'min') },
            { name: 'Resting', data: line(resting, 'avg') },
          ]}
        />
      </Block>
      <div className="grid gap-4 lg:grid-cols-2">
        <Block title="Stress" query={stress} csv={dataUrl('stress', range, 'csv')}>
          <TimeChart
            title="Stress score per day"
            days={days}
            kind="lines"
            series={[
              { name: 'Mean', data: line(st, 'avg') },
              { name: 'Max', data: line(st, 'max') },
            ]}
          />
        </Block>
        <Block title="SpO2, %" query={spo2} csv={dataUrl('spo2', range, 'csv')}>
          <TimeChart
            title="Blood oxygen per day"
            days={days}
            kind="lines"
            connect
            series={[
              { name: 'Mean', data: line(oxygen, 'avg') },
              { name: 'Min', data: line(oxygen, 'min') },
            ]}
          />
        </Block>
      </div>
    </div>
  );
}

export function BodyCharts({ range }: { range: DateRange }) {
  const body = useRows('body_measurements', range);
  const days = daysInRange(range);
  const weighIns = (body.data ?? []).filter((r) => inRange(dayOfInstant(r.timestamp), range));
  const of = (value: (r: (typeof weighIns)[number]) => number | null) =>
    alignToDays(days, weighIns, (r) => dayOfInstant(r.timestamp), value);

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <Block title="Weight, kg" query={body} csv={dataUrl('body_measurements', range, 'csv')}>
        <TimeChart
          title="Weight, kg"
          days={days}
          kind="lines"
          connect
          series={[{ name: 'kg', data: of((r) => r.weight_kg) }]}
        />
      </Block>
      <Block title="Muscle mass, kg" query={body}>
        <TimeChart
          title="Muscle mass, kg"
          days={days}
          kind="lines"
          connect
          series={[{ name: 'kg', data: of((r) => r.muscle_mass_kg) }]}
        />
      </Block>
      <Block title="Body fat, %" query={body}>
        <TimeChart
          title="Body fat, %"
          days={days}
          kind="lines"
          connect
          series={[{ name: '%', data: of((r) => r.body_fat_pct) }]}
        />
      </Block>
    </div>
  );
}
