import { ChevronDown } from 'lucide-react';
import { useState, type CSSProperties } from 'react';

import { KIND_LABEL, PARTS, type CourseResult, type GradePart, type MyCourse, type MyGrades, type PartKey } from '@/api/termExams';
import { useCountUp } from '@/components/termExams/GradesHero';
import { KIND_ART, KIND_COLOR, PART_COLOR, dayMonth, pct, toneOf, type Tone } from '@/components/termExams/grades';
import { Pill } from '@/components/ui';
import { formatDate } from '@/lib/schedule';

// The course grade (spec 40): a group's course runs to its next final, and
// its grade is made from four parts with the weights the examiners set. The
// API works every figure out; these lay them out: the grade as a ring, the
// parts as one bar where each part has its share and fills it by its result,
// and the results under them.

const STROKE: Record<Tone, string> = { good: 'var(--color-fill-good)', primary: 'var(--color-primary)', watch: 'var(--color-fill-watch)' };
const LETTER: Record<Tone, string> = { good: 'bg-good-tint text-good', primary: 'bg-accent-tint text-accent', watch: 'bg-watch-tint text-watch' };
const one = (n: number) => String(Math.round(n * 10) / 10);

/** "Since 26 Nov, no final yet" or "26 Nov to 25 Jan". */
export function courseSpan(c: MyCourse['course']): string {
  if (!c.to) return c.from ? `Since ${dayMonth(c.from)}, no final yet` : 'No final yet';
  return c.from ? `${dayMonth(c.from)} to ${dayMonth(c.to)}` : `To ${dayMonth(c.to)}`;
}

/** The grade as a ring that sweeps round: the percent inside as a bare number, the letter and its points beside. */
function GradeRing({ grade }: { grade: MyCourse['grade'] }) {
  const r = 60;
  const around = 2 * Math.PI * r;
  const tone = grade ? toneOf(grade.percent) : 'primary';
  const shown = useCountUp(grade?.percent ?? 0, 1100);
  return (
    <div className="flex items-center gap-5">
      <div className="relative size-[148px] shrink-0" role="img" aria-label={grade ? `Course grade ${pct(grade.percent)}` : 'No course grade yet'}>
        <svg viewBox="0 0 148 148" className="size-full -rotate-90" aria-hidden="true">
          <circle cx="74" cy="74" r={r} fill="none" stroke="var(--color-track)" strokeWidth="12" />
          {grade && (
            <circle
              cx="74"
              cy="74"
              r={r}
              fill="none"
              stroke={STROKE[tone]}
              strokeWidth="12"
              strokeLinecap="round"
              strokeDasharray={around}
              strokeDashoffset={around * (1 - Math.min(100, grade.percent) / 100)}
              className="gr-sweep"
              style={{ '--around': around } as CSSProperties}
            />
          )}
        </svg>
        <span className="absolute inset-0 flex flex-col items-center justify-center" aria-hidden="true">
          <span className="t-number text-[34px] leading-none text-ink">{grade ? shown.toFixed(grade.percent % 1 ? 1 : 0) : '–'}</span>
          <span className="t-caption mt-1 font-semibold text-ink-3">{grade ? 'course grade' : 'no grade yet'}</span>
        </span>
      </div>
      {grade ? (
        <div>
          <span className={`t-number inline-flex h-14 min-w-14 items-center justify-center rounded-[16px] px-3 text-[30px] ${LETTER[tone]}`}>{grade.letter}</span>
          <p className="t-footnote mt-2 text-ink-2">
            <span className="t-number text-[15px] text-ink">{grade.points.toFixed(1)}</span> grade points
          </p>
        </div>
      ) : (
        <p className="t-footnote max-w-[180px] text-ink-2">Your teachers’ ratings and your exams’ results make it.</p>
      )}
    </div>
  );
}

