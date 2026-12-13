import { Award, CheckCheck, ChartSpline, Minus, Sigma, TrendingDown, TrendingUp, type LucideIcon } from 'lucide-react';
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';

import { KIND_LABEL } from '@/api/termExams';
import { useCountUp } from '@/components/termExams/GradesHero';
import { KIND_ART, KIND_COLOR, KIND_SHORT, dayMonth, digitsOf, pct, wasSat, type Placed, type Summary } from '@/components/termExams/grades';
import { Card, Segmented } from '@/components/ui';

// The grades page's figures (spec 35 and 40): four tiles from the results
// the API sent (average, best, latest, questions right), and every result on
// one chart, coloured by its kind, with a table beside it.

function Tile({ icon: I, accent, label, value, aside, children, delay }: { icon: LucideIcon; accent: string; label: string; value: ReactNode; aside?: ReactNode; children?: ReactNode; delay: number }) {
  return (
    <li className="gr-rise relative overflow-hidden rounded-card border border-line bg-surface p-4" style={{ '--delay': `${delay}ms` } as CSSProperties}>
      <span aria-hidden="true" className="pointer-events-none absolute -right-6 -top-6 size-20 rounded-full opacity-[.12]" style={{ background: accent }} />
      <span className="flex items-center gap-2">
        <span className="flex size-7 items-center justify-center rounded-[8px]" style={{ color: accent, background: `color-mix(in srgb, ${accent} 14%, transparent)` }}>
          <I size={15} strokeWidth={2.2} aria-hidden="true" />
        </span>
        <span className="t-footnote font-semibold text-ink-2">{label}</span>
      </span>
      <p className="mt-3 flex items-center gap-2">
        <span className="t-number text-[30px] leading-none text-ink">{value}</span>
        {aside}
      </p>
      <div className="t-caption mt-2 font-medium text-ink-2">{children}</div>
    </li>
  );
}

/** A thin line of the results so far: the shape only. */
function Spark({ values }: { values: number[] }) {
  if (values.length < 2) return null;
  const W = 96;
  const H = 26;
  const pts = values.map((v, i) => [(i / (values.length - 1)) * (W - 4) + 2, H - 3 - (v / 100) * (H - 6)] as const);
  const d = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');
  const last = pts.at(-1)!;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} className="mt-2 block overflow-visible" aria-hidden="true">
      <path d={d} fill="none" stroke="var(--color-primary)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" className="gr-draw" style={{ '--len': 200 } as CSSProperties} />
      <circle cx={last[0]} cy={last[1]} r="3.5" fill="var(--color-primary)" stroke="var(--color-surface)" strokeWidth="2" />
    </svg>
  );
}

const Count = ({ to, suffix = '', digits = 0 }: { to: number; suffix?: string; digits?: number }) => {
  const v = useCountUp(to);
  return (
    <>
      {v.toFixed(digits)}
      {suffix}
    </>
  );
};

export function StatTiles({ s }: { s: Summary }) {
  if (!s.sat.length) return null;
  const up = s.change !== null && s.change > 0;
  const down = s.change !== null && s.change < 0;
  const Trend = up ? TrendingUp : down ? TrendingDown : Minus;
  const share = s.asked ? Math.round((s.right * 100) / s.asked) : null;
  return (
    <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4" aria-label="Your results in figures">
      <Tile icon={Sigma} accent="var(--color-primary)" label="Average result" value={<Count to={s.average!} suffix="%" digits={digitsOf(s.average!)} />} delay={0}>
        <span className="block">
          {s.sat.length} {s.sat.length === 1 ? 'paper' : 'papers'}
          {s.missed ? `, ${s.missed} missed` : ''}
        </span>
        <Spark values={s.sat.map((r) => r.percent)} />
      </Tile>
      <Tile icon={Award} accent="var(--grade-final)" label="Best result" value={<Count to={s.best!.percent} suffix="%" digits={digitsOf(s.best!.percent)} />} delay={60}>
        <span className="flex items-center gap-1.5">
          <img src={KIND_ART[s.best!.kind]} alt="" className="size-5 shrink-0 object-contain" />
          <span className="truncate">
            {KIND_SHORT[s.best!.kind]}, {dayMonth(s.best!.date)}
          </span>
        </span>
      </Tile>
      <Tile
        icon={ChartSpline}
        accent="var(--grade-rating)"
        label="Latest"
        value={<Count to={s.latest!.percent} suffix="%" digits={digitsOf(s.latest!.percent)} />}
        aside={
          s.change !== null && (
            <span
              title={s.change === 0 ? 'The same as your result before it in this course' : `${up ? 'Up' : 'Down'} ${pct(Math.abs(s.change)).slice(0, -1)} points on your result before it in this course`}
              className={`inline-flex h-6 items-center gap-0.5 rounded-full px-2 text-[12px] font-bold ${up ? 'bg-good-tint text-good' : down ? 'bg-bad-tint text-bad' : 'bg-surface-2 text-ink-2'}`}>
              <Trend size={13} strokeWidth={2.6} aria-hidden="true" />
              <span className="sr-only">{up ? 'up' : down ? 'down' : 'the same,'}</span>
              {s.change !== 0 && pct(Math.abs(s.change)).slice(0, -1)}
              <span className="sr-only"> points on the one before in its course</span>
            </span>
          )
        }
        delay={120}>
        <span className="flex items-center gap-1.5">
          <img src={KIND_ART[s.latest!.kind]} alt="" className="size-5 shrink-0 object-contain" />
          <span className="truncate">
            {KIND_SHORT[s.latest!.kind]}, {dayMonth(s.latest!.date)}
          </span>
        </span>
      </Tile>
      <Tile icon={CheckCheck} accent="var(--grade-monthly)" label="Questions right" value={s.asked ? <Count to={s.right} /> : '–'} delay={180}>
        {s.asked ? (
          <>
            <span>
              of {s.asked}, {share}%
            </span>
            <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-track">
              <span className="gr-grow block h-full rounded-full" style={{ width: `${share}%`, background: 'var(--grade-monthly)' }} />
            </span>
          </>
        ) : (
          'Counted on marked papers'
        )}
      </Tile>
    </ul>
  );
}

