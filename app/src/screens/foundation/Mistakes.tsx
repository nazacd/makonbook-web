import { ArrowLeft, ArrowRight, Check, ChevronDown, CircleCheck, Dumbbell, Lightbulb, MessageCircle, RotateCcw } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';

import { ApiError } from '@/api/client';
import { describeError } from '@/api/errors';
import { isAbsent, lessonsById, useFoundationMap, useHomework, useMakoExplains, useMakoLimit, useMistakeSolution, useNextSimilar, type FoundationItem, type Homework, type Mistake, type MistakeSolution, type Worked } from '@/api/foundation';
import { Spinner } from '@/components/Button';
import { MakoOff } from '@/components/consent/AiPermission';
import { AnswerBox, AnswerOf, Card, Lines, Problem } from '@/components/lesson/Blocks';
import { fieldsOf } from '@/components/lesson/AnswerInput';
import { ReportAnswer } from '@/components/tutor/ReportAnswer';
import { useMakoOff } from '@/components/tutor/MakoButtons';
import { MathProvider, Paras, Rich } from '@/components/lesson/Math';
import { Panda } from '@/components/mascot/Panda';
import { Notice } from '@/components/Notice';
import { EmptyState, ErrorState, Skeleton } from '@/components/States';
import { Pill, Progress } from '@/components/ui';
import { useNow } from '@/lib/clock';
import { addDays, formatDate, schoolClock, schoolDate } from '@/lib/schedule';
import { useTitle } from '@/lib/title';

// "/foundation/lessons/:lessonId/mistakes": a lesson's homework mistakes
// (spec 43.1). Each has up to three steps: see the solution, go over it with
// Mako (only when the server says he is needed), solve three similar
// problems (in the practice screen, FoundationRun, one after the other). One
// mistake is open at a time and its next step is the one filled button on
// the page. Mako never holds the homework back: when he can't answer, or the
// student's questions for the day are used up, the page says what to do
// instead. Every count and "done" is the server's.

type Step = 'solution' | 'mako' | 'similar';

/** The step to do next. With Mako's questions used up for today (`limited`), the similar problems come first. */
function nextStep(m: Mistake, makoNeeded: boolean, limited: boolean): Step | null {
  const similarLeft = !(m.exhausted || m.similar_right >= m.similar_needed);
  if (!m.solution_opened) return 'solution';
  if (makoNeeded && !m.revised && !(limited && similarLeft)) return 'mako';
  return similarLeft ? 'similar' : null;
}

/** A mistake with something to do now: not one that only waits for tomorrow's questions to Mako. */
export const canGoOn = (m: Mistake, makoNeeded: boolean, limited: boolean) => !m.done && !(limited && nextStep(m, makoNeeded, true) === 'mako');

export function Mistakes() {
  const { lessonId = '' } = useParams();
  const map = useFoundationMap();
  const q = useHomework(lessonId);
  const lesson = lessonsById(map.data).get(lessonId);
  useTitle(lesson ? `Revise your mistakes, lesson ${lesson.number}` : 'Revise your mistakes');
  return (
    <div className="mx-auto w-full max-w-[820px]">
      <Link to={`/foundation/lessons/${lessonId}?step=practice`} className="t-subhead mb-4 inline-flex items-center gap-1.5 font-semibold text-ink-2 hover:text-ink">
        <ArrowLeft size={16} aria-hidden="true" /> Back to the lesson
      </Link>
      <header className="mb-4">
        {lesson && (
          <p className="t-micro text-ink-3">Lesson {lesson.number} homework</p>
        )}
        <h1 className="text-[28px] font-semibold leading-[34px] tracking-[-0.03em] text-title">Revise your mistakes</h1>
      </header>
      {q.isPending ? (
        <div className="flex flex-col gap-3">
          <Skeleton height={92} radius={16} />
          <Skeleton height={320} radius={16} />
        </div>
      ) : q.isError ? (
        isAbsent(q.error) ? (
          <Notice tone="info" message="This page isn’t ready yet. Go back to the lesson." />
        ) : (
          <ErrorState title="Your mistakes didn’t load" message={describeError(q.error)} onRetry={() => void q.refetch()} retrying={q.isFetching} />
        )
      ) : (
        <MathProvider macros={map.data?.macros}>
          <Loaded h={q.data} lessonId={lessonId} />
        </MathProvider>
      )}
    </div>
  );
}

