import { useId, useMemo, useState, type KeyboardEvent, type PointerEvent } from 'react';
import type { SeriesPoint } from '../api';
import { formatMoney, formatShortDate } from '../utils';

interface Props {
  points: SeriesPoint[];
  /** Used in the accessible description, e.g. "Dólar MEP". */
  label: string;
}

// The SVG stretches to the container (preserveAspectRatio="none"); strokes use
// non-scaling-stroke and every text/dot lives in HTML so nothing gets distorted.
const W = 1000;
const H = 300;
const MAX_POINTS = 400;

function downsample(points: SeriesPoint[]): SeriesPoint[] {
  if (points.length <= MAX_POINTS) return points;
  const step = points.length / MAX_POINTS;
  const result: SeriesPoint[] = [];
  for (let i = 0; i < MAX_POINTS - 1; i++) result.push(points[Math.floor(i * step)]);
  result.push(points[points.length - 1]);
  return result;
}

export function AreaChart({ points: rawPoints, label }: Props) {
  const gradientId = useId();
  const [active, setActive] = useState<number | null>(null);

  const chart = useMemo(() => {
    const points = downsample(rawPoints);
    const values = points.map((p) => p.value);
    const min = Math.min(...values);
    const max = Math.max(...values);
    const pad = (max - min || max * 0.01 || 1) * 0.12;
    const lo = min - pad;
    const hi = max + pad;

    const x = (i: number) => (points.length === 1 ? W / 2 : (i / (points.length - 1)) * W);
    const y = (v: number) => H - ((v - lo) / (hi - lo)) * H;

    const coords = points.map((p, i) => [x(i), y(p.value)] as const);
    const line = coords.map(([cx, cy], i) => `${i ? 'L' : 'M'}${cx.toFixed(1)},${cy.toFixed(1)}`).join('');
    const area = `${line}L${coords[coords.length - 1][0]},${H}L${coords[0][0]},${H}Z`;

    const ticks = [0, 1, 2, 3].map((i) => {
      const value = hi - ((hi - lo) * (i + 0.5)) / 4;
      return { value, top: (y(value) / H) * 100 };
    });

    const first = points[0].date;
    const last = points[points.length - 1].date;
    const longRange = new Date(last).getTime() - new Date(first).getTime() > 300 * 864e5;
    const xLabels = [0, Math.floor((points.length - 1) / 2), points.length - 1]
      .filter((v, i, arr) => arr.indexOf(v) === i)
      .map((i) => ({ i, left: (x(i) / W) * 100, text: formatShortDate(points[i].date, longRange) }));

    return { points, coords, line, area, ticks, xLabels };
  }, [rawPoints]);

  const { points, coords } = chart;
  const activePoint = active !== null ? points[active] : null;

  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (!rect.width) return;
    const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    setActive(Math.round(ratio * (points.length - 1)));
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const lastIndex = points.length - 1;
    const step = e.shiftKey ? 10 : 1;
    const current = active ?? lastIndex;
    let next: number | null = null;
    if (e.key === 'ArrowRight') next = Math.min(lastIndex, current + step);
    else if (e.key === 'ArrowLeft') next = Math.max(0, current - step);
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = lastIndex;
    else if (e.key === 'Escape') setActive(null);
    if (next === null) return;
    e.preventDefault();
    setActive(next);
  };

  const first = rawPoints[0];
  const last = rawPoints[rawPoints.length - 1];
  const description = `${label}: de ${formatMoney(first.value)} el ${formatShortDate(first.date, true)} a ${formatMoney(last.value)} el ${formatShortDate(last.date, true)}. Usá las flechas para recorrer los valores.`;

  return (
    <figure className="chart">
      <div className="chart__plot-wrap">
        <div
          className="chart__plot"
          tabIndex={0}
          role="img"
          aria-label={description}
          onPointerDown={onPointerMove}
          onPointerMove={onPointerMove}
          onPointerLeave={() => setActive(null)}
          onKeyDown={onKeyDown}
          onBlur={() => setActive(null)}
        >
          {chart.ticks.map((t) => (
            <div key={t.top} className="chart__grid" style={{ top: `${t.top}%` }} />
          ))}

          {/* key restarts the draw animation when the data changes */}
          <svg
            key={chart.line}
            className="chart__svg"
            viewBox={`0 0 ${W} ${H}`}
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.28" />
                <stop offset="100%" stopColor="var(--accent)" stopOpacity="0" />
              </linearGradient>
            </defs>
            <path d={chart.area} fill={`url(#${gradientId})`} />
            <path
              d={chart.line}
              fill="none"
              stroke="var(--accent)"
              strokeWidth="2.25"
              strokeLinejoin="round"
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
            />
          </svg>

          {activePoint && active !== null && (
            <>
              <div className="chart__cursor" style={{ left: `${(coords[active][0] / W) * 100}%` }} />
              <div
                className="chart__dot"
                style={{ left: `${(coords[active][0] / W) * 100}%`, top: `${(coords[active][1] / H) * 100}%` }}
              />
              <div
                className={`chart__tooltip${coords[active][0] > W * 0.7 ? ' chart__tooltip--left' : ''}`}
                style={{ left: `${(coords[active][0] / W) * 100}%` }}
                role="status"
              >
                <strong>{formatMoney(activePoint.value)}</strong>
                <span>{activePoint.date.split('-').reverse().join('/')}</span>
              </div>
            </>
          )}
        </div>

        <div className="chart__y" aria-hidden="true">
          {chart.ticks.map((t) => (
            <span key={t.top} style={{ top: `${t.top}%` }}>
              {formatMoney(t.value).replace(/,\d+$/, '')}
            </span>
          ))}
        </div>
      </div>

      <div className="chart__x" aria-hidden="true">
        {chart.xLabels.map((l) => (
          <span key={l.i} style={{ left: `${l.left}%` }}>
            {l.text}
          </span>
        ))}
      </div>
    </figure>
  );
}
