import { ChevronDown } from 'lucide-react';

import { KIND_LABEL, PARTS, type CourseResult, type GradePart, type MyCourse, type MyGrades } from '@/api/termExams';
import { Card, Pill, Progress } from '@/components/ui';
import { formatDate } from '@/lib/schedule';

// The course grade (spec 40): a group's course runs to its next final, and
// its grade is made from four parts with the weights the examiners set. The
// API works every figure out; these only lay them out.

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "26 Nov". */
const day = (iso: string) => `${Number(iso.slice(8, 10))} ${MONTHS[Number(iso.slice(5, 7)) - 1]}`;

const pct = (n: number) => `${Number.isInteger(n) ? n : n.toFixed(1)}%`;

type Tone = 'good' | 'primary' | 'watch';
const toneOf = (percent: number): Tone => (percent >= 80 ? 'good' : percent >= 65 ? 'primary' : 'watch');
const STROKE: Record<Tone, string> = { good: 'var(--color-fill-good)', primary: 'var(--color-primary)', watch: 'var(--color-fill-watch)' };
const LETTER: Record<Tone, string> = { good: 'bg-good-tint text-good', primary: 'bg-accent-tint text-accent', watch: 'bg-watch-tint text-watch' };

/** "Since 26 Nov, no final yet" or "26 Nov to 25 Jan". */
export function courseSpan(c: MyCourse['course']): string {
  if (!c.to) return c.from ? `Since ${day(c.from)}, no final yet` : 'No final yet';
  return c.from ? `${day(c.from)} to ${day(c.to)}` : `To ${day(c.to)}`;
}

/** The grade as a ring: the percent inside, the letter and its points beside. */
function GradeRing({ grade }: { grade: MyCourse['grade'] }) {
  const r = 46;
  const around = 2 * Math.PI * r;
  const tone = grade ? toneOf(grade.percent) : 'primary';
  return (
    <div className="flex items-center gap-4">
      <div className="relative size-[112px] shrink-0">
        <svg viewBox="0 0 112 112" className="size-full -rotate-90" aria-hidden="true">
          <circle cx="56" cy="56" r={r} fill="none" stroke="var(--color-track)" strokeWidth="10" />
          {grade && (
            <circle
              cx="56"
              cy="56"
              r={r}
              fill="none"
              stroke={STROKE[tone]}
              strokeWidth="10"
              strokeLinecap="round"
              strokeDasharray={`${(Math.min(100, grade.percent) / 100) * around} ${around}`}
              className="transition-[stroke-dasharray] duration-700"
            />
          )}
        </svg>
        <span className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="t-number text-[25px] leading-none text-ink">{grade ? pct(grade.percent) : '–'}</span>
          {!grade && <span className="t-caption mt-1 font-semibold text-ink-3">no grade</span>}
        </span>
      </div>
      {grade ? (
        <div>
          <span className={`t-number inline-flex h-11 min-w-11 items-center justify-center rounded-[12px] px-2.5 text-[24px] ${LETTER[tone]}`}>{grade.letter}</span>
          <p className="t-footnote mt-1.5 text-ink-2">{grade.points.toFixed(1)} grade points</p>
        </div>
      ) : (
        <p className="t-footnote max-w-[180px] text-ink-2">Your teachers’ ratings and your exams’ results make it.</p>
      )}
    </div>
  );
}

/** One part: its percent as a bar, and what it counts for. */
function PartRow({ label, part, weight, note }: { label: string; part: GradePart | null; weight: number; note?: string }) {
  return (
    <li>
      <div className="flex items-baseline justify-between gap-3">
        <span className="t-subhead font-semibold text-ink">{label}</span>
        <span className={`t-number text-[17px] ${part ? 'text-ink' : 'text-ink-3'}`}>{part ? pct(part.percent) : 'Not yet'}</span>
      </div>
      {part ? <Progress value={part.percent / 100} tone={toneOf(part.percent)} className="mt-1.5" /> : <div className="mt-1.5 h-1.5 rounded-full border border-dashed border-line" />}
      <p className="t-caption mt-1 font-medium text-ink-3">
        {part ? `Counts ${pct(part.weight)}${note ? `, ${note}` : ''}` : weight > 0 ? `Will count ${pct(weight)} once there is one` : 'Doesn’t count'}
      </p>
    </li>
  );
}