function Loaded({ h, lessonId }: { h: Homework; lessonId: string }) {
  const [params, setParams] = useSearchParams();
  const now = useNow();
  const limitedUntil = useMakoLimit(now, h);
  const makoOff = useMakoOff();
  const list = h.mistakes;
  const p = h.progress;
  const done = list.filter((m) => m.done).length;
  const left = list.filter((m) => !m.done);
  const asked = params.get('mistake');
  // The one the address names; else the first with something to do.
  // Kept from the first look on, so a mistake that gets done stays open until the student goes on.
  const [first] = useState(() => (left.find((m) => canGoOn(m, p.mako_required, !!limitedUntil)) ?? left[0])?.item ?? null);
  const current = asked === 'none' ? null : (list.find((m) => m.item === asked)?.item ?? first);
  const homeworkLeft = p.total - p.final;
  const show = (item: string | null) => setParams({ mistake: item ?? 'none' }, { replace: true });

  if (list.length === 0)
    return (
      <div className="flex flex-col items-center gap-4">
        <EmptyState icon={CircleCheck} title="No mistakes to revise" message={homeworkLeft > 0 ? 'A homework exercise you get wrong twice comes here.' : 'You got every homework exercise of this lesson right.'} />
        <Link to={`/foundation/lessons/${lessonId}?step=practice`} className={PRIMARY}>
          Back to the lesson
        </Link>
      </div>
    );

  return (
    <div className="flex flex-col gap-4">
      {left.length === 0 ? (
        <section role="status" className="flex flex-wrap items-center gap-4 rounded-card border border-good/40 bg-good-tint p-4 md:p-5">
          <span className="size-16 shrink-0">
            <Panda initial={p.done_in_app ? 'celebrate' : 'happy'} gaze={false} />
          </span>
          <span className="min-w-0 flex-1 basis-56">
            <span className="t-title3 block text-ink">{p.done_in_app ? 'Homework done!' : 'These mistakes are done'}</span>
            <span className="t-subhead block text-ink-2">
              {p.done_in_app ? 'You finished every exercise and worked through every mistake.' : `${homeworkLeft === 1 ? '1 homework exercise is' : `${homeworkLeft} homework exercises are`} still left. Finish the homework next.`}
            </span>
          </span>
          <Link to={`/foundation/lessons/${lessonId}?step=practice`} className={PRIMARY}>
            {p.done_in_app ? 'Back to the lesson' : 'Go to the homework'} <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </section>
      ) : (
        <section className="rounded-card border border-line bg-surface p-4 md:p-5">
          <p className="t-subhead flex flex-wrap justify-between gap-x-4 gap-y-1 text-ink">
            <b className="tabular">
              {done} of {list.length} {list.length === 1 ? 'mistake' : 'mistakes'} done
            </b>
            <span className="text-ink-2">{homeworkLeft > 0 ? `${homeworkLeft === 1 ? '1 homework exercise' : `${homeworkLeft} homework exercises`} still to do` : ''}</span>
          </p>
          <Progress className="mt-2" value={done / list.length} tone="good" />
          <p className="t-subhead mt-3 text-ink-2">{p.mako_required ? 'For each mistake: see the solution, go over it with Mako, then solve three similar problems.' : 'For each mistake: see the solution, then solve three similar problems.'}</p>
        </section>
      )}
      {makoOff && left.length > 0 && <MakoOff line="Mako is off, because you chose not to send your text to an AI. You can finish your homework without him." />}
      <ol className="flex flex-col gap-3">
        {list.map((m, i) => (
          <li key={m.item}>
            <MistakeCard
              h={h}
              m={m}
              n={i + 1}
              lessonId={lessonId}
              open={current === m.item}
              onToggle={() => show(current === m.item ? null : m.item)}
              next={left.find((x) => x.item !== m.item && canGoOn(x, p.mako_required, !!limitedUntil)) ?? null}
              onNext={show}
              limitedUntil={limitedUntil}
            />
          </li>
        ))}
      </ol>
    </div>
  );
}