function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setWidth(Math.round(e?.contentRect.width ?? 0)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, width] as const;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAY = 86_400_000;
const t = (iso: string) => Date.parse(`${iso.slice(0, 10)}T00:00:00Z`);

/** Every result on a timeline, 0 to 100 %, a dot per result coloured by its kind; missed ones hollow at 0. */
function Timeline({ results, average }: { results: Placed[]; average: number | null }) {
  const [box, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const H = 230;
  const pad = { l: 34, r: 14, t: 14, b: 28 };
  const w = Math.max(0, width - pad.l - pad.r);
  const h = H - pad.t - pad.b;
  const lo = t(results[0]!.date);
  const hi = t(results.at(-1)!.date);
  const span = Math.max(hi - lo, 14 * DAY);
  const from = lo - span * 0.06 - (hi === lo ? 7 * DAY : 0);
  const to = from + span * 1.12 + (hi === lo ? 14 * DAY : 0);
  const x = (iso: string) => pad.l + ((t(iso) - from) / (to - from)) * w;
  const y = (p: number) => pad.t + h - (p / 100) * h;
  // A tick on the first of each month in view.
  const ticks: { at: number; label: string }[] = [];
  for (let d = new Date(from); d.getTime() <= to; d.setUTCMonth(d.getUTCMonth() + 1, 1)) {
    const first = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1);
    if (first >= from) ticks.push({ at: pad.l + ((first - from) / (to - from)) * w, label: MONTHS[d.getUTCMonth()]! });
  }
  const shown = hover === null ? null : results[hover]!;
  return (
    <div ref={box} className="relative" style={{ height: H }}>
      {width > 0 && (
        <svg width={width} height={H} className="block overflow-visible" aria-hidden="true">
          {[0, 25, 50, 75, 100].map((g) => (
            <g key={g}>
              <line x1={pad.l} x2={pad.l + w} y1={y(g)} y2={y(g)} stroke="var(--color-line)" strokeWidth="1" />
              <text x={pad.l - 8} y={y(g)} dy="0.32em" textAnchor="end" className="fill-ink-3 text-[11px] tabular-nums">
                {g}
              </text>
            </g>
          ))}
          {ticks.map((k) => (
            <text key={k.at} x={k.at} y={H - 8} textAnchor="middle" className="fill-ink-3 text-[11px] font-semibold">
              {k.label}
            </text>
          ))}
          {average !== null && <line x1={pad.l} x2={pad.l + w} y1={y(average)} y2={y(average)} stroke="var(--color-ink-3)" strokeWidth="1.5" strokeDasharray="5 5" />}
          {results.map((r, i) => {
            const sat = wasSat(r);
            const cx = x(r.date);
            const cy = y(sat ? r.percent : 0);
            const on = hover === i;
            return (
              <g key={`${r.exam_id ?? 'hand'}:${r.kind}:${r.date}:${i}`}>
                {sat ? (
                  <circle cx={cx} cy={cy} r={on ? 7 : 5.5} fill={KIND_COLOR[r.kind]} stroke="var(--color-surface)" strokeWidth="2" className="gr-dot transition-[r]" style={{ '--delay': `${200 + i * 70}ms` } as CSSProperties} />
                ) : (
                  <circle cx={cx} cy={cy} r={on ? 6.5 : 5} fill="var(--color-surface)" stroke={KIND_COLOR[r.kind]} strokeWidth="2" strokeDasharray="2.5 2" className="gr-dot" style={{ '--delay': `${200 + i * 70}ms` } as CSSProperties} />
                )}
                {!sat && (
                  <text x={cx} y={cy - 11} textAnchor="middle" className="fill-ink-3 text-[10.5px] font-semibold">
                    {STATUS[r.status]}
                  </text>
                )}
                <circle cx={cx} cy={cy} r="15" fill="transparent" className="cursor-pointer" onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)} onClick={() => setHover(on ? null : i)} />
              </g>
            );
          })}
        </svg>
      )}
      {shown && (
        <div
          role="tooltip"
          className="t-caption pointer-events-none absolute z-10 w-60 -translate-x-1/2 rounded-control border border-line bg-surface p-2.5 text-ink shadow-lg"
          style={{ left: Math.min(Math.max(x(shown.date), 124), width - 124), bottom: H - y(wasSat(shown) ? shown.percent : 0) + 14 }}>
          <p className="flex items-start gap-1.5 font-bold">
            <span className="mt-[3px] size-2.5 shrink-0 rounded-full" style={{ background: KIND_COLOR[shown.kind] }} aria-hidden="true" />
            <span>{shown.title || KIND_LABEL[shown.kind]}</span>
          </p>
          <p className="mt-0.5 truncate text-ink-2">{shown.group}</p>
          <p className="mt-1 flex justify-between gap-2 text-ink-2">
            <span>{dayMonth(shown.date)}</span>
            <span className="tabular font-bold text-ink">{wasSat(shown) ? `${pct(shown.percent)}${shown.score !== null && shown.maximum !== null ? `, ${shown.score} of ${shown.maximum}` : ''}` : `${STATUS[shown.status]}, counts 0`}</span>
          </p>
        </div>
      )}
    </div>
  );
}

