import { useState } from 'react';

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
}

const W = 640;
const H = 200;
const LEFT = 44;
const BOTTOM = 20;
const TOP = 8;

/** Categorical slots in fixed order, stepped for each theme. */
const COLORS =
  '[--s1:#257de0] [--s2:#f47230] [--s3:#00b894] [--s4:#f2a600] ' +
  'dark:[--s1:#338ced] dark:[--s2:#e76624] dark:[--s3:#00a888] dark:[--s4:#d28e05]';

const plain = (v: number): string => String(Math.round(v * 10) / 10);

/** A per-day chart on one axis: one x position per calendar day. */
export function TimeChart({ title, days, series, kind, connect, format = plain }: TimeChartProps) {
  const [at, setAt] = useState<number | null>(null);
  const values = series.flatMap((s) => s.data).filter((v): v is number => v !== null);
  if (values.length === 0) {
    return <p className="text-sm text-muted-foreground">No data in this period.</p>;
  }

  const stacked = days.map((_, i) => series.reduce((sum, s) => sum + (s.data[i] ?? 0), 0));
  // Bars start at zero; lines show the span of their values.
  const max = kind === 'bars' ? Math.max(...stacked) : Math.max(...values);
  const low = kind === 'bars' ? 0 : Math.min(...values);
  const pad = kind === 'bars' ? 0 : (max - low) * 0.1 || 1;
  const min = kind === 'bars' ? 0 : low - pad;
  const top = max + pad || 1;

  const step = (W - LEFT) / days.length;
  const x = (i: number) => LEFT + step * (i + 0.5);
  const y = (v: number) => TOP + (H - TOP - BOTTOM) * (1 - (v - min) / (top - min));
  const barWidth = Math.max(1, Math.min(24, step - 2));
  const color = (i: number) => `var(--s${i + 1})`;
  const dots = days.length <= 31 || connect;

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
      {series.length > 1 && (
        <ul className="flex flex-wrap gap-3 text-xs text-muted-foreground">
          {series.map((s, i) => (
            <li key={s.name} className="flex items-center gap-1">
              <span className="size-2 rounded-full" style={{ background: color(i) }} />
              {s.name}
            </li>
          ))}
        </ul>
      )}
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full touch-pan-y"
        role="img"
        aria-label={title}
        onPointerLeave={() => setAt(null)}
        onPointerMove={(e) => {
          const box = e.currentTarget.getBoundingClientRect();
          const px = ((e.clientX - box.left) / box.width) * W;
          const i = Math.floor((px - LEFT) / step);
          setAt(i >= 0 && i < days.length ? i : null);
        }}
      >
        {[min, (min + top) / 2, top].map((v) => (
          <g key={v}>
            <line x1={LEFT} x2={W} y1={y(v)} y2={y(v)} className="stroke-border" />
            <text
              x={LEFT - 6}
              y={y(v) + 3}
              textAnchor="end"
              className="fill-muted-foreground text-[10px]"
            >
              {format(Math.round(v * 10) / 10)}
            </text>
          </g>
        ))}
        {[0, Math.floor((days.length - 1) / 2), days.length - 1].map((i, n) => (
          <text
            key={n}
            x={x(i)}
            y={H - 5}
            textAnchor={n === 0 ? 'start' : n === 2 ? 'end' : 'middle'}
            className="fill-muted-foreground text-[10px]"
          >
            {days[i].slice(5)}
          </text>
        ))}
        {at !== null && (
          <line
            x1={x(at)}
            x2={x(at)}
            y1={TOP}
            y2={H - BOTTOM}
            className="stroke-muted-foreground"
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
                    rx={Math.min(2, barWidth / 2)}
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
      {/* The values under the pointer; a fixed line so that nothing jumps. */}
      <figcaption className="min-h-5 text-xs tabular-nums text-muted-foreground" role="status">
        {at !== null &&
          [
            days[at],
            ...series.map((s) => {
              const v = s.data[at];
              return `${s.name}: ${v === null ? '–' : format(v)}`;
            }),
          ].join(' · ')}
      </figcaption>
    </figure>
  );
}