const PRIMARY = 'lift inline-flex h-11 items-center justify-center gap-1.5 rounded-full bg-primary px-5 text-[15px] font-bold text-on-primary hover:bg-primary-hover disabled:opacity-60';
const SECONDARY = 'inline-flex h-10 items-center justify-center gap-1.5 rounded-full border border-line-strong bg-surface px-4 text-[14px] font-bold text-ink hover:bg-surface-2 disabled:opacity-60';

type CardProps = { h: Homework; m: Mistake; n: number; lessonId: string; open: boolean; onToggle: () => void; next: Mistake | null; onNext: (item: string) => void; limitedUntil: string | null };

function MistakeCard({ h, m, n, lessonId, open, onToggle, next, onNext, limitedUntil }: CardProps) {
  const it = h.items[m.item];
  const set = it ? (h.sets[it.set] as { instruction?: string } | undefined) : undefined;
  const makoNeeded = h.progress.mako_required;
  const step = nextStep(m, makoNeeded, !!limitedUntil);
  const right = Math.min(m.similar_right, m.similar_needed);
  const allDone = h.mistakes.every((x) => x.done);
  const card = useRef<HTMLElement>(null);
  // Opened by "Next mistake": the card's start comes into view.
  const was = useRef(open);
  useEffect(() => {
    if (open && !was.current) card.current?.scrollIntoView({ block: 'start', behavior: 'auto' });
    was.current = open;
  }, [open]);
  const words = m.done ? 'Done' : step === 'solution' ? (m.similar_tried > 0 ? 'Next: the solution' : open ? 'Start here' : 'Not started') : step === 'mako' ? (limitedUntil ? 'Mako: tomorrow' : 'Next: Mako') : `Next: similar problems, ${right} of ${m.similar_needed}`;
  if (!it) return null;
  const numbers: Record<Step, number> = { solution: 1, mako: 2, similar: makoNeeded ? 3 : 2 };
  return (
    <article ref={card} className={`scroll-mt-20 overflow-hidden rounded-card border bg-surface ${open ? 'border-line-strong' : 'border-line'}`}>
      <h2>
        <button type="button" onClick={onToggle} aria-expanded={open} className="flex w-full items-start gap-3 p-4 text-left hover:bg-surface-2">
          <span className={`flex size-8 shrink-0 items-center justify-center rounded-full text-[14px] font-bold tabular ${m.done ? 'bg-good-tint text-good' : 'bg-surface-2 text-ink'}`} aria-hidden="true">
            {m.done ? <Check size={16} strokeWidth={3} /> : n}
          </span>
          <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-1.5">
            <span className="min-w-0 flex-1 basis-44">
              <span className="t-headline block text-ink">Mistake {n}</span>
              <span className="t-footnote block text-ink-2">Exercise {it.number}, page {it.page}</span>
            </span>
            <Pill tone={m.done ? 'good' : open ? 'primary' : 'neutral'}>{words}</Pill>
          </span>
          <ChevronDown size={18} className={`mt-1.5 shrink-0 text-ink-3 transition-transform motion-reduce:transition-none ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
        </button>
      </h2>
      <div className={`lx min-w-0 px-4 text-ink ${open ? 'pb-3' : 'pb-4'} sm:pl-[60px]`}>
        {set?.instruction && (
          <p className="t-subhead text-ink-2">
            <Rich text={set.instruction} />
          </p>
        )}
        <Problem it={it} figures={h.figures} />
      </div>
      {open && (
        <div className="flex flex-col border-t border-line">
          <SolutionStep n={numbers.solution} m={m} it={it} lessonId={lessonId} current={step === 'solution'} mako={makoNeeded} />
          {makoNeeded && <MakoStep n={numbers.mako} m={m} lessonId={lessonId} current={step === 'mako'} limitedUntil={limitedUntil} />}
          <SimilarStep n={numbers.similar} m={m} lessonId={lessonId} current={step === 'similar'} />
          {m.done && allDone && (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line bg-surface-2 px-4 py-3.5">
              <p className="t-subhead text-ink">{h.progress.done_in_app ? 'That was the last one. Your homework is done!' : 'That was the last mistake. Finish the homework next.'}</p>
              <Link to={`/foundation/lessons/${lessonId}?step=practice`} className={SECONDARY}>
                {h.progress.done_in_app ? 'Back to the lesson' : 'Go to the homework'}
              </Link>
            </div>
          )}
          {(m.done || (step === 'mako' && limitedUntil)) && next && (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line bg-surface-2 px-4 py-3.5">
              <p className="t-subhead text-ink">{m.done ? 'This mistake is done. Well done!' : 'You can go on with the next mistake now.'}</p>
              <button type="button" onClick={() => onNext(next.item)} className={PRIMARY}>
                Next mistake <ArrowRight size={16} aria-hidden="true" />
              </button>
            </div>
          )}
        </div>
      )}
    </article>
  );
}

/** One of a mistake's steps: its number (a tick once done), its name, its state, and what is in it. */
function StepBox({ n, title, state, done, current, locked, children }: { n: number; title: string; state?: string; done: boolean; current: boolean; locked?: string; children?: ReactNode }) {
  return (
    <section className={`flex gap-3 px-4 py-4 [&+&]:border-t [&+&]:border-line ${current ? 'bg-accent-tint/50' : ''}`} aria-label={`Step ${n}: ${title}${done ? ', done' : current ? ', next' : ''}`}>
      <span className={`flex size-8 shrink-0 items-center justify-center rounded-full border-2 text-[13px] font-bold tabular ${done ? 'border-good bg-good-tint text-good' : current ? 'border-primary bg-primary text-on-primary' : 'border-line-strong text-ink-3'}`} aria-hidden="true">
        {done ? <Check size={15} strokeWidth={3} /> : n}
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-3">
        <div className="flex min-h-8 flex-wrap items-center gap-x-3 gap-y-0.5">
          <h3 className={`t-headline ${locked ? 'text-ink-2' : 'text-ink'}`}>{title}</h3>
          {(locked ?? state) && <span className="t-footnote text-ink-2">{locked ?? state}</span>}
        </div>
        {children}
      </div>
    </section>
  );
}

function StepError({ children }: { children: ReactNode }) {
  return (
    <div role="alert" className="t-subhead flex flex-wrap items-center gap-x-4 gap-y-2 rounded-control bg-watch-tint px-3.5 py-2.5 text-ink">
      {children}
    </div>
  );
}

// --- Step one: the solution -------------------------------------------------

function SolutionStep({ n, m, it, lessonId, current, mako }: { mako: boolean; n: number; m: Mistake; it: FoundationItem; lessonId: string; current: boolean }) {
  const q = useMistakeSolution(lessonId, m.item);
  const [shown, setShown] = useState(false);
  const open = () => {
    setShown(true);
    if (!q.data) void q.refetch({ cancelRefetch: false });
  };
  const visible = shown && !!q.data;
  return (
    <StepBox n={n} title="See the solution" state={m.solution_opened ? 'Opened' : undefined} done={m.solution_opened} current={current}>
      {visible ? (
        <>
          <Solution s={q.data!} it={it} lessonId={lessonId} mako={mako} />
          <button type="button" onClick={() => setShown(false)} className="t-subhead self-start font-bold text-accent hover:underline">
            Hide the solution
          </button>
        </>
      ) : (
        <button type="button" onClick={open} disabled={q.isFetching} className={`self-start ${current ? PRIMARY : SECONDARY}`}>
          {q.isFetching ? <Spinner className="size-4" /> : <Lightbulb size={16} aria-hidden="true" />} {m.solution_opened ? 'See the solution again' : 'See the solution'}
        </button>
      )}
      {q.isError && !q.isFetching && <StepError>{describeError(q.error)}</StepError>}
    </StepBox>
  );
}

type WorkedLine = { do?: string; math?: string; why?: string; part?: number; side?: boolean };
/**
 * How the lesson solves an exercise, line by line: a worked example's lines
 * or a "your turn" exercise's solution. None from an API that doesn't send
 * the examples' lines yet; a line with nothing to read is left out.
 */
const linesOf = (w: Worked): WorkedLine[] => (Array.isArray(w.solution) ? (w.solution as unknown[]).filter((x): x is WorkedLine => !!x && typeof x === 'object' && ['do', 'math', 'why'].some((k) => typeof (x as Record<string, unknown>)[k] === 'string' && !!(x as Record<string, string>)[k])) : []);

function Solution({ s, it, lessonId, mako }: { s: MistakeSolution; it: FoundationItem; lessonId: string; mako: boolean }) {
  const fields = fieldsOf(it);
  const typed = s.parts.filter((p) => p.trim());
  // What shows how such an exercise is solved: the worked examples, then "your turn"; any without written lines last.
  const worked = [...s.worked.filter((w) => linesOf(w).length > 0), ...s.worked.filter((w) => linesOf(w).length === 0)];
  return (
    <div className="flex min-w-0 flex-col gap-3">
      {typed.length > 0 && (
        <div className="rounded-control bg-surface-2 px-4 py-2.5">
          <p className="t-micro text-ink-2">You wrote</p>
          {s.parts.map((p, i) => (
            <p key={i} className="font-mono text-[15px] break-all text-ink">
              {fields.length > 1 && <span className="t-footnote font-sans font-bold text-ink-2">{fields[i]?.label ?? `Part ${i + 1}`}: </span>}
              {p || 'nothing'}
            </p>
          ))}
        </div>
      )}
      <Answered it={s.item} s={s} label="The answer" />
      {worked.length > 0 ? <HowTo worked={worked} s={s} lessonId={lessonId} /> : <OnlyTheAnswer lessonId={lessonId} step={it.lesson === lessonId ? it.step : undefined} mako={mako} />}
    </div>
  );
}

/** An exercise's answer in its box; nothing when it has none to show. */
function Answered({ it, s, label }: { it: FoundationItem; s: MistakeSolution; label?: string }) {
  const figure = it.answer_figure ? s.figures[it.answer_figure] : null;
  if (!it.answer && !it.answer_corrected && !figure) return null;
  return (
    <AnswerBox label={label}>
      <AnswerOf answer={it.answer} corrected={it.answer_corrected} figure={figure} />
    </AnswerBox>
  );
}

/** The lesson has no worked exercise like this one (about a third of the real ones): what to do with the answer alone. */
function OnlyTheAnswer({ lessonId, step, mako }: { lessonId: string; step?: number; mako: boolean }) {
  return (
    <div className="flex flex-col gap-2 rounded-control bg-info-tint px-4 py-3">
      <p className="t-subhead text-ink">
        The lesson has no solved exercise just like this one, so here is only the answer. Do the exercise again on paper and see if you get it. {mako ? 'If you don’t, ask Mako: he looks at your answer and shows you what went wrong.' : 'If you don’t, read the lesson again, or ask your teacher.'}
      </p>
      <Link to={`/foundation/lessons/${lessonId}${step ? `?step=${step}` : ''}`} className="t-subhead self-start font-bold text-accent hover:underline">
        {step ? `Read step ${step} of the lesson` : 'Read the lesson again'}
      </Link>
    </div>
  );
}

/** Exercises of the lesson like this one, with their solutions: the first is open, the rest on demand. */
function HowTo({ worked, s, lessonId }: { worked: Worked[]; s: MistakeSolution; lessonId: string }) {
  const [all, setAll] = useState(false);
  const shown = all ? worked : worked.slice(0, 1);
  const step = worked.map((w) => w.item.step).find((x) => !!x);
  return (
    <div className="flex min-w-0 flex-col gap-2.5">
      <p className="t-subhead font-bold text-ink">{worked.some((w) => linesOf(w).length > 0) ? 'How to solve one like it' : 'One like it from the lesson'}</p>
      <ul className="flex flex-col gap-2.5">
        {shown.map((w) => {
          const lines = linesOf(w);
          return (
            <li key={w.item.id} className="min-w-0">
              {/* The lesson's own cards: a worked example's lines numbered, a "your turn" solution's not. */}
              <Card tone={w.kind === 'example' ? 'info' : 'watch'} tag={w.kind === 'example' ? 'Worked example' : 'Your turn'}>
                <div className="lx min-w-0 rounded-control bg-surface-2 px-4 py-3 text-ink">
                  <Problem it={w.item} figures={s.figures} />
                </div>
                {w.hint && (
                  <p className="t-subhead flex items-start gap-2 text-ink-2">
                    <Lightbulb size={15} className="mt-0.5 shrink-0 text-watch" aria-label="Hint" />
                    <span className="min-w-0">
                      <Rich text={w.hint} />
                    </span>
                  </p>
                )}
                {lines.length > 0 && <Lines lines={lines} shown={lines.length} numbered={w.kind === 'example'} />}
                <Answered it={w.item} s={s} />
              </Card>
            </li>
          );
        })}
      </ul>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5">
        {worked.length > 1 && (
          <button type="button" onClick={() => setAll((v) => !v)} aria-expanded={all} className="t-subhead font-bold text-accent hover:underline">
            {all ? 'Show fewer' : `Show ${worked.length - 1} more like it`}
          </button>
        )}
        {step && (
          <Link to={`/foundation/lessons/${lessonId}?step=${step}`} className="t-subhead font-bold text-accent hover:underline">
            Read step {step} of the lesson
          </Link>
        )}
      </div>
    </div>
  );
}

// --- Step two: Mako -----------------------------------------------------------

/** "after midnight", "after 15:30 today", "on Fri, 25 Dec, after 15:30" (school time). */
function whenAgain(iso: string, now: number): string {
  const t = Date.parse(iso);
  const day = schoolDate(t);
  const clock = schoolClock(t);
  if (clock === '00:00' && day === addDays(schoolDate(now), 1)) return 'tomorrow (after 00:00)';
  if (day === schoolDate(now)) return `today after ${clock}`;
  return `on ${formatDate(day)} after ${clock}`;
}

function MakoStep({ n, m, lessonId, current, limitedUntil }: { n: number; m: Mistake; lessonId: string; current: boolean; limitedUntil: string | null }) {
  const q = useMakoExplains(lessonId, m.item);
  const now = useNow();
  const [shown, setShown] = useState(true);
  const waiting = q.isFetching;
  const text = q.data?.explanation ?? null;
  const code = q.error instanceof ApiError ? q.error.code : null;
  const ask = () => {
    setShown(true);
    void q.refetch({ cancelRefetch: false });
  };
  const ready = m.solution_opened;
  const limited = !m.explained && !!limitedUntil;
  const locked = !ready && !m.explained && !m.asked ? 'After you see the solution' : undefined;
  const done = m.explained || m.asked;
  return (
    <StepBox n={n} title="Go over it with Mako" state={m.explained ? 'Done' : m.asked ? 'Asked' : undefined} done={done} current={current} locked={locked}>
      {locked ? null : waiting ? (
        <Thinking />
      ) : text && shown ? (
        <>
          <div className="flex min-w-0 items-start gap-3">
            <span className="hidden size-11 shrink-0 sm:block">
              <Panda initial="happy" gaze={false} label="Mako" />
            </span>
            <div className="min-w-0 flex-1 rounded-card rounded-tl-[6px] border border-line bg-surface px-4 py-3" role="status">
              <MakoText text={text} />
              {q.data?.thread_id && <ReportAnswer answer={{ thread_id: q.data.thread_id }} />}
            </div>
          </div>
          <button type="button" onClick={() => setShown(false)} className="t-subhead self-start font-bold text-accent hover:underline">
            Hide what Mako said
          </button>
        </>
      ) : limited ? (
        <p role="status" className="t-subhead rounded-control bg-info-tint px-3.5 py-2.5 text-ink">
          You have used all your questions to Mako for today. You can ask him again {whenAgain(limitedUntil, now)}. {m.exhausted || m.similar_right >= m.similar_needed ? 'The rest of this mistake is done.' : 'Do the similar problems now.'}
        </p>
      ) : m.explained ? (
        <button type="button" onClick={ask} className={`self-start ${SECONDARY}`}>
          <MessageCircle size={16} aria-hidden="true" /> Read what Mako said
        </button>
      ) : m.asked ? (
        <>
          <p role="status" className="t-subhead rounded-control bg-info-tint px-3.5 py-2.5 text-ink">
            Mako can’t answer now. Read the solution; you can go on.
          </p>
          <button type="button" onClick={ask} className="t-subhead inline-flex items-center gap-1.5 self-start font-bold text-accent hover:underline">
            <RotateCcw size={14} aria-hidden="true" /> Ask Mako again
          </button>
        </>
      ) : (
        <>
          <p className="t-subhead text-ink-2">Mako looks at your answer and tells you what went wrong.</p>
          <button type="button" onClick={ask} className={`self-start ${current ? PRIMARY : SECONDARY}`}>
            <MessageCircle size={16} aria-hidden="true" /> Ask Mako
          </button>
        </>
      )}
      {q.isError && !waiting && code !== 'tutor_limit' && (
        <StepError>
          {q.error instanceof ApiError && (q.error.status === 502 || q.error.status === 504 || q.error.code === 'network') ? 'We lost the connection to Mako. Press the button again: if his answer is ready, you see it at once.' : describeError(q.error)}
        </StepError>
      )}
    </StepBox>
  );
}

/** The wait for Mako: calm, up to a minute; a word more when it is long. */
function Thinking() {
  const [long, setLong] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setLong(true), 12_000);
    return () => clearTimeout(t);
  }, []);
  return (
    <div role="status" className="flex items-center gap-3 rounded-card border border-line bg-surface px-4 py-3">
      <span className="size-14 shrink-0">
        <Panda initial="thinking" gaze={false} label="Mako is thinking" />
      </span>
      <span className="min-w-0">
        <span className="t-subhead block font-bold text-ink">Mako is looking at your answer…</span>
        <span className="t-footnote block text-ink-2">{long ? 'He is still thinking. You can read the solution while you wait.' : 'This can take up to a minute.'}</span>
      </span>
    </div>
  );
}

/** Mako's words: paragraphs, "- " and "1. " lists, `**bold**`, maths. */
function MakoText({ text }: { text: string }) {
  const blocks = text.trim().split(/\n[ \t]*\n/);
  return (
    <div className="lx lx-paras min-w-0 text-ink">
      {blocks.map((b, i) => {
        const lines = b.split('\n').filter((l) => l.trim());
        const bullets = lines.every((l) => /^\s*[-*•] /.test(l));
        const steps = lines.every((l) => /^\s*\d+[.)] /.test(l));
        if (bullets || steps) {
          const List = steps ? 'ol' : 'ul';
          return (
            <List key={i} className={`flex flex-col gap-1 pl-5 ${steps ? 'list-decimal' : 'list-disc'}`}>
              {lines.map((l, k) => (
                <li key={k}>
                  <Rich text={l.replace(/^\s*([-*•]|\d+[.)]) /, '')} />
                </li>
              ))}
            </List>
          );
        }
        // A formula over several lines stays whole; other lines each start afresh.
        return <Paras key={i} body={b.includes('\\[') ? [b] : lines} />;
      })}
    </div>
  );
}

// --- Step three: similar problems -----------------------------------------------

function SimilarStep({ n, m, lessonId, current }: { n: number; m: Mistake; lessonId: string; current: boolean }) {
  const navigate = useNavigate();
  const next = useNextSimilar(lessonId, m.item);
  const right = Math.min(m.similar_right, m.similar_needed);
  const enough = m.similar_right >= m.similar_needed;
  const done = enough || m.exhausted;
  const locked = !m.solution_opened && !done && !m.attempt_id ? 'After you see the solution' : undefined;
  const start = () => {
    if (next.isPending) return;
    next.mutate(undefined, { onSuccess: (r) => void (r.attempt && navigate(`/foundation/attempts/${r.attempt.id}`)) });
  };
  return (
    <StepBox n={n} title="Solve similar problems" state={`${right} of ${m.similar_needed} right`} done={done} current={current} locked={locked}>
      {!locked && !(m.exhausted && !enough) && <SimilarDots right={right} needed={m.similar_needed} />}
      {m.exhausted && !enough ? (
        <p role="status" className="t-subhead rounded-control bg-info-tint px-3.5 py-2.5 text-ink">
          There are no more problems like this one. That is fine: this step is done.
        </p>
      ) : (
        !done &&
        !locked && (
          <button type="button" onClick={start} disabled={next.isPending} className={`self-start ${current ? PRIMARY : SECONDARY}`}>
            {next.isPending ? <Spinner className="size-4" /> : <Dumbbell size={16} aria-hidden="true" />} {m.attempt_id ? 'Continue' : m.similar_tried > 0 ? 'Next similar problem' : 'Start'}
          </button>
        )
      )}
      {next.isError && <SimilarError error={next.error} />}
    </StepBox>
  );
}

/** The similar problems right so far, as dots. */
export function SimilarDots({ right, needed }: { right: number; needed: number }) {
  return (
    <span className="flex items-center gap-1.5" role="img" aria-label={`${right} of ${needed} similar problems right`}>
      {Array.from({ length: needed }, (_, k) => (
        <span key={k} className={`flex size-6 items-center justify-center rounded-full border-2 ${k < right ? 'border-good bg-good-tint text-good' : 'border-line-strong'}`}>
          {k < right && <Check size={12} strokeWidth={3.5} aria-hidden="true" />}
        </span>
      ))}
    </span>
  );
}

/** Why the next similar problem didn't start. One that is open elsewhere is a link to it. */
export function SimilarError({ error }: { error: unknown }) {
  const e = error instanceof ApiError ? error : null;
  if (e?.code === 'similar_open' && e.detail?.attempt_id)
    return (
      <StepError>
        <span className="min-w-0 flex-1 basis-56">{e.detail.kind === 'homework_similar' ? 'You already started a problem like this for another mistake. Finish it first.' : 'You already started a problem like this in another practice. Finish it first.'}</span>
        <Link to={`/foundation/attempts/${e.detail.attempt_id}`} className={SECONDARY}>
          Go to that problem <ArrowRight size={15} aria-hidden="true" />
        </Link>
      </StepError>
    );
  return <StepError>{describeError(error)}</StepError>;
}
