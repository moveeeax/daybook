import { Block } from '@/modules/health/components/Block';
import { TimeChart } from '@/modules/health/components/TimeChart';
import { dataUrl, useRows } from '@/modules/health/hooks/useHealth';
import {
  alignToDays,
  dailyStats,
  dayOfInstant,
  daysInRange,
  formatDelta,
  formatMinutes,
  inRange,
  mean,
  nights,
  weightChange,
  type DateRange,
} from '@/modules/health/lib/series';

const number = (v: number | null): string =>
  v === null ? '–' : Math.round(v).toLocaleString('en-US');

const when = (iso: string): string =>
  new Date(iso).toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

function Tile({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border bg-card p-4">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="text-xl font-semibold">{value}</div>
    </div>
  );
}

/** The tiles, charts and tables of one period. */
export function Charts({ range }: { range: DateRange }) {
  const activity = useRows('daily_activity', range);
  const sleep = useRows('sleep', range);
  const heart = useRows('heart_rate', range);
  const stress = useRows('stress', range);
  const body = useRows('body_measurements', range);
  const spo2 = useRows('spo2', range);
  const workouts = useRows('workouts', range);

  const days = daysInRange(range);
  const local = (iso: string) => inRange(dayOfInstant(iso), range);
  const act = activity.data ?? [];
  const night = nights(sleep.data ?? []).filter((n) => inRange(n.date, range));
  const samples = heart.data ?? [];
  const hr = dailyStats(samples.map((s) => ({ timestamp: s.timestamp, value: s.bpm }))).filter(
    (s) => inRange(s.date, range),
  );
  const resting = dailyStats(
    samples
      .filter((s) => s.sample_type === 'resting')
      .map((s) => ({ timestamp: s.timestamp, value: s.bpm })),
  ).filter((s) => inRange(s.date, range));
  const st = dailyStats(
    (stress.data ?? []).map((s) => ({ timestamp: s.timestamp, value: s.stress_score })),
  ).filter((s) => inRange(s.date, range));
  // Several weigh-ins on one day: the last one of the day stands for it.
  const weighIns = (body.data ?? []).filter((r) => local(r.timestamp));
  const weight = weightChange(weighIns);
  const oxygen = (spo2.data ?? []).filter((r) => local(r.timestamp)).reverse();
  const done = (workouts.data ?? []).filter((r) => local(r.start_at)).reverse();

  const onDay = <T,>(rows: T[], date: (r: T) => string, value: (r: T) => number | null) =>
    alignToDays(days, rows, date, value);
  const stat = (rows: typeof hr, pick: 'min' | 'avg' | 'max') =>
    onDay(
      rows,
      (r) => r.date,
      (r) => Math.round(r[pick]),
    );
  const weighed = (value: (r: (typeof weighIns)[number]) => number | null) =>
    onDay(weighIns, (r) => dayOfInstant(r.timestamp), value);

  return (
    <>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Tile label="Steps a day" value={number(mean(act.map((r) => r.steps)).value)} />
        <Tile
          label="Sleep a night"
          value={
            night.length ? formatMinutes(mean(night.map((n) => n.durationMinutes)).value ?? 0) : '–'
          }
        />
        <Tile label="Resting pulse" value={number(mean(resting.map((r) => r.avg)).value)} />
        <Tile
          label="Weight"
          value={
            weight.last === null
              ? '–'
              : `${weight.last.toFixed(1)} kg${weight.delta === null ? '' : `, ${formatDelta(weight.delta)}`}`
          }
        />
      </div>

      <Block title="Steps" query={activity} csv={dataUrl('daily_activity', range, 'csv')}>
        <TimeChart
          title="Steps per day"
          days={days}
          kind="bars"
          series={[
            {
              name: 'Steps',
              data: onDay(
                act,
                (r) => r.date,
                (r) => r.steps,
              ),
            },
          ]}
        />
      </Block>
      <Block title="Active calories" query={activity}>
        <TimeChart
          title="Active calories per day"
          days={days}
          kind="bars"
          series={[
            {
              name: 'kcal',
              data: onDay(
                act,
                (r) => r.date,
                (r) => r.active_kcal,
              ),
            },
          ]}
        />
      </Block>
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
          format={formatMinutes}
          series={(['deep', 'light', 'rem', 'awake'] as const).map((stage) => ({
            name: stage === 'rem' ? 'REM' : stage[0].toUpperCase() + stage.slice(1),
            data: onDay(
              night,
              (n) => n.date,
              (n) => n[stage],
            ),
          }))}
        />
      </Block>
      <Block title="Sleep score" query={sleep}>
        <TimeChart
          title="Sleep score per night"
          days={days}
          kind="lines"
          series={[
            {
              name: 'Score',
              data: onDay(
                night,
                (n) => n.date,
                (n) => n.score,
              ),
            },
          ]}
        />
      </Block>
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
          series={[
            { name: 'Max', data: stat(hr, 'max') },
            { name: 'Mean', data: stat(hr, 'avg') },
            { name: 'Min', data: stat(hr, 'min') },
            { name: 'Resting', data: stat(resting, 'avg') },
          ]}
        />
      </Block>
      <Block title="Stress" query={stress} csv={dataUrl('stress', range, 'csv')}>
        <TimeChart
          title="Stress score per day"
          days={days}
          kind="lines"
          series={[
            { name: 'Mean', data: stat(st, 'avg') },
            { name: 'Max', data: stat(st, 'max') },
          ]}
        />
      </Block>
      <Block title="Weight" query={body} csv={dataUrl('body_measurements', range, 'csv')}>
        <TimeChart
          title="Weight and muscle mass, kg"
          days={days}
          kind="lines"
          connect
          series={[
            { name: 'Weight, kg', data: weighed((r) => r.weight_kg) },
            { name: 'Muscle, kg', data: weighed((r) => r.muscle_mass_kg) },
          ]}
        />
      </Block>
      <Block title="Body fat, %" query={body}>
        <TimeChart
          title="Body fat, %"
          days={days}
          kind="lines"
          connect
          series={[{ name: 'Body fat, %', data: weighed((r) => r.body_fat_pct) }]}
        />
      </Block>

      <Block title="Workouts" query={workouts} csv={dataUrl('workouts', range, 'csv')}>
        {done.length === 0 ? (
          <p className="text-sm text-muted-foreground">No workouts in this period.</p>
        ) : (
          <ul className="max-h-64 divide-y overflow-y-auto text-sm">
            {done.map((r) => (
              <li key={r.workout_id} className="flex justify-between gap-3 py-2">
                <span>
                  {r.activity_type} · {when(r.start_at)}
                  {r.duration_minutes !== null && ` · ${r.duration_minutes} min`}
                </span>
                <span className="tabular-nums">
                  {r.distance_m !== null
                    ? `${(r.distance_m / 1000).toFixed(2)} km`
                    : r.calories_kcal !== null
                      ? `${r.calories_kcal} kcal`
                      : ''}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Block>
      <Block title="SpO2" query={spo2} csv={dataUrl('spo2', range, 'csv')}>
        {oxygen.length === 0 ? (
          <p className="text-sm text-muted-foreground">No readings in this period.</p>
        ) : (
          <ul className="max-h-64 divide-y overflow-y-auto text-sm">
            {oxygen.map((r) => (
              <li key={r.timestamp} className="flex justify-between py-1">
                <span className="text-muted-foreground">{when(r.timestamp)}</span>
                <span className="tabular-nums">{r.spo2_pct}%</span>
              </li>
            ))}
          </ul>
        )}
      </Block>
    </>
  );
}