/** How the grade is made: each part that counts has its share of one bar and fills it by its result. */
function GradeMix({ c, weights }: { c: MyCourse; weights: MyGrades['weights'] }) {
  const [hover, setHover] = useState<PartKey | null>(null);
  const there = PARTS.filter((p) => c.parts[p.key]);
  const byHand = new Set(c.results.filter((r) => r.status === 'by_hand').map((r) => r.kind));
  const shown = hover ? c.parts[hover] : null;
  return (
    <div className="min-w-0">
      <p className="t-footnote font-semibold text-ink-2">How your grade is made</p>
      {there.length > 0 ? (
        <div className="relative mt-2">
          <div className="flex h-4 gap-[2px] overflow-hidden rounded-[5px]" role="img" aria-label={there.map((p) => `${p.label} ${pct(c.parts[p.key]!.percent)}, counts ${pct(c.parts[p.key]!.weight)}`).join('; ')}>
            {there.map((p, i) => {
              const part = c.parts[p.key]!;
              return (
                <span
                  key={p.key}
                  className="relative h-full cursor-default"
                  style={{ flexBasis: `${part.weight}%`, flexGrow: 0, flexShrink: 1, minWidth: 6, background: `color-mix(in srgb, ${PART_COLOR[p.key]} 18%, transparent)` }}
                  onMouseEnter={() => setHover(p.key)}
                  onMouseLeave={() => setHover(null)}
                  onClick={() => setHover(hover === p.key ? null : p.key)}>
                  <span className="gr-grow absolute inset-y-0 left-0" style={{ width: `${Math.min(100, part.percent)}%`, background: PART_COLOR[p.key], '--delay': `${250 + i * 120}ms` } as CSSProperties} />
                </span>
              );
            })}
          </div>
          {hover && shown && (
            <div role="tooltip" className="t-caption pointer-events-none absolute left-0 top-full z-10 mt-2 w-64 rounded-control border border-line bg-surface p-2.5 text-ink-2 shadow-lg">
              <p className="font-bold text-ink">
                {PARTS.find((p) => p.key === hover)!.label}: {pct(shown.percent)}
              </p>
              <p className="mt-0.5">
                It counts {pct(shown.weight)}, so it gives {one((shown.weight * shown.percent) / 100)} of your {c.grade ? pct(c.grade.percent) : 'grade'}.
              </p>
            </div>
          )}
        </div>
      ) : (
        <div className="mt-2 h-4 rounded-[5px] border border-dashed border-line" />
      )}
      <ul className="mt-4 grid gap-x-6 gap-y-3 sm:grid-cols-2">
        {PARTS.map((p) => {
          const part = c.parts[p.key];
          const note = p.key === 'rating' ? (part ? `${part.count} ${part.count === 1 ? 'rating' : 'ratings'}` : undefined) : byHand.has(p.key) ? 'one entered by the office' : undefined;
          return <PartRow key={p.key} k={p.key} label={p.label} part={part} weight={weights[p.key]} note={note} />;
        })}
      </ul>
    </div>
  );
}

/** One part beside its colour: its percent, and what it counts for. */
function PartRow({ k, label, part, weight, note }: { k: PartKey; label: string; part: GradePart | null; weight: number; note?: string }) {
  return (
    <li className="flex gap-2.5">
      <span
        className={`mt-[5px] size-3 shrink-0 rounded-[4px] ${part ? '' : 'border-2 border-dashed'}`}
        style={part ? { background: PART_COLOR[k] } : { borderColor: PART_COLOR[k] }}
        aria-hidden="true"
      />
      <span className="min-w-0 flex-1">
        <span className="flex items-baseline justify-between gap-3">
          <span className="t-subhead font-semibold text-ink">{label}</span>
          <span className={`t-number text-[17px] ${part ? 'text-ink' : 'text-ink-3'}`}>{part ? pct(part.percent) : 'Not yet'}</span>
        </span>
        <span className="t-caption block font-medium text-ink-3">
          {part ? `Counts ${pct(part.weight)}, gives ${one((part.weight * part.percent) / 100)}${note ? `, ${note}` : ''}` : weight > 0 ? `Will count ${pct(weight)} once there is one` : 'Doesn’t count'}
        </span>
      </span>
    </li>
  );
}

