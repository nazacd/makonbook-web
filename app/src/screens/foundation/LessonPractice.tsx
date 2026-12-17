import { BookOpenCheck, CalendarClock, CheckCircle2, ClipboardCheck, Dumbbell, Flame, NotebookPen, Plus, RotateCcw, Sparkles, type LucideIcon } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router';

import { ApiError } from '@/api/client';
import { describeError } from '@/api/errors';
import { useStartAttempt, type LessonDetail, type PracticeKind, type PracticeStatus } from '@/api/foundation';
import { dueLong } from '@/components/assignments/format';
import { Spinner } from '@/components/Button';
import { Section } from '@/components/lesson/Parts';
import { Pill, Progress } from '@/components/ui';
import { useNow } from '@/lib/clock';

// A lesson's Practice part (spec 41.8): warm-up, class work, the level
// check, the homework (core and extra), and more practice after a level
// check with wrong answers. Each says where the student stands (not
// started, x of y done, done with the score, the level check's best and
// whether it is passed) and its due date, and starts or goes on with it.
// The lesson is done when the level check is passed and the core homework
// is finished (the owner's answer 2).

type Row = { kind: PracticeKind; icon: LucideIcon; title: string; detail: string; n: number };

export function LessonPractice({ d }: { d: LessonDetail }) {
  const p = d.lesson.practice;
  const pass = Math.round(p.level_check.pass * 100);
  const progress = d.progress;
  const now = useNow();
  const navigate = useNavigate();
  const start = useStartAttempt();
  const [startedKind, setStartedKind] = useState<PracticeKind | null>(null);
  const open = (id: string) => void navigate(`/foundation/attempts/${id}`);
  const begin = (kind: PracticeKind) => {
    setStartedKind(kind);
    start.mutate({ kind, place: d.lesson.id }, { onSuccess: (a) => open(a.id) });
  };
  const lc = progress?.level_check;
  const core = progress?.homework_core;
  const status = (k: PracticeKind): PracticeStatus | undefined => progress?.practice[k];
  const lastLevelCheck = [...(d.attempts ?? [])].reverse().find((x) => x.kind === 'level_check' && x.finished_at);
  const moreOffered = !!lastLevelCheck && lastLevelCheck.correct != null && lastLevelCheck.total != null && lastLevelCheck.correct < lastLevelCheck.total;

  const rows: Row[] = [
    { kind: 'warm_up' as const, icon: Flame, title: 'Warm-up', detail: `${p.warm_up.length} questions from earlier lessons`, n: p.warm_up.length },
    { kind: 'classwork' as const, icon: Dumbbell, title: 'Class work', detail: `${p.classwork.length} exercises, from easy to hard`, n: p.classwork.length },
    { kind: 'level_check' as const, icon: ClipboardCheck, title: 'Level check', detail: `${p.level_check.items.length} questions, ${pass}% to pass`, n: p.level_check.items.length },
    { kind: 'homework_core' as const, icon: BookOpenCheck, title: 'Homework', detail: `${p.homework_core.length} exercises`, n: p.homework_core.length },
    { kind: 'homework_extra' as const, icon: Plus, title: 'Extra homework', detail: `${p.homework_extra.length} harder exercises, if you want more`, n: p.homework_extra.length },
  ].filter((r) => r.n > 0);
  if (moreOffered || status('extra_practice')) rows.splice(rows.findIndex((r) => r.kind === 'level_check') + 1, 0, { kind: 'extra_practice', icon: Sparkles, title: 'More practice', detail: 'Exercises like the ones you missed in the level check', n: 1 });

  const done = d.state === 'done';
  const due = progress?.homework_due_at;
  const startError = start.error ? (start.error instanceof ApiError && start.error.code === 'no_extra_practice' ? 'There are no more exercises like these right now. Go back to the steps, then try the level check again.' : describeError(start.error)) : null;

  return (
    <Section icon={NotebookPen} eyebrow="Practice" title="Practise what you learnt">
      {done ? (
        <div className="mb-4 flex items-start gap-3 rounded-control bg-good-tint px-4 py-3">
          <CheckCircle2 size={20} className="mt-0.5 shrink-0 text-good" aria-hidden="true" />
          <p className="t-subhead text-ink">
            <b>Lesson done.</b> You passed the level check and finished the homework. The extra parts are still here to practise.
          </p>
        </div>
      ) : (
        progress && (
          <div className="mb-4 flex flex-col gap-2.5 rounded-control bg-surface-2 px-4 py-3">
            <p className="t-subhead text-ink">The lesson is done when you pass the level check ({pass}%) and finish the homework.</p>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <p className="t-footnote flex justify-between text-ink-2">
                  <span>Level check</span>
                  <span className="tabular">{lc?.passed ? 'Passed' : lc?.best != null ? `Best ${lc.best}%` : 'Not taken'}</span>
                </p>
                <Progress className="mt-1" value={(lc?.best ?? 0) / 100} tone={lc?.passed ? 'good' : 'watch'} />
              </div>
              <div>
                <p className="t-footnote flex justify-between text-ink-2">
                  <span>Homework</span>
                  <span className="tabular">
                    {core?.final ?? 0} of {core?.total ?? p.homework_core.length} done
                  </span>
                </p>
                <Progress className="mt-1" value={core?.total ? core.final / core.total : 0} tone={core && core.total && core.final >= core.total ? 'good' : 'primary'} />
              </div>
            </div>
          </div>
        )
      )}
      <ul className="flex flex-col gap-2.5">
        {rows.map((r) => {
          const st = status(r.kind);
          const isLevel = r.kind === 'level_check';
          const pending = start.isPending && startedKind === r.kind;
          const pill = isLevel
            ? lc?.passed
              ? { tone: 'good' as const, text: `Passed, best ${lc.best}%` }
              : st?.status === 'in_progress'
                ? { tone: 'primary' as const, text: 'Started' }
                : lc?.best != null
                  ? { tone: 'watch' as const, text: `Best ${lc.best}%, not passed yet` }
                  : { tone: 'neutral' as const, text: 'Not started' }
            : !st || st.status === 'new'
              ? { tone: 'neutral' as const, text: 'Not started' }
              : st.status === 'in_progress'
                ? { tone: 'primary' as const, text: `${st.final} of ${st.total} done` }
                : { tone: 'good' as const, text: st.correct != null ? `Done, ${st.correct} of ${st.total} right` : 'Done' };
          const overdue = r.kind === 'homework_core' && due && Date.parse(due) < now && !(core && core.final >= core.total);
          return (
            <li key={r.kind} className="flex flex-wrap items-center gap-x-3 gap-y-2.5 rounded-control border border-line p-3.5">
              <span className={`flex size-9 shrink-0 items-center justify-center rounded-[10px] ${pill.tone === 'good' ? 'bg-good-tint text-good' : 'bg-surface-2 text-ink-2'}`}>
                <r.icon size={18} aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1 basis-40">
                <span className="t-headline block text-ink">{r.title}</span>
                <span className="t-footnote block text-ink-2">{r.detail}</span>
                {r.kind === 'homework_core' && due && (
                  <span className={`t-footnote mt-0.5 flex items-center gap-1 ${overdue ? 'font-bold text-bad' : 'text-ink-2'}`}>
                    <CalendarClock size={13} aria-hidden="true" /> Due {dueLong(due)}
                    {overdue ? ', late' : ''}
                  </span>
                )}
                {isLevel && lc && lc.tries > 0 && <span className="t-footnote block text-ink-3">{lc.tries === 1 ? '1 try' : `${lc.tries} tries`}</span>}
              </span>
              <span className="flex w-full flex-wrap items-center justify-end gap-2 sm:w-auto">
                <Pill tone={pill.tone}>{pill.text}</Pill>
                {st?.status === 'done' && st.attempt_id && (
                  <button type="button" onClick={() => open(st.attempt_id!)} className="t-subhead inline-flex h-9 items-center rounded-full px-3 font-bold text-accent hover:bg-accent-tint">
                    {isLevel ? 'See the result' : 'See answers'}
                  </button>
                )}
                {st?.status === 'in_progress' && st.attempt_id ? (
                  <button type="button" onClick={() => open(st.attempt_id!)} className="lift inline-flex h-9 items-center rounded-full bg-primary px-4 text-[13.5px] font-bold text-on-primary hover:bg-primary-hover">
                    Continue
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => begin(r.kind)}
                    disabled={start.isPending}
                    className={`inline-flex h-9 items-center gap-1.5 rounded-full px-4 text-[13.5px] font-bold disabled:opacity-60 ${st?.status === 'done' ? 'border border-line-strong bg-surface text-ink hover:bg-surface-2' : 'lift bg-primary text-on-primary hover:bg-primary-hover'}`}>
                    {pending && <Spinner className="size-3.5" />}
                    {st?.status === 'done' ? (
                      <>
                        <RotateCcw size={14} aria-hidden="true" /> {isLevel ? 'Try again' : 'Again'}
                      </>
                    ) : (
                      'Start'
                    )}
                  </button>
                )}
              </span>
              {startError && startedKind === r.kind && (
                <p role="alert" className="t-footnote w-full rounded-control bg-watch-tint px-3 py-2 text-ink">
                  {startError}
                </p>
              )}
            </li>
          );
        })}
      </ul>
      <p className="t-footnote mt-3 text-ink-3">Warm-up, class work and homework are checked one by one: two tries for each exercise. The level check is marked when you hand it in; a wrong answer takes you back to its step.</p>
    </Section>
  );
}