const STATUS: Record<Placed['status'], string> = { checked: 'Marked', by_hand: 'Entered by the office', absent: 'Absent', late: 'Late', annulled: 'Annulled' };

function Table({ results, className = '' }: { results: Placed[]; className?: string }) {
  return (
    <table className={`t-footnote w-full text-left ${className}`}>
      <caption className="sr-only">Every result, oldest first</caption>
      <thead>
        <tr className="border-b border-line text-ink-3">
          <th className="py-2 pr-3 font-semibold">Day</th>
          <th className="py-2 pr-3 font-semibold">Exam</th>
          <th className="hidden py-2 pr-3 font-semibold sm:table-cell">Group</th>
          <th className="py-2 text-right font-semibold">Result</th>
        </tr>
      </thead>
      <tbody>
        {results.map((r, i) => (
          <tr key={i} className="border-b border-line last:border-b-0">
            <td className="whitespace-nowrap py-2 pr-3 text-ink-2">{dayMonth(r.date)}</td>
            <td className="py-2 pr-3 text-ink">{r.title || KIND_LABEL[r.kind]}</td>
            <td className="hidden max-w-[220px] truncate py-2 pr-3 text-ink-2 sm:table-cell">{r.group}</td>
            <td className="tabular whitespace-nowrap py-2 text-right font-semibold text-ink">{wasSat(r) ? pct(r.percent) : STATUS[r.status]}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** "Every result": the timeline, its legend and a table view. */
export function ResultsChart({ results, average }: { results: Placed[]; average: number | null }) {
  const [view, setView] = useState<'chart' | 'table'>('chart');
  const kinds = (['monthly', 'midterm', 'final'] as const).filter((k) => results.some((r) => r.kind === k));
  return (
    <Card as="section" className="gr-rise p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="t-headline text-ink">Every result</h2>
          <p className="t-footnote mt-0.5 text-ink-2">Each exam that counts in a course, by day.</p>
        </div>
        <Segmented
          label="Show as"
          value={view}
          onChange={setView}
          options={[
            { value: 'chart', label: 'Chart' },
            { value: 'table', label: 'Table' },
          ]}
        />
      </div>
      {view === 'chart' ? (
        <>
          <ul className="t-caption mt-3 flex flex-wrap gap-x-4 gap-y-1 font-semibold text-ink-2" aria-label="Legend">
            {kinds.map((k) => (
              <li key={k} className="inline-flex items-center gap-1.5">
                <span className="size-2.5 rounded-full" style={{ background: KIND_COLOR[k] }} aria-hidden="true" />
                {KIND_LABEL[k]}
              </li>
            ))}
            {average !== null && (
              <li className="inline-flex items-center gap-1.5">
                <span className="w-4 border-t-[1.5px] border-dashed border-ink-3" aria-hidden="true" />
                Average {pct(Math.round(average * 10) / 10)}
              </li>
            )}
            {results.some((r) => !wasSat(r)) && (
              <li className="inline-flex items-center gap-1.5">
                <span className="size-2.5 rounded-full border-2 border-dashed border-ink-3" aria-hidden="true" />
                Missed, counts 0
              </li>
            )}
          </ul>
          <div className="mt-2">
            <Timeline results={results} average={average} />
          </div>
          <Table results={results} className="sr-only" />
        </>
      ) : (
        <div className="mt-3">
          <Table results={results} />
        </div>
      )}
    </Card>
  );
}
