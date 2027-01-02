import { useEffect, useRef, useState } from 'react';

import { WEEKLY_FROM, niceTicks, shortDay, weekly } from '@/modules/health/lib/series';

export interface Series {
  name: string;
  /** One value per day of `days`; null where there is no data. */
  data: (number | null)[];
}

interface TimeChartProps {
  title: string;
  days: string[];
  series: Series[];
  /** `bars` are stacked when there are several series. */
  kind: 'bars' | 'lines';
  /** Lines run across days without a value (weigh-ins). */
  connect?: boolean;
  format?: (value: number) => string;
  height?: number;
}

const LEFT = 48;
const BOTTOM = 22;
const TOP = 10;

/** Categorical slots in fixed order, stepped for each theme. */
const COLORS =
  '[--s1:#257de0] [--s2:#f47230] [--s3:#00b894] [--s4:#f2a600] ' +
  'dark:[--s1:#338ced] dark:[--s2:#e76624] dark:[--s3:#00a888] dark:[--s4:#d28e05]';

const color = (i: number) => `var(--s${i + 1})`;
const plain = (v: number): string => (Math.round(v * 10) / 10).toLocaleString('en-US');

/** The width of an element, so that the chart's text keeps its size. */
function useWidth() {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(600);
  useEffect(() => {
    if (!ref.current) return;
    const watch = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    watch.observe(ref.current);
    return () => watch.disconnect();
  }, []);
  return [ref, Math.max(width, 200)] as const;
}

/** A chart over calendar days on one axis. */
export function TimeChart({
  title,
  days: allDays,
  series: allSeries,
  kind,
  connect,
  format = plain,
  height = 220,
}: TimeChartProps) {
  const [ref, W] = useWidth();
  const [at, setAt] = useState<number | null>(null);

  const byWeek = allDays.length > WEEKLY_FROM;
  const binned = byWeek
    ? weekly(
        allDays,
        allSeries.map((s) => s.data),
      )
    : { days: allDays, series: allSeries.map((s) => s.data) };
  const days = binned.days;
  const series = allSeries.map((s, i) => ({ name: s.name, data: binned.series[i] }));

  const values = series.flatMap((s) => s.data).filter((v): v is number => v !== null);
  const empty = values.length === 0;

  // Bars start at zero; lines show the span of their values.
  const stacked = days.map((_, i) => series.reduce((sum, s) => sum + (s.data[i] ?? 0), 0));
  const ticks = empty
    ? [0, 1]
    : kind === 'bars'
      ? niceTicks(0, Math.max(...stacked))
      : niceTicks(Math.min(...values), Math.max(...values));
  const min = ticks[0];
  const top = ticks[ticks.length - 1] || 1;

  const step = (W - LEFT) / Math.max(days.length, 1);
  const x = (i: number) => LEFT + step * (i + 0.5);
  const y = (v: number) => TOP + (height - TOP - BOTTOM) * (1 - (v - min) / (top - min || 1));
  const barWidth = Math.max(2, Math.min(28, step * 0.7));
  const dots = days.length <= 31;
  const every = Math.max(1, Math.ceil(days.length / Math.max(2, Math.floor((W - LEFT) / 70))));

  const path = (data: (number | null)[]) => {
    let pen = false;
    return data
      .map((v, i) => {
        if (v === null) {
          if (!connect) pen = false;
          return '';
        }
        const cmd = `${pen ? 'L' : 'M'}${x(i)} ${y(v)}`;
        pen = true;
        return cmd;
      })
      .join(' ');
  };

  return (
    <figure className={`space-y-2 ${COLORS}`}>
      {(series.length > 1 || byWeek) && (
        <ul className="flex flex-wrap gap-3 text-xs text-muted-foreground">
          {series.length > 1 &&
            series.map((s, i) => (
              <li key={s.name} className="flex items-center gap-1">
                <span className="size-2 rounded-full" style={{ background: color(i) }} />
                {s.name}
              </li>
            ))}
          {byWeek && <li className="ml-auto">Weekly means</li>}
        </ul>
      )}
      <div ref={ref} className="relative">
        {empty ? (
          <p
            className="flex items-center justify-center text-sm text-muted-foreground"
            style={{ height }}
          >
            No data in this period.
          </p>
        ) : (
          <svg
            width={W}
            height={height}
            className="block touch-pan-y"
            role="img"
            aria-label={title}
            onPointerLeave={() => setAt(null)}
            onPointerMove={(e) => {
              const px = e.clientX - e.currentTarget.getBoundingClientRect().left;
              const i = Math.floor((px - LEFT) / step);
              setAt(i >= 0 && i < days.length ? i : null);
            }}
          >
            {ticks.map((v) => (
              <g key={v}>
                <line x1={LEFT} x2={W} y1={y(v)} y2={y(v)} className="stroke-border" />
                <text
                  x={LEFT - 8}
                  y={y(v) + 4}
                  textAnchor="end"
                  className="fill-muted-foreground text-[11px]"
                >
                  {format(v)}
                </text>
              </g>
            ))}
            {days.map(
              (day, i) =>
                i % every === 0 &&
                x(i) < W - 20 && (
                  <text
                    key={day}
                    x={x(i)}
                    y={height - 6}
                    textAnchor="middle"
                    className="fill-muted-foreground text-[11px]"
                  >
                    {shortDay(day)}
                  </text>
                ),
            )}
            {at !== null && (
              <rect
                x={x(at) - step / 2}
                y={TOP}
                width={step}
                height={height - TOP - BOTTOM}
                className="fill-muted-foreground/10"
              />
            )}
            {kind === 'bars'
              ? days.map((day, i) => {
                  let base = 0;
                  return series.map((s, n) => {
                    const v = s.data[i];
                    if (!v) return null;
                    const from = y(base);
                    base += v;
                    return (
                      <rect
                        key={`${day}-${s.name}`}
                        x={x(i) - barWidth / 2}
                        y={y(base)}
                        width={barWidth}
                        height={Math.max(0, from - y(base) - (series.length > 1 ? 1 : 0))}
                        rx={Math.min(3, barWidth / 2)}
                        fill={color(n)}
                      />
                    );
                  });
                })
              : series.map((s, n) => (
                  <g key={s.name}>
                    <path d={path(s.data)} fill="none" stroke={color(n)} strokeWidth={2} />
                    {s.data.map(
                      (v, i) =>
                        v !== null &&
                        (dots || at === i) && (
                          <circle key={days[i]} cx={x(i)} cy={y(v)} r={3} fill={color(n)} />
                        ),
                    )}
                  </g>
                ))}
          </svg>
        )}
        {at !== null && !empty && (
          <div
            role="status"
            className="pointer-events-none absolute top-0 z-10 min-w-32 rounded-md border bg-card px-3 py-2 text-xs shadow-md"
            style={x(at) > W / 2 ? { right: W - x(at) + 12 } : { left: x(at) + 12 }}
          >
            <div className="font-medium">
              {byWeek ? 'Week of ' : ''}
              {shortDay(days[at])}
            </div>
            {series.map((s, i) => {
              const v = s.data[at];
              return (
                <div key={s.name} className="flex items-center justify-between gap-3 tabular-nums">
                  <span className="flex items-center gap-1 text-muted-foreground">
                    <span className="size-2 rounded-full" style={{ background: color(i) }} />
                    {s.name}
                  </span>
                  {v === null ? '–' : format(v)}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </figure>
  );
}
