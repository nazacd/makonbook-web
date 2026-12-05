import { CalendarClock, CheckCircle2, Clock, Lock, Quote, RotateCcw } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';

import type { AssignmentKind, StudentAssignment } from '@/api/assignments';
import { SECTION_LABEL } from '@/components/practice/results/format';
import { Skeleton } from '@/components/States';
import { useNow } from '@/lib/clock';
import { parseClassName } from '@/lib/groups';
import { testName } from '@/lib/practice/run';

import { dueLong, dueRelative, dueShort, KIND_COLOR, tabOf } from './format';

// An assignment as a card. The kind leads (its colour, its word and its
// picture: SATMAKON's own, in public/covers), then the title and what it
// covers, the teacher's note if there is one, and one line that says where
// it stands (due when, overdue, opens when, finished) beside its size or
// result. A finished one shows its first result, which is what the teacher
// sees; trying again is practice.

const PRIMARY = 'lift flex h-10 flex-1 items-center justify-center gap-2 rounded-control bg-primary px-4 text-[14px] font-bold text-on-primary hover:bg-primary-hover disabled:opacity-60';
const OUTLINE = 'flex h-10 flex-1 items-center justify-center gap-2 rounded-control border border-line bg-surface px-4 text-[14px] font-bold text-ink transition-colors duration-150 hover:border-accent hover:text-accent disabled:opacity-60';

const KIND_WORD: Record<AssignmentKind, string> = { homework: 'Homework', level_check: 'Level check', exam: 'Exam' };
const KIND_ART: Record<AssignmentKind, string> = { homework: '/covers/homework.webp', level_check: '/covers/level_check.webp', exam: '/covers/exam.webp' };

/** Where an exam starts: the mock test with the assigned sections chosen. */
export const examPath = (a: StudentAssignment) => `/practice/test/${encodeURIComponent(a.test!.code)}?sections=${a.test!.sections.join(',')}`;