const MISSED: Partial<Record<CourseResult['status'], string>> = { absent: 'Absent', late: 'Late', annulled: 'Annulled' };

/** A result that counts, or a paper missed that counts 0 for now. */
function ResultRow({ r, i }: { r: CourseResult; i: number }) {
  const missed = MISSED[r.status];
  return (
    <li className="flex items-center gap-3 py-2.5">
      <img src={KIND_ART[r.kind]} alt="" className={`size-9 shrink-0 object-contain ${missed || r.dropped ? 'opacity-50 grayscale' : ''}`} />
      <span className="min-w-0 flex-1">
        <span className="t-subhead block truncate font-semibold text-ink">{r.title || KIND_LABEL[r.kind]}</span>
        <span className="t-caption block font-medium text-ink-2">
          {formatDate(r.date)}
          {r.status === 'by_hand' ? ', entered by the office' : ''}
          {missed ? ', counts 0 until a retake' : ''}
          {r.dropped ? ', your lowest monthly exam: left out' : ''}
        </span>
      </span>
      {missed ? (
        <Pill tone="bad">{missed}</Pill>
      ) : (
        <>
          <span className="hidden h-1.5 w-24 shrink-0 overflow-hidden rounded-full bg-track sm:block" aria-hidden="true">
            <span className="gr-grow block h-full rounded-full" style={{ width: `${Math.min(100, r.percent)}%`, background: r.dropped ? 'var(--color-ink-3)' : KIND_COLOR[r.kind], '--delay': `${300 + i * 80}ms` } as CSSProperties} />
          </span>
          <span className={`w-[64px] shrink-0 text-right ${r.dropped ? 'text-ink-3 line-through' : ''}`}>
            <span className="t-number text-[17px]">{pct(r.percent)}</span>
            {r.score !== null && r.maximum !== null && <span className="t-caption block font-medium text-ink-3">{`${r.score} of ${r.maximum}`}</span>}
          </span>
        </>
      )}
    </li>
  );
}

/** The grade, its four parts and the results under them. */
function CourseBody({ c, weights }: { c: MyCourse; weights: MyGrades['weights'] }) {
  return (
    <>
      <div className="mt-5 grid items-center gap-x-10 gap-y-6 md:grid-cols-[auto_1fr]">
        <GradeRing grade={c.grade} />
        <GradeMix c={c} weights={weights} />
      </div>
      {c.results.length > 0 && (
        <>
          <p className="t-footnote mt-6 font-semibold text-ink-2">Results in this course</p>
          <ul className="mt-1 divide-y divide-line">
            {c.results.map((r, i) => (
              <ResultRow key={`${r.exam_id ?? 'hand'}:${r.kind}:${r.date}`} r={r} i={i} />
            ))}
          </ul>
        </>
      )}
    </>
  );
}

/** The course a student is in now, in full. */
export function CourseCard({ c, weights, delay = 0 }: { c: MyCourse; weights: MyGrades['weights']; delay?: number }) {
  const tone = c.grade ? toneOf(c.grade.percent) : 'primary';
  return (
    <article
      className="gr-rise mb-snowrim relative overflow-hidden rounded-card border border-line bg-surface p-5"
      style={{ '--delay': `${delay}ms`, backgroundImage: `radial-gradient(90% 70% at 100% 0%, color-mix(in srgb, ${STROKE[tone]} 9%, transparent), transparent 65%)` } as CSSProperties}>
      <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
        <div className="min-w-0">
          <p className="t-micro truncate text-accent">{c.group.name}</p>
          <h3 className="t-title3 mt-0.5 text-ink">{courseSpan(c.course)}</h3>
        </div>
        {c.course.so_far && <Pill tone="info">So far</Pill>}
      </div>
      <CourseBody c={c} weights={weights} />
    </article>
  );
}