const MISSED: Partial<Record<CourseResult['status'], string>> = { absent: 'Absent', late: 'Late', annulled: 'Annulled' };

/** A result that counts, or a paper missed that counts 0 for now. */
function ResultRow({ r }: { r: CourseResult }) {
  const missed = MISSED[r.status];
  return (
    <li className="flex items-center gap-3 py-2.5">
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
        <span className={`shrink-0 text-right ${r.dropped ? 'text-ink-3 line-through' : ''}`}>
          <span className="t-number text-[17px]">{pct(r.percent)}</span>
          {r.score !== null && r.maximum !== null && <span className="t-caption block font-medium text-ink-3">{`${r.score} of ${r.maximum}`}</span>}
        </span>
      )}
    </li>
  );
}

/** The grade, its four parts and the results under them. */
function CourseBody({ c, weights }: { c: MyCourse; weights: MyGrades['weights'] }) {
  const byHand = new Set(c.results.filter((r) => r.status === 'by_hand').map((r) => r.kind));
  return (
    <>
      <div className="mt-4 grid items-center gap-x-8 gap-y-5 md:grid-cols-[auto_1fr]">
        <GradeRing grade={c.grade} />
        <ul className="grid gap-x-6 gap-y-3.5 sm:grid-cols-2">
          {PARTS.map((p) => {
            const part = c.parts[p.key];
            const note = p.key === 'rating' ? (part ? `${part.count} ${part.count === 1 ? 'rating' : 'ratings'}` : undefined) : byHand.has(p.key) ? 'one entered by the office' : undefined;
            return <PartRow key={p.key} label={p.label} part={part} weight={weights[p.key]} note={note} />;
          })}
        </ul>
      </div>
      {c.results.length > 0 && (
        <ul className="mt-4 divide-y divide-line border-t border-line">
          {c.results.map((r) => (
            <ResultRow key={`${r.exam_id ?? 'hand'}:${r.kind}:${r.date}`} r={r} />
          ))}
        </ul>
      )}
    </>
  );
}

/** The course a student is in now, in full. */
export function CourseCard({ c, weights }: { c: MyCourse; weights: MyGrades['weights'] }) {
  return (
    <Card as="article">
      <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
        <div className="min-w-0">
          <p className="t-micro truncate text-accent">{c.group.name}</p>
          <h3 className="t-title3 mt-0.5 text-ink">{courseSpan(c.course)}</h3>
        </div>
        {c.course.so_far && <Pill tone="info">So far</Pill>}
      </div>
      <CourseBody c={c} weights={weights} />
    </Card>
  );
}

/** A course that has ended, folded to its grade; opened, in full. */
export function EarlierCourse({ c, weights }: { c: MyCourse; weights: MyGrades['weights'] }) {
  const tone = c.grade ? toneOf(c.grade.percent) : 'primary';
  return (
    <details className="group border-b border-line last:border-b-0">
      <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-3.5 transition-colors hover:bg-surface-2 [&::-webkit-details-marker]:hidden">
        <span className="min-w-0 flex-1">
          <span className="t-subhead block truncate font-semibold text-ink">{c.group.name}</span>
          <span className="t-footnote block text-ink-2">
            {courseSpan(c.course)}
            {c.course.so_far ? ', results still coming' : ''}
          </span>
        </span>
        {c.grade ? (
          <span className="flex shrink-0 items-center gap-2">
            <span className="t-number text-[17px] text-ink">{pct(c.grade.percent)}</span>
            <span className={`t-number inline-flex h-7 min-w-7 items-center justify-center rounded-[8px] px-1.5 text-[14px] ${LETTER[tone]}`}>{c.grade.letter}</span>
          </span>
        ) : (
          <span className="t-footnote text-ink-3">No grade</span>
        )}
        <ChevronDown size={17} className="shrink-0 text-ink-3 transition-transform group-open:rotate-180" aria-hidden="true" />
      </summary>
      <div className="px-4 pb-4">
        <CourseBody c={c} weights={weights} />
      </div>
    </details>
  );
}

/** How the grade is made, in words, with the weights the examiners set. */
export function weightsText(w: MyGrades['weights']): string {
  return `A course runs to your group’s next final. Its grade counts your teachers’ ratings for ${w.rating}%, monthly exams for ${w.monthly}%, the mid-term for ${w.midterm}% and the final for ${w.final}%. A part with nothing in it yet is left out, and the others count for more.`;
}