export function AssignmentCard({ a, index, onStart, starting }: { a: StudentAssignment; index: number; onStart: () => void; starting: boolean }) {
  const tab = tabOf(a);
  const m = a.mine;
  const exam = a.kind === 'exam';
  const closed = a.status === 'closed';
  const now = useNow();
  // Scheduled: shown locked until it opens (the clock opens it here without a refetch).
  const locked = a.status === 'scheduled' && Date.parse(a.opens_at) > now;
  const overdue = a.status === 'overdue' && tab !== 'passed';
  const color = KIND_COLOR[a.kind];
  const group = parseClassName(a.group_name).title;
  const covers = exam
    ? [a.test!.sections.map((s) => SECTION_LABEL[s]).join(' and '), testName(a.test!.title) !== testName(a.title) && testName(a.test!.title)].filter(Boolean).join(', ')
    : a.lesson
      ? `${a.lesson.unit_title}, ${a.subject === 'math' ? 'Math' : 'Reading & Writing'}`
      : a.subject === 'math'
        ? 'Math'
        : 'Reading & Writing';

  // Where it stands, in one line.
  const where: { icon: typeof Clock; text: ReactNode; tone: string } =
    tab === 'passed'
      ? { icon: CheckCircle2, text: <>Finished {m.finished_at ? dueShort(m.finished_at, now) : ''}{m.late && <b className="ml-1.5 font-bold text-bad">late</b>}</>, tone: 'text-ink-2' }
      : locked
        ? { icon: Clock, text: `Due ${dueLong(a.due_at)}`, tone: 'text-ink-2' }
        : closed
          ? { icon: Lock, text: 'Closed by your teacher', tone: 'text-ink-2' }
          : overdue
            ? { icon: CalendarClock, text: `Overdue, was due ${dueLong(a.due_at)}`, tone: 'text-bad font-semibold' }
            : { icon: Clock, text: <>Due {dueLong(a.due_at)} <span className="text-ink-3">({dueRelative(a.due_at, now)})</span></>, tone: 'text-ink-2' };
  const W = where.icon;

  const result =
    tab === 'passed' ? (
      exam ? (
        <Figure big={m.total_score ?? '—'} small={`of ${a.test!.sections.length * 800}`} />
      ) : (
        <Figure big={`${m.percent ?? 0}%`} small={`${m.correct ?? 0} of ${m.total ?? a.questions} right`} />
      )
    ) : (
      <Figure big={exam ? a.test!.sections.length * 2 : a.questions} small={exam ? 'modules' : a.questions === 1 ? 'question' : 'questions'} />
    );

  return (
    <article
      aria-label={`${KIND_WORD[a.kind]}: ${testName(a.title)}`}
      className={`rise relative flex flex-col overflow-hidden rounded-card border bg-surface ${overdue ? 'border-bad/40' : 'border-line'} ${locked ? 'opacity-75' : ''}`}
      style={{ animationDelay: `${Math.min(index, 8) * 40}ms` }}>
      {/* The kind's light behind its picture. */}
      <span aria-hidden="true" className="pointer-events-none absolute -right-10 -top-12 size-44 rounded-full opacity-[.14] blur-2xl" style={{ background: color }} />
      <div className="relative flex gap-3 px-4 pt-4">
        <div className="min-w-0 flex-1">
          <p className="flex min-w-0 items-center gap-2 text-[12px] font-semibold">
            <span className="shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold uppercase tracking-[0.06em]" style={{ color, background: `color-mix(in srgb, ${color} 14%, transparent)` }}>
              {KIND_WORD[a.kind]}
            </span>
            <span className="truncate text-ink-3">{group}</span>
          </p>
          <h2 className="mt-2 line-clamp-2 text-[17px] font-bold leading-[22px] tracking-[-0.01em] text-ink">{testName(a.title)}</h2>
          <p className="mt-1 truncate text-[13px] text-ink-2">{covers}</p>
        </div>
        <img src={KIND_ART[a.kind]} alt="" aria-hidden="true" loading="lazy" className="-mr-1 -mt-1 size-[76px] shrink-0 object-contain drop-shadow-[0_8px_14px_rgba(40,10,90,.18)]" />
      </div>

      {a.instructions && (
        <blockquote className="relative mx-4 mt-3 flex gap-2 rounded-control bg-surface-2 px-3 py-2.5 text-[13px] leading-[18px] text-ink-2">
          <Quote size={13} aria-hidden="true" className="mt-0.5 shrink-0 text-ink-3" />
          <span className="line-clamp-3 whitespace-pre-line">{a.instructions}</span>
        </blockquote>
      )}

      <div className="relative mt-auto px-4 pb-4 pt-3.5">
        <div className="flex items-end justify-between gap-3 border-t border-line-soft pt-3">
          <p className={`flex min-w-0 items-start gap-1.5 text-[13px] leading-[18px] ${where.tone}`}>
            <W size={14} aria-hidden="true" className="mt-0.5 shrink-0" />
            <span>{where.text}</span>
          </p>
          {result}
        </div>
        {tab === 'run' && !locked && (
          <p className="mt-2 inline-flex items-center gap-1.5 text-[12px] font-semibold text-accent">
            <span className="size-1.5 rounded-full bg-accent" /> In progress
          </p>
        )}
        {a.kind === 'level_check' && tab === 'passed' && (
          <p className={`mt-2 text-[12.5px] font-semibold ${m.passed ? 'text-good' : 'text-ink-2'}`}>{m.passed ? 'Passed. The lesson counts on your roadmap.' : '70% passes. Try again for practice.'}</p>
        )}
        {m.tries > 1 && <p className="mt-1 text-[12px] text-ink-3">Best of {m.tries} tries: {exam ? m.best : `${m.best}%`}</p>}

        <div className="mt-3 flex gap-2.5">
          {locked ? (
            <span className="flex h-10 flex-1 items-center justify-center gap-2 rounded-control bg-surface-2 text-[14px] font-bold text-ink-2">
              <Lock size={15} aria-hidden="true" /> Opens {dueLong(a.opens_at)}
            </span>
          ) : closed && tab !== 'passed' && m.status !== 'in_progress' ? (
            <span className="flex h-10 flex-1 items-center justify-center gap-2 rounded-control bg-surface-2 text-[14px] font-bold text-ink-3">
              <Lock size={15} aria-hidden="true" /> Closed
            </span>
          ) : tab === 'passed' ? (
            <>
              <Link to={exam ? `/practice/result/${m.attempt_id}` : `/assessments/${m.assessment_id}`} className={PRIMARY}>
                See results
              </Link>
              {exam ? (
                <Link to={examPath(a)} className={OUTLINE}>
                  <RotateCcw size={14} aria-hidden="true" /> Retake
                </Link>
              ) : (
                <button type="button" onClick={onStart} disabled={starting || closed} className={OUTLINE}>
                  <RotateCcw size={14} aria-hidden="true" /> {starting ? 'Preparing…' : 'Retake'}
                </button>
              )}
            </>
          ) : exam ? (
            <Link to={examPath(a)} className={PRIMARY}>
              Start
            </Link>
          ) : (
            <button type="button" onClick={onStart} disabled={starting} className={PRIMARY}>
              {starting ? 'Preparing…' : tab === 'run' ? 'Continue' : 'Start'}
            </button>
          )}
        </div>
      </div>
    </article>
  );
}

/** A figure at the card's foot: the size, or the result. */
function Figure({ big, small }: { big: ReactNode; small: string }) {
  return (
    <span className="shrink-0 text-right leading-none">
      <span className="block text-[22px] font-extrabold tracking-[-0.02em] text-ink tabular">{big}</span>
      <span className="text-[11.5px] font-semibold text-ink-3">{small}</span>
    </span>
  );
}

export function AssignmentCardSkeleton() {
  return (
    <div className="flex flex-col gap-3 rounded-card border border-line bg-surface p-4" aria-hidden="true">
      <div className="flex gap-3">
        <div className="flex flex-1 flex-col gap-2">
          <Skeleton width="40%" height={16} />
          <Skeleton width="85%" height={20} />
          <Skeleton width="60%" height={14} />
        </div>
        <Skeleton width={76} height={76} radius={16} />
      </div>
      <Skeleton height={36} radius={10} />
      <Skeleton height={40} radius={12} />
    </div>
  );
}