/** A small ring with the letter inside, for a folded course. */
function MiniRing({ grade }: { grade: NonNullable<MyCourse['grade']> }) {
  const r = 16;
  const around = 2 * Math.PI * r;
  const tone = toneOf(grade.percent);
  return (
    <span className="relative size-10 shrink-0">
      <svg viewBox="0 0 40 40" className="size-full -rotate-90" aria-hidden="true">
        <circle cx="20" cy="20" r={r} fill="none" stroke="var(--color-track)" strokeWidth="4" />
        <circle cx="20" cy="20" r={r} fill="none" stroke={STROKE[tone]} strokeWidth="4" strokeLinecap="round" strokeDasharray={`${(Math.min(100, grade.percent) / 100) * around} ${around}`} />
      </svg>
      <span className="t-number absolute inset-0 flex items-center justify-center text-[13px] text-ink">{grade.letter}</span>
    </span>
  );
}

/** A course that has ended, folded to its grade; opened, in full. */
export function EarlierCourse({ c, weights }: { c: MyCourse; weights: MyGrades['weights'] }) {
  return (
    <details className="group border-b border-line last:border-b-0">
      <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-3.5 transition-colors hover:bg-surface-2 [&::-webkit-details-marker]:hidden">
        {c.grade ? <MiniRing grade={c.grade} /> : <span className="size-10 shrink-0 rounded-full border-4 border-track" aria-hidden="true" />}
        <span className="min-w-0 flex-1">
          <span className="t-subhead block truncate font-semibold text-ink">{c.group.name}</span>
          <span className="t-footnote block text-ink-2">
            {courseSpan(c.course)}
            {c.course.so_far ? ', results still coming' : ''}
          </span>
        </span>
        {c.grade ? <span className="t-number text-[17px] text-ink">{pct(c.grade.percent)}</span> : <span className="t-footnote text-ink-3">No grade</span>}
        <ChevronDown size={17} className="shrink-0 text-ink-3 transition-transform group-open:rotate-180" aria-hidden="true" />
      </summary>
      <div className="px-4 pb-5">
        <CourseBody c={c} weights={weights} />
      </div>
    </details>
  );
}

/** How the grade is made, in words, with the weights the examiners set. */
export function weightsText(w: MyGrades['weights']): string {
  return `A course runs to your group’s next final. Its grade counts your teachers’ ratings for ${w.rating}%, monthly exams for ${w.monthly}%, the mid-term for ${w.midterm}% and the final for ${w.final}%. A part with nothing in it yet is left out, and the others count for more.`;
}

/** The weights as one bar of four colours, with the words under it. */
export function GradeRecipe({ weights }: { weights: MyGrades['weights'] }) {
  const parts = PARTS.filter((p) => weights[p.key] > 0);
  return (
    <section aria-labelledby="recipe" className="rounded-card border border-line bg-surface p-5">
      <h2 id="recipe" className="t-headline text-ink">
        How a course grade is made
      </h2>
      <div className="mt-3 flex h-3 gap-[2px] overflow-hidden rounded-[4px]" aria-hidden="true">
        {parts.map((p, i) => (
          <span key={p.key} className="gr-grow h-full" style={{ flexBasis: `${weights[p.key]}%`, background: PART_COLOR[p.key], '--delay': `${i * 90}ms` } as CSSProperties} />
        ))}
      </div>
      <ul className="t-footnote mt-3 grid gap-x-4 gap-y-1.5 sm:grid-cols-4">
        {parts.map((p) => (
          <li key={p.key} className="flex items-center gap-2 text-ink-2">
            <span className="size-2.5 shrink-0 rounded-[3px]" style={{ background: PART_COLOR[p.key] }} aria-hidden="true" />
            <span className="truncate">{p.label}</span>
            <span className="tabular ml-auto font-bold text-ink sm:ml-0">{weights[p.key]}%</span>
          </li>
        ))}
      </ul>
      <p className="t-footnote mt-3 text-ink-3">{weightsText(weights)}</p>
    </section>
  );
}
