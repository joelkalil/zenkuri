/*
 * Small SVG charts in the Hanko palette (no chart library): vertical bars,
 * a line, horizontal bars and a weekday × hour grid. Each one has an
 * accessible label; exact values are available as <title> tooltips.
 */

const H = 160;

interface BarDatum {
  label: string;
  value: number;
  /** shown on hover */
  title?: string;
  /** x-axis text; when set it replaces the label and ignores labelEvery */
  tick?: string;
}

function tickOf(d: BarDatum, i: number, labelEvery: number) {
  return d.tick ?? (i % labelEvery === 0 ? d.label : '');
}

interface ColumnChartProps {
  data: BarDatum[];
  ariaLabel: string;
  /** show every n-th x label (dense series) */
  labelEvery?: number;
  /** a second series drawn as dots on top of the bars */
  marks?: number[];
}

export function ColumnChart({ data, ariaLabel, labelEvery = 1, marks }: ColumnChartProps) {
  const max = Math.max(1, ...data.map((d) => d.value));
  const w = 100 / Math.max(1, data.length);
  return (
    <figure className="chart" role="img" aria-label={ariaLabel}>
      <svg viewBox={`0 0 100 ${H}`} preserveAspectRatio="none" className="chart-svg" aria-hidden="true">
        {[0.25, 0.5, 0.75].map((f) => (
          <line key={f} x1="0" x2="100" y1={H - H * f} y2={H - H * f} className="chart-grid" vectorEffect="non-scaling-stroke" />
        ))}
        {data.map((d, i) => {
          const h = (d.value / max) * (H - 4);
          return (
            <rect key={d.label + i} x={i * w + w * 0.15} width={w * 0.7} y={H - h} height={Math.max(h, d.value > 0 ? 1 : 0)} className="chart-bar">
              <title>{d.title ?? `${d.label}: ${d.value}`}</title>
            </rect>
          );
        })}
      </svg>
      {marks && (
        <div className="chart-marks" aria-hidden="true">
          {marks.map((m, i) => m > 0 ? <span key={i} className="chart-mark" style={{ left: `${(i + 0.5) * w}%` }} title={String(m)} /> : null)}
        </div>
      )}
      <div className="chart-x" aria-hidden="true">
        {data.map((d, i) => (
          <span key={d.label + i} style={{ width: `${w}%` }}>{tickOf(d, i, labelEvery)}</span>
        ))}
      </div>
      <span className="chart-max" aria-hidden="true">{max}</span>
    </figure>
  );
}

interface LineChartProps {
  data: BarDatum[];
  ariaLabel: string;
  labelEvery?: number;
  /** fixed y range, e.g. [0, 100] for percentages */
  domain?: [number, number];
  format?: (value: number) => string;
}

export function LineChart({ data, ariaLabel, labelEvery = 1, domain, format = String }: LineChartProps) {
  if (data.length === 0) return null;
  const values = data.map((d) => d.value);
  const [lo, hi] = domain ?? [Math.min(...values), Math.max(...values)];
  const span = hi - lo || 1;
  const step = data.length > 1 ? 100 / (data.length - 1) : 0;
  const y = (v: number) => H - 6 - ((v - lo) / span) * (H - 12);
  const points = data.map((d, i) => `${i * step},${y(d.value)}`).join(' ');
  const last = data[data.length - 1];
  return (
    <figure className="chart" role="img" aria-label={`${ariaLabel}: ${format(data[0].value)} → ${format(last.value)}`}>
      <svg viewBox={`0 0 100 ${H}`} preserveAspectRatio="none" className="chart-svg" aria-hidden="true">
        {[0.25, 0.5, 0.75].map((f) => (
          <line key={f} x1="0" x2="100" y1={H - H * f} y2={H - H * f} className="chart-grid" vectorEffect="non-scaling-stroke" />
        ))}
        <polygon points={`0,${H} ${points} 100,${H}`} className="chart-area" />
        <polyline points={points} className="chart-line" vectorEffect="non-scaling-stroke" />
        {data.map((d, i) => (
          <rect key={d.label + i} x={i * step - step / 2} width={step || 100} y="0" height={H} fill="transparent">
            <title>{`${d.label}: ${format(d.value)}`}</title>
          </rect>
        ))}
      </svg>
      <div className="chart-x" aria-hidden="true">
        {data.map((d, i) => (
          <span key={d.label + i} style={{ width: `${100 / data.length}%` }}>{tickOf(d, i, labelEvery)}</span>
        ))}
      </div>
      <span className="chart-max" aria-hidden="true">{format(hi)}</span>
    </figure>
  );
}

interface BarListProps {
  data: Array<BarDatum & { href?: string; hint?: string }>;
  ariaLabel: string;
  format?: (value: number) => string;
}

/** Horizontal bars with the label and value on one row (rankings, bands). */
export function BarList({ data, ariaLabel, format = String }: BarListProps) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <ol className="barlist" aria-label={ariaLabel}>
      {data.map((d, i) => (
        <li key={d.label + i} className="barlist-row">
          <span className="barlist-label" title={d.label}><span className="barlist-name">{d.label}</span>{d.hint && <span className="barlist-hint">{d.hint}</span>}</span>
          <span className="barlist-track" aria-hidden="true"><span className="barlist-fill" style={{ width: `${(d.value / max) * 100}%` }} /></span>
          <span className="barlist-value num">{format(d.value)}</span>
        </li>
      ))}
    </ol>
  );
}

interface WeekHourGridProps {
  /** [weekday 0=Mon..6][hour 0..23] */
  grid: number[][];
  weekdayLabels: string[];
  ariaLabel: string;
}

export function WeekHourGrid({ grid, weekdayLabels, ariaLabel }: WeekHourGridProps) {
  const max = Math.max(1, ...grid.flat());
  return (
    <figure className="whgrid" role="img" aria-label={ariaLabel}>
      <div className="whgrid-body" aria-hidden="true">
        {grid.map((row, d) => (
          <div key={d} className="whgrid-row">
            <span className="whgrid-day">{weekdayLabels[d]}</span>
            {row.map((count, h) => (
              <span
                key={h}
                className="whgrid-cell"
                style={{ ['--lvl' as string]: count === 0 ? 0 : 0.18 + 0.82 * (count / max) }}
                data-empty={count === 0}
                title={`${weekdayLabels[d]} ${String(h).padStart(2, '0')}h: ${count}`}
              />
            ))}
          </div>
        ))}
        <div className="whgrid-row whgrid-hours">
          <span className="whgrid-day" />
          {Array.from({ length: 24 }, (_, h) => <span key={h} className="whgrid-hour">{h % 3 === 0 ? `${h}h` : ''}</span>)}
        </div>
      </div>
    </figure>
  );
}
