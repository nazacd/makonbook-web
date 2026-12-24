import { ArrowLeft, ArrowRight, Check, ChevronLeft, ChevronUp, CircleHelp, Clock3, Dumbbell, RotateCcw, Target, ThumbsDown, ThumbsUp, Trophy, X } from 'lucide-react';
import { useEffect, useEffectEvent, useRef, useState, type ReactNode } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { useQueryClient } from '@tanstack/react-query';

import { ApiError } from '@/api/client';
import { describeError } from '@/api/errors';
import { extraStopsOf, homeworkOf, isMarkerDown, isStopKind, KIND_NAME, lessonsById, mistakesLeft, mistakesPath, plainText, similarPlace, stopTitle, useAttempt, useAttemptCalls, useFoundationMap, useHomework, useMakoLimit, useNextSimilar, useStartAttempt, type Attempt, type AttemptItem, type FoundationMap, type ItemState } from '@/api/foundation';
import { Clock } from '@/components/assessment/Clock';
import { Navigator, type NavItem } from '@/components/assessment/Navigator';
import { Spinner } from '@/components/Button';
import { AnswerInput, blankParts, fieldsOf, filled, isSelfItem, MarkNote } from '@/components/lesson/AnswerInput';
import { AnswerOf, Problem } from '@/components/lesson/Blocks';
import { MathProvider, Rich, Tex } from '@/components/lesson/Math';
import { Notice } from '@/components/Notice';
import { dueLong } from '@/components/assignments/format';
import { Modal, Pill } from '@/components/ui';
import { useNow } from '@/lib/clock';
import { useTitle } from '@/lib/title';

import { canGoOn, SimilarDots, SimilarError } from './Mistakes';

// "/foundation/attempts/:id": a practice of the Foundation course, full
// screen (spec 41.8). Own pace (warm-up, class work, homework, extra
// practice): one exercise at a time, checked on the server, two tries each
// (an answer in the wrong form or one that can't be read uses none), then
// the book's answer; a drawing or an explanation is compared with the answer
// ("I got it" / "Not yet"). A test (level check, stop checkpoint, month
// test): every exercise answered and saved as you go, with seconds per
// exercise, a countdown when it has a time limit (a late hand-in is marked
// all the same), handed in whole and marked together; then the result.
// A similar problem of a homework mistake (spec 43.1) is one exercise at
// one's own pace; after it the next one starts from here, until three are
// right or none is left (`SimilarRun`).
// Every call answers the whole attempt, which replaces the copy here. When
// checking is down nothing is lost: what was typed stays, nothing is used up.

const MARKER_DOWN = 'Checking is not available right now. Try again in a minute.';
const errorText = (e: unknown) => (isMarkerDown(e) ? MARKER_DOWN : describeError(e));

/** Where an attempt belongs: its title, a line under it, and where leaving goes. */
function placeOf(a: Attempt, map: FoundationMap | undefined) {
  if (a.kind === 'checkpoint') {
    const u = map?.units.find((x) => x.id === a.place);
    return { title: u ? `Stop ${u.number} checkpoint` : 'Stop checkpoint', sub: u?.stop.university ?? '', back: u ? `/foundation/stops/${u.id}` : '/foundation', backLabel: u ? 'Back to the stop' : 'Back to the course' };
  }
  if (a.kind === 'month_test') {
    const t = map?.tests.find((x) => x.id === a.place);
    return { title: t ? `Month ${t.month} test` : 'Month test', sub: 'Practice only: it doesn’t count for your grades.', back: '/foundation', backLabel: 'Back to the course' };
  }
  if (isStopKind(a.kind)) {
    // An extra stop's part (spec 42.5): its place is the stop.
    const x = extraStopsOf(map).find((e) => e.stop.id === a.place);
    return { title: x ? `${KIND_NAME[a.kind]}, ${stopTitle(x.stop.number, x.lesson.number).toLowerCase()}` : KIND_NAME[a.kind], sub: x ? `Revision of lesson ${x.lesson.number}: ${plainText(x.lesson.title)}` : 'An extra stop', back: `/foundation/extra-stops/${a.place}`, backLabel: 'Back to the extra stop' };
  }
  if (a.kind === 'homework_similar') {
    const at = similarPlace(a.place);
    const l = lessonsById(map).get(at.lesson);
    return { title: KIND_NAME.homework_similar, sub: l ? `Homework mistakes, lesson ${l.number}: ${plainText(l.title)}` : 'Homework mistakes', back: mistakesPath(at.lesson, at.item), backLabel: 'Back to your mistakes' };
  }
  const l = lessonsById(map).get(a.place);
  return { title: l ? `${KIND_NAME[a.kind]}, lesson ${l.number}` : KIND_NAME[a.kind], sub: l?.title ?? '', back: `/foundation/lessons/${a.place}?step=practice`, backLabel: 'Back to the lesson' };
}

export function FoundationRun() {
  const { id = '' } = useParams();
  const q = useAttempt(id);
  const map = useFoundationMap();
  const where = q.data ? placeOf(q.data, map.data) : null;
  useTitle(where?.title ?? 'Practice');
  if (q.isPending)
    return (
      <div className="flex min-h-dvh items-center justify-center">
        <Spinner className="size-8 text-primary" />
      </div>
    );
  if (q.isError)
    return (
      <div className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-3 px-4">
        <Notice tone="error" message={q.error instanceof ApiError && q.error.status === 404 ? 'This practice isn’t here. It may belong to another account.' : describeError(q.error)} />
        <Link to="/foundation" className="t-subhead font-bold text-accent hover:underline">
          Back to the course
        </Link>
      </div>
    );
  const a = q.data;
  return <MathProvider macros={map.data?.macros}>{a.kind === 'homework_similar' ? <SimilarRun key={a.id} a={a} where={where!} /> : a.own_pace ? <OwnPace key={a.id} a={a} where={where!} /> : a.finished_at ? <Results a={a} where={where!} /> : <TestRun key={a.id} a={a} where={where!} />}</MathProvider>;
}

type Where = ReturnType<typeof placeOf>;

// --- The frame ----------------------------------------------------------------

function Frame({ where, onBack, backLabel, middle, children, footer }: { where: Where; onBack: () => void; backLabel: string; middle: ReactNode; children: ReactNode; footer: ReactNode }) {
  return (
    <div className="flex h-dvh flex-col bg-paper">
      <header className="grid h-[64px] shrink-0 grid-cols-[1fr_auto_1fr] items-center gap-2 border-b border-line bg-bar px-1.5 sm:px-4">
        <div className="flex min-w-0 items-center">
          <button type="button" onClick={onBack} aria-label={backLabel} className="t-subhead flex h-10 items-center gap-1 rounded-chip pl-1.5 pr-2.5 font-semibold text-ink-2 hover:bg-paper-2 hover:text-ink">
            <ChevronLeft size={19} aria-hidden="true" />
            <span className="hidden sm:inline">Go back</span>
          </button>
          <span className="hidden min-w-0 lg:block">
            <span className="t-subhead block truncate font-bold text-ink">{where.title}</span>
            <span className="t-caption block truncate font-medium text-ink-2">{where.sub}</span>
          </span>
        </div>
        <div className="flex min-w-0 justify-center">{middle}</div>
        <div />
      </header>
      <main className="min-h-0 flex-1 overflow-y-auto">
        <div className="rise mx-auto w-full max-w-[760px] p-4 pb-10 sm:p-6 md:p-8">{children}</div>
      </main>
      <footer className="relative flex h-16 shrink-0 items-center gap-2 border-t border-line bg-bar px-3 pb-[env(safe-area-inset-bottom)] sm:px-5">{footer}</footer>
    </div>
  );
}

/** The exercise's head: its number, its source, and the set's instruction with the problem. */
function Exercise({ a, x, n, children }: { a: Attempt; x: AttemptItem; n: number; children?: ReactNode }) {
  const it = x.item;
  const set = a.sets[it.set];
  return (
    <article className="flex flex-col gap-4">
      <div className="flex h-10 items-center gap-2 rounded-[10px] bg-paper-2 pr-3">
        <span className="t-subhead flex h-10 min-w-10 items-center justify-center rounded-[10px] bg-test-rule px-2 font-bold text-white">{n}</span>
        <span className="t-caption min-w-0 truncate text-ink-3">
          {set?.book ? `${set.book}, ` : ''}page {it.page}, exercise {it.number}
        </span>
      </div>
      <div className="lx flex min-w-0 flex-col gap-2 text-[17px] text-ink">
        {set && (
          <p className="t-subhead text-ink-2">
            <Rich text={set.instruction} />
          </p>
        )}
        <Problem it={it} figures={a.figures} />
      </div>
      {children}
    </article>
  );
}

function TheAnswer({ a, x }: { a: Attempt; x: AttemptItem }) {
  const it = x.item;
  if (!it.answer && !it.answer_figure) return null;
  return (
    <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 rounded-control bg-good-tint px-4 py-2.5">
      <span className="t-micro flex items-center gap-1 text-good">
        <Check size={13} strokeWidth={3} aria-hidden="true" /> The answer
      </span>
      <div className="min-w-0 flex-1">
        <AnswerOf answer={it.answer} corrected={it.answer_corrected} figure={it.answer_figure ? a.figures[it.answer_figure] : null} />
      </div>
    </div>
  );
}

/** What the student typed, as the server read it (else as typed). */
function Typed({ x }: { x: AttemptItem }) {
  const fields = fieldsOf(x.item);
  const s = x.state;
  if (!s.parts.some((p) => p.trim())) return <span className="text-ink-3">No answer</span>;
  return (
    <span className="flex min-w-0 flex-col gap-0.5">
      {s.parts.map((p, i) => (
        <span key={i} className="flex min-w-0 flex-wrap items-baseline gap-x-1.5">
          {fields.length > 1 && <span className="t-footnote font-bold text-ink-2">{fields[i]?.label ?? `Part ${i + 1}`}:</span>}
          {s.marks[i]?.read ? (
            <span className="lx min-w-0 overflow-x-auto">
              <Tex tex={s.marks[i]!.read!} />
            </span>
          ) : (
            <span className="font-mono text-[15px] break-all">{p || '—'}</span>
          )}
        </span>
      ))}
    </span>
  );
}

const RESULT_PILL: Record<string, { tone: 'good' | 'bad' | 'watch' | 'info' | 'neutral'; text: string }> = {
  right: { tone: 'good', text: 'Right' },
  wrong: { tone: 'bad', text: 'Wrong' },
  form: { tone: 'watch', text: 'Not in the asked form' },
  unreadable: { tone: 'info', text: 'Can’t be read' },
  blank: { tone: 'neutral', text: 'No answer' },
};

// --- Own pace -------------------------------------------------------------------

function navOwn(s: ItemState): NavItem['state'] {
  if (s.final) return s.result === 'right' ? 'right' : 'wrong';
  return s.result ? 'answered' : 'blank';
}

function OwnPace({ a, where }: { a: Attempt; where: Where }) {
  const navigate = useNavigate();
  const calls = useAttemptCalls(a.id);
  const [summary, setSummary] = useState(() => a.finished_at != null);
  const [i, setI] = useState(() =>
    Math.max(
      0,
      a.items.findIndex((x) => !x.state.final),
    ),
  );
  const [drafts, setDrafts] = useState<Record<string, string[]>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [showNav, setShowNav] = useState(false);
  const [grouped, setGrouped] = useState(false);
  const total = a.items.length;
  const x = a.items[Math.min(i, total - 1)]!;
  const it = x.item;
  const fields = fieldsOf(it);
  const self = isSelfItem(it);
  const s = x.state;
  const draft = drafts[it.id] ?? (s.final ? s.parts : s.parts.length ? s.parts : blankParts(it));
  const finalCount = a.items.filter((y) => y.state.final).length;
  const allFinal = finalCount === total;

  const go = (n: number) => {
    setError(null);
    setI(Math.max(0, Math.min(total - 1, n)));
  };
  const nextOpen = () => {
    const after = a.items.findIndex((y, k) => k > i && !y.state.final);
    const before = a.items.findIndex((y) => !y.state.final);
    return after >= 0 ? after : before;
  };
  const run = async (job: () => Promise<Attempt>) => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await job();
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  };
  const check = () => {
    if (!filled(draft) || s.final) return;
    void run(() => calls.check(it.id, draft));
  };

  if (summary) return <OwnSummary a={a} where={where} onBack={() => void navigate(where.back)} onOpen={(n) => (setSummary(false), go(n))} />;

  const nav: NavItem[] = a.items.map((y, k) => ({ n: k + 1, state: navOwn(y.state), marked: false }));
  return (
    <Frame
      where={where}
      onBack={() => void navigate(where.back)}
      backLabel={`Go back: ${where.backLabel.toLowerCase()}. What you checked is kept`}
      middle={
        <div className="flex flex-col items-center">
          <span className="t-subhead font-bold text-ink lg:hidden">{where.title}</span>
          <span className="t-caption font-semibold text-ink-2 tabular">
            {finalCount} of {total} done
          </span>
        </div>
      }
      footer={
        <>
          <div className="absolute inset-x-0 -top-px h-[3px] bg-track" role="progressbar" aria-label="Done" aria-valuemin={0} aria-valuemax={total} aria-valuenow={finalCount}>
            <div className="h-full rounded-r-full bg-primary transition-[width] duration-300 motion-reduce:transition-none" style={{ width: `${(100 * finalCount) / total}%` }} />
          </div>
          <div className="flex min-w-0 flex-1">
            <button type="button" onClick={() => go(i - 1)} disabled={i === 0} className="t-callout flex h-10 items-center gap-1 rounded-full border border-line-strong px-3 font-semibold text-ink hover:bg-paper-2 disabled:opacity-40 sm:px-4">
              <ArrowLeft size={16} aria-hidden="true" /> <span className="hidden sm:inline">Back</span>
            </button>
          </div>
          <button type="button" onClick={() => setShowNav((v) => !v)} aria-haspopup="dialog" aria-expanded={showNav} className="t-subhead tabular flex h-10 items-center gap-1.5 rounded-[10px] bg-test-rule px-3 font-semibold text-white sm:px-4">
            <span className="hidden sm:inline">Exercise </span>
            {i + 1} of {total}
            <ChevronUp size={16} strokeWidth={2} aria-hidden="true" className={`transition-transform ${showNav ? 'rotate-180' : ''}`} />
          </button>
          <div className="flex min-w-0 flex-1 justify-end">
            {allFinal ? (
              <button type="button" onClick={() => setSummary(true)} className="lift t-callout h-10 rounded-full bg-primary px-5 font-semibold text-on-primary hover:bg-primary-hover">
                Finish
              </button>
            ) : s.final || self ? (
              <button type="button" onClick={() => go(nextOpen() >= 0 ? nextOpen() : i + 1)} className="lift t-callout flex h-10 items-center gap-1 rounded-full bg-primary px-5 font-semibold text-on-primary hover:bg-primary-hover">
                Next <ArrowRight size={16} aria-hidden="true" />
              </button>
            ) : (
              <button type="button" onClick={check} disabled={!filled(draft) || busy} className="lift t-callout flex h-10 items-center gap-1.5 rounded-full bg-ink px-5 font-semibold text-surface disabled:opacity-45">
                {busy ? <Spinner className="size-4" /> : <Check size={16} strokeWidth={2.6} aria-hidden="true" />} Check
              </button>
            )}
          </div>
          {showNav && (
            <Navigator
              review={false}
              items={nav}
              current={i + 1}
              checked
              grouped={grouped}
              onGrouped={setGrouped}
              onClose={() => setShowNav(false)}
              onGo={(n) => {
                go(n - 1);
                setShowNav(false);
              }}
              footer={
                <button type="button" onClick={() => (setShowNav(false), allFinal ? setSummary(true) : void navigate(where.back))} className="lift t-callout h-10 w-full rounded-full bg-primary font-semibold text-on-primary">
                  {allFinal ? 'Finish' : 'Stop for now: it is saved'}
                </button>
              }
            />
          )}
        </>
      }>
      <Exercise key={it.id} a={a} x={x} n={i + 1}>
        {self ? (
          <SelfCheck a={a} x={x} busy={busy} onSay={(right) => void run(() => calls.self(it.id, right))} />
        ) : s.final ? (
          <>
            <MarkNote result={s.result} marks={s.marks} parts={fields} mode="own" />
            {s.result !== 'right' && <p className="t-subhead text-ink-2">No tries left. Look at the answer and find the difference.</p>}
            <TheAnswer a={a} x={x} />
          </>
        ) : (
          <>
            <AnswerInput parts={fields} choices={it.choices} form={it.form} value={draft} onChange={(v) => setDrafts((d) => ({ ...d, [it.id]: v }))} onEnter={check} disabled={busy} name={`Your answer to exercise ${i + 1}`} autoFocus />
            <p className="t-footnote text-ink-3">{s.tries_left === 1 ? 'One try left.' : `${s.tries_left} tries.`} An answer in the wrong form, or one we can’t read, doesn’t use a try.</p>
            {!error && s.result && <MarkNote result={s.result} marks={s.marks} parts={fields} mode="own" triesLeft={s.tries_left} />}
          </>
        )}
        {error ? <ErrorNote error={error} /> : null}
        {allFinal && (
          <div className="flex flex-wrap items-center gap-3 rounded-control border border-line bg-surface px-4 py-3">
            <Trophy size={20} className="shrink-0 text-watch" aria-hidden="true" />
            <p className="t-subhead min-w-0 flex-1 text-ink">Every exercise is done.</p>
            <button type="button" onClick={() => setSummary(true)} className="lift t-subhead h-9 rounded-full bg-primary px-4 font-bold text-on-primary">
              See the summary
            </button>
          </div>
        )}
      </Exercise>
    </Frame>
  );
}

/**
 * One similar problem of a homework mistake. When it is final the answer
 * shows, and the one filled button is the next thing to do: the next similar
 * problem, Mako (when he hasn't gone over the mistake yet), the next
 * mistake, or the homework's end.
 */
function SimilarRun({ a, where }: { a: Attempt; where: Where }) {
  const navigate = useNavigate();
  const { lesson, item } = similarPlace(a.place);
  const calls = useAttemptCalls(a.id);
  const homework = useHomework(lesson);
  const next = useNextSimilar(lesson, item);
  const limited = !!useMakoLimit(useNow(), homework.data);
  const x = a.items[0]!;
  const it = x.item;
  const s = x.state;
  const fields = fieldsOf(it);
  const [draft, setDraft] = useState<string[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const value = s.final ? s.parts : (draft ?? (s.parts.length ? s.parts : blankParts(it)));
  const run = async (job: () => Promise<Attempt>) => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await job();
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  };
  const check = () => {
    if (!filled(value) || s.final) return;
    void run(() => calls.check(it.id, value));
  };
  const go = () => {
    if (next.isPending) return;
    next.mutate(undefined, { onSuccess: (r) => void (r.attempt && navigate(`/foundation/attempts/${r.attempt.id}`, { replace: true })) });
  };

  // Where the mistake stands. After the last check the counts are read again: until then the button waits.
  const m = homework.data?.mistakes.find((y) => y.item === item);
  const settling = s.final && homework.isFetching;
  const enough = !!m && m.similar_right >= m.similar_needed;
  const over = enough || !!m?.exhausted;
  const makoNeeded = !!homework.data?.progress.mako_required;
  const other = homework.data?.mistakes.find((y) => y.item !== item && canGoOn(y, makoNeeded, limited));
  const button = !over
    ? null
    : !m!.done && canGoOn(m!, makoNeeded, limited)
      ? { to: mistakesPath(lesson, item), text: m!.solution_opened ? 'Now go over it with Mako' : 'Now see the solution' }
      : other
        ? { to: mistakesPath(lesson, other.item), text: 'Next mistake' }
        : { to: mistakesPath(lesson), text: homework.data?.progress.done_in_app ? 'Finish' : 'Back to your mistakes' };
  const filledButton = 'lift t-callout flex h-10 items-center gap-1.5 rounded-full bg-primary px-5 font-semibold text-on-primary hover:bg-primary-hover disabled:opacity-60';

  return (
    <Frame
      where={where}
      onBack={() => void navigate(where.back)}
      backLabel="Go back to your mistakes. What you checked is kept"
      middle={
        <div className="flex flex-col items-center gap-1">
          <span className="t-subhead font-bold text-ink lg:hidden">{where.title}</span>
          {m && <SimilarDots right={Math.min(m.similar_right, m.similar_needed)} needed={m.similar_needed} />}
        </div>
      }
      footer={
        <>
          <p className="t-footnote min-w-0 flex-1 text-ink-2">{m && !over ? `${m.similar_right} of ${m.similar_needed} right` : ''}</p>
          {!s.final ? (
            isSelfItem(it) ? null : (
              <button type="button" onClick={check} disabled={!filled(value) || busy} className="lift t-callout flex h-10 items-center gap-1.5 rounded-full bg-ink px-5 font-semibold text-surface disabled:opacity-45">
                {busy ? <Spinner className="size-4" /> : <Check size={16} strokeWidth={2.6} aria-hidden="true" />} Check
              </button>
            )
          ) : button && !settling ? (
            <Link to={button.to} className={filledButton}>
              {button.text} <ArrowRight size={16} aria-hidden="true" />
            </Link>
          ) : (
            <button type="button" onClick={go} disabled={settling || next.isPending} className={filledButton}>
              {settling || next.isPending ? <Spinner className="size-4" /> : null} Next problem <ArrowRight size={16} aria-hidden="true" />
            </button>
          )}
        </>
      }>
      <Exercise a={a} x={x} n={(m?.similar_tried ?? 0) + (s.final && !settling ? 0 : 1)}>
        {isSelfItem(it) ? (
          <SelfCheck a={a} x={x} busy={busy} onSay={(right) => void run(() => calls.self(it.id, right))} />
        ) : s.final ? (
          <>
            <MarkNote result={s.result} marks={s.marks} parts={fields} mode="own" />
            <TheAnswer a={a} x={x} />
            {!over && !settling && s.result !== 'right' && <p className="t-subhead text-ink-2">Find the line where your work and the answer differ. Then try another problem.</p>}
          </>
        ) : (
          <>
            <AnswerInput parts={fields} choices={it.choices} form={it.form} value={value} onChange={setDraft} onEnter={check} disabled={busy} name="Your answer" autoFocus />
            <p className="t-footnote text-ink-3">{s.tries_left === 1 ? 'One try left.' : `${s.tries_left} tries.`} An answer in the wrong form, or one we can’t read, doesn’t use a try.</p>
            {!error && s.result && <MarkNote result={s.result} marks={s.marks} parts={fields} mode="own" triesLeft={s.tries_left} />}
          </>
        )}
        {error ? <ErrorNote error={error} /> : null}
        {next.isError && <SimilarError error={next.error} />}
        {s.final && !settling && over && (
          <div role="status" className="flex items-center gap-3 rounded-control border border-line bg-surface px-4 py-3">
            <Trophy size={20} className="shrink-0 text-watch" aria-hidden="true" />
            <p className="t-subhead min-w-0 flex-1 text-ink">
              {enough ? 'You solved three problems like your mistake. Well done!' : 'There are no more problems like this one. That is fine: this step is done.'}
              {m!.done && homework.data?.progress.done_in_app ? ' Your homework is done.' : ''}
            </p>
          </div>
        )}
      </Exercise>
    </Frame>
  );
}

function ErrorNote({ error }: { error: unknown }) {
  return (
    <p role="alert" className="t-subhead rounded-control bg-watch-tint px-3.5 py-2.5 text-ink">
      {errorText(error)}
    </p>
  );
}

/** A drawing or an explanation: the answer is open; the student says whether they got it. It never counts in a score. */
function SelfCheck({ a, x, busy, onSay }: { a: Attempt; x: AttemptItem; busy: boolean; onSay: (right: boolean) => void }) {
  const s = x.state;
  return (
    <div className="flex flex-col gap-3">
      <p className="t-subhead text-ink-2">Do this one on paper. Then compare your work with the answer.</p>
      <TheAnswer a={a} x={x} />
      {s.final ? (
        <p className="t-subhead flex items-center gap-2 text-ink">
          {s.result === 'right' ? <ThumbsUp size={16} className="text-good" aria-hidden="true" /> : <ThumbsDown size={16} className="text-watch" aria-hidden="true" />}
          {s.result === 'right' ? 'You said you got it.' : 'You said not yet. Look at it again later.'}
        </p>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          <span className="t-subhead font-bold text-ink">Did you get it?</span>
          <button type="button" disabled={busy} onClick={() => onSay(true)} className="inline-flex h-10 items-center gap-1.5 rounded-full border border-good/50 bg-good-tint px-4 text-[14px] font-bold text-ink disabled:opacity-50">
            <ThumbsUp size={15} className="text-good" aria-hidden="true" /> I got it
          </button>
          <button type="button" disabled={busy} onClick={() => onSay(false)} className="inline-flex h-10 items-center gap-1.5 rounded-full border border-line-strong bg-surface px-4 text-[14px] font-bold text-ink disabled:opacity-50">
            <ThumbsDown size={15} className="text-ink-2" aria-hidden="true" /> Not yet
          </button>
        </div>
      )}
      <p className="t-footnote text-ink-3">This one doesn’t count in your score.</p>
    </div>
  );
}

/** The XP the request that finished the attempt earned (the API sends it only in that response). */
function XpEarned({ a, className = '' }: { a: Attempt; className?: string }) {
  if (!a.xp_awarded) return null;
  return (
    <p className={`t-subhead inline-flex items-center gap-1.5 font-semibold text-good ${className}`}>
      <Trophy size={16} aria-hidden="true" /> +{a.xp_awarded} XP
    </p>
  );
}

function OwnSummary({ a, where, onBack, onOpen }: { a: Attempt; where: Where; onBack: () => void; onOpen: (n: number) => void }) {
  const counted = a.items.filter((x) => !isSelfItem(x.item));
  const right = counted.filter((x) => x.state.result === 'right' && x.state.final).length;
  const done = a.items.filter((x) => x.state.final).length;
  // The core homework's mistakes to revise next (spec 43.1).
  const map = useFoundationMap();
  const homework = a.kind === 'homework_core' ? homeworkOf(lessonsById(map.data).get(a.place)?.progress) : null;
  const revise = !!homework && mistakesLeft(homework) > 0;
  return (
    <div className="min-h-dvh bg-paper">
      <div className="rise mx-auto flex w-full max-w-[760px] flex-col gap-4 p-4 pb-12 sm:p-6 md:p-8">
        <button type="button" onClick={onBack} className="t-subhead inline-flex items-center gap-1.5 self-start font-semibold text-ink-2 hover:text-ink">
          <ArrowLeft size={16} aria-hidden="true" /> {where.backLabel}
        </button>
        <header className="rounded-card border border-line bg-surface p-5 md:p-6">
          <p className="t-micro text-ink-3">{where.sub}</p>
          <h1 className="text-[26px] font-semibold leading-8 tracking-[-0.02em] text-title">{where.title}</h1>
          <div className="mt-4 flex flex-wrap items-end gap-x-8 gap-y-3">
            <p>
              <span className="t-number text-[44px] leading-none text-ink tabular">{a.result?.correct ?? right}</span>
              <span className="t-title3 text-ink-2"> of {a.result?.total ?? counted.length} right</span>
            </p>
            {a.result && <Pill tone={a.result.percent >= 80 ? 'good' : a.result.percent >= 50 ? 'watch' : 'neutral'}>{a.result.percent}%</Pill>}
            <XpEarned a={a} />
            {!a.finished_at && (
              <p className="t-subhead text-ink-2">
                {done} of {a.items.length} done so far
              </p>
            )}
          </div>
          {a.due_at && <p className="t-footnote mt-2 text-ink-2">Due {dueLong(a.due_at)}</p>}
        </header>
        {revise && (
          <section className="flex flex-wrap items-center gap-x-4 gap-y-3 rounded-card border border-line-strong bg-surface p-4 md:p-5">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-[11px] bg-accent-tint text-accent">
              <Target size={20} aria-hidden="true" />
            </span>
            <span className="min-w-0 flex-1 basis-52">
              <span className="t-headline block text-ink">Next: revise your {homework.mistakes === 1 ? 'mistake' : `${homework.mistakes} mistakes`}</span>
              <span className="t-subhead block text-ink-2">See the solution, then solve problems like it. Your homework is done after that.</span>
            </span>
            <Link to={mistakesPath(a.place)} className="lift inline-flex h-11 items-center gap-1.5 rounded-full bg-primary px-5 text-[15px] font-bold text-on-primary hover:bg-primary-hover">
              Revise now <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </section>
        )}
        <ul className="flex flex-col gap-2.5">
          {a.items.map((x, k) => (
            <li key={x.item.id}>
              <button type="button" onClick={() => onOpen(k)} className="flex w-full items-start gap-3 rounded-card border border-line bg-surface p-3.5 text-left transition-colors hover:bg-surface-2">
                <span className="t-subhead flex size-8 shrink-0 items-center justify-center rounded-[9px] bg-paper-2 font-bold text-ink tabular">{k + 1}</span>
                <span className="flex min-w-0 flex-1 flex-col gap-1.5">
                  <span className="lx min-w-0 text-ink">
                    <Problem it={x.item} figures={a.figures} />
                  </span>
                  {x.state.final && (x.item.answer || x.item.answer_corrected) && (
                    <span className="t-footnote text-ink-2">
                      Answer: <AnswerOf answer={x.item.answer} corrected={x.item.answer_corrected} />
                    </span>
                  )}
                </span>
                <span className="shrink-0">
                  {isSelfItem(x.item) ? (
                    <Pill tone="neutral">{x.state.final ? (x.state.result === 'right' ? 'Got it' : 'Not yet') : 'To do'}</Pill>
                  ) : x.state.final ? (
                    <Pill tone={RESULT_PILL[x.state.result ?? 'blank']!.tone}>{RESULT_PILL[x.state.result ?? 'blank']!.text}</Pill>
                  ) : (
                    <Pill tone="neutral">To do</Pill>
                  )}
                </span>
              </button>
            </li>
          ))}
        </ul>
        <div className="flex flex-wrap gap-2.5">
          <button type="button" onClick={onBack} className={`inline-flex h-11 items-center gap-1.5 rounded-full px-5 text-[15px] font-bold ${revise ? 'border border-line-strong bg-surface text-ink hover:bg-surface-2' : 'lift bg-primary text-on-primary hover:bg-primary-hover'}`}>
            {where.backLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

// --- Tests ------------------------------------------------------------------------

const navTest = (parts: string[] | undefined): NavItem['state'] => (parts?.some((p) => p.trim()) ? 'answered' : 'blank');
/** What a test saves for an exercise: its parts, or nothing (an empty list) when every field is empty. */
const toSave = (parts: string[]) => (parts.some((p) => p.trim()) ? parts : []);

function TestRun({ a, where }: { a: Attempt; where: Where }) {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const calls = useAttemptCalls(a.id);
  const [drafts, setDrafts] = useState<Record<string, string[]>>(() => Object.fromEntries(a.items.map((x) => [x.item.id, x.state.parts.length ? x.state.parts : blankParts(x.item)])));
  const [i, setI] = useState(() =>
    Math.max(
      0,
      a.items.findIndex((x) => !x.state.parts.some((p) => p.trim())),
    ),
  );
  const [showNav, setShowNav] = useState(false);
  const [grouped, setGrouped] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [saved, setSaved] = useState<'saved' | 'saving' | 'failed'>('saved');
  const [timeUp, setTimeUp] = useState(() => a.deadline_at != null && Date.parse(a.deadline_at) <= Date.now());
  const total = a.items.length;
  const x = a.items[i]!;
  const it = x.item;

  // Seconds on each exercise: counted while it is on screen and the tab is in front.
  const seconds = useRef<Record<string, number>>(Object.fromEntries(a.items.map((y) => [y.item.id, y.state.seconds])));
  useEffect(() => {
    const id = it.id;
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') seconds.current[id] = Math.min(21600, (seconds.current[id] ?? 0) + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [it.id]);

  // Answers go to the server a moment after typing stops, and when the exercise changes.
  const draftsRef = useRef(drafts);
  useEffect(() => {
    draftsRef.current = drafts;
  }, [drafts]);
  const pending = useRef(new Set<string>());
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const flush = async () => {
    clearTimeout(timer.current);
    const ids = [...pending.current];
    pending.current.clear();
    const answers = Object.fromEntries(ids.map((id) => [id, toSave(draftsRef.current[id] ?? [])]));
    setSaved('saving');
    try {
      await calls.save(answers, { ...seconds.current });
      setSaved(pending.current.size ? 'saving' : 'saved');
    } catch (e) {
      ids.forEach((id) => pending.current.add(id));
      setSaved('failed');
      // Handed in elsewhere (another tab): show it as it is now.
      if (e instanceof ApiError && e.code === 'attempt_finished') void qc.invalidateQueries({ queryKey: ['foundation-attempt', a.id] });
    }
  };
  const flushOnHide = useEffectEvent(() => void flush());
  const change = (id: string, v: string[]) => {
    setDrafts((d) => ({ ...d, [id]: v }));
    pending.current.add(id);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => void flush(), 900);
  };
  // Leaving the page or hiding the tab saves what is there.
  useEffect(() => {
    const away = () => {
      if (document.visibilityState === 'hidden') flushOnHide();
    };
    document.addEventListener('visibilitychange', away);
    return () => {
      document.removeEventListener('visibilitychange', away);
      clearTimeout(timer.current);
    };
  }, []);

  const go = (n: number) => {
    void flush();
    setI(Math.max(0, Math.min(total - 1, n)));
  };
  const answered = a.items.filter((y) => navTest(drafts[y.item.id]) === 'answered').length;
  const blanks = total - answered;
  const handIn = async () => {
    setConfirm(false);
    setSubmitting(true);
    setError(null);
    clearTimeout(timer.current);
    pending.current.clear();
    try {
      const answers = Object.fromEntries(a.items.map((y) => [y.item.id, toSave(drafts[y.item.id] ?? [])]));
      await calls.submit(answers, { ...seconds.current });
    } catch (e) {
      setError(e);
    } finally {
      setSubmitting(false);
    }
  };
  const askHandIn = () => (blanks > 0 ? setConfirm(true) : void handIn());
  const isLast = i === total - 1;
  const handInButton = (cls = '') => (
    <button type="button" onClick={() => (setShowNav(false), askHandIn())} disabled={submitting} className={`lift t-callout flex h-10 items-center justify-center gap-1.5 rounded-full bg-primary px-5 font-semibold text-on-primary hover:bg-primary-hover disabled:opacity-60 ${cls}`}>
      {submitting && <Spinner className="size-4" />} Hand in
    </button>
  );

  return (
    <>
      <Frame
        where={where}
        onBack={() => {
          void flush();
          void navigate(where.back);
        }}
        backLabel={a.deadline_at ? 'Go back: your answers are saved, and the clock keeps running' : 'Go back: your answers are saved'}
        middle={
          a.deadline_at ? (
            <Clock deadline={Date.parse(a.deadline_at)} onEnd={() => setTimeUp(true)} spent={0} paused={false} onPause={() => undefined} />
          ) : (
            <div className="flex flex-col items-center">
              <span className="t-subhead font-bold text-ink lg:hidden">{where.title}</span>
              <span className="t-caption font-semibold text-ink-2 tabular">
                {answered} of {total} answered
              </span>
            </div>
          )
        }
        footer={
          <>
            <div className="absolute inset-x-0 -top-px h-[3px] bg-track" role="progressbar" aria-label="Answered" aria-valuemin={0} aria-valuemax={total} aria-valuenow={answered}>
              <div className="h-full rounded-r-full bg-primary transition-[width] duration-300 motion-reduce:transition-none" style={{ width: `${(100 * answered) / total}%` }} />
            </div>
            <div className="flex min-w-0 flex-1 items-center gap-2">
              <button type="button" onClick={() => go(i - 1)} disabled={i === 0} className="t-callout flex h-10 items-center gap-1 rounded-full border border-line-strong px-3 font-semibold text-ink hover:bg-paper-2 disabled:opacity-40 sm:px-4">
                <ArrowLeft size={16} aria-hidden="true" /> <span className="hidden sm:inline">Back</span>
              </button>
              <span className="t-caption hidden font-medium text-ink-3 md:inline" aria-live="polite">
                {saved === 'saving' ? 'Saving…' : saved === 'failed' ? 'Not saved yet. It will try again.' : 'Saved'}
              </span>
            </div>
            <button type="button" onClick={() => setShowNav((v) => !v)} aria-haspopup="dialog" aria-expanded={showNav} className="t-subhead tabular flex h-10 items-center gap-1.5 rounded-[10px] bg-test-rule px-3 font-semibold text-white sm:px-4">
              <span className="hidden sm:inline">Exercise </span>
              {i + 1} of {total}
              <ChevronUp size={16} strokeWidth={2} aria-hidden="true" className={`transition-transform ${showNav ? 'rotate-180' : ''}`} />
            </button>
            <div className="flex min-w-0 flex-1 justify-end">
              {isLast ? (
                handInButton()
              ) : (
                <button type="button" onClick={() => go(i + 1)} className="lift t-callout flex h-10 items-center gap-1 rounded-full bg-primary px-5 font-semibold text-on-primary hover:bg-primary-hover">
                  Next <ArrowRight size={16} aria-hidden="true" />
                </button>
              )}
            </div>
            {showNav && (
              <Navigator
              review={false}
                items={a.items.map((y, k) => ({ n: k + 1, state: navTest(drafts[y.item.id]), marked: false }))}
                current={i + 1}
                checked={false}
                grouped={grouped}
                onGrouped={setGrouped}
                onClose={() => setShowNav(false)}
                onGo={(n) => {
                  go(n - 1);
                  setShowNav(false);
                }}
                footer={handInButton('w-full')}
              />
            )}
          </>
        }>
        {timeUp && (
          <div className="mb-4 flex items-start gap-2.5 rounded-control bg-watch-tint px-4 py-3" role="status">
            <Clock3 size={18} className="mt-0.5 shrink-0 text-watch" aria-hidden="true" />
            <p className="t-subhead text-ink">The time is up. You can still finish and hand it in: it will be marked as late.</p>
          </div>
        )}
        {i === 0 && !timeUp && (
          <p className="t-subhead mb-4 text-ink-2">
            {a.kind === 'level_check' || a.kind === 'stop_level_check'
              ? `Answer every exercise, then hand it in. It is marked when you hand it in. You need ${a.pass_percent ?? 80}% to pass.`
              : `${a.time_limit_minutes ? `${a.time_limit_minutes} minutes. ` : ''}Answer every exercise, then hand it in. It is practice: it doesn’t count for your grades.`}
          </p>
        )}
        <Exercise key={it.id} a={a} x={x} n={i + 1}>
          {isSelfItem(it) ? (
            <p className="t-subhead text-ink-2">This one is done on paper. It doesn’t count in the score.</p>
          ) : (
            <AnswerInput parts={fieldsOf(it)} choices={it.choices} form={it.form} value={drafts[it.id] ?? blankParts(it)} onChange={(v) => change(it.id, v)} onEnter={() => (isLast ? askHandIn() : go(i + 1))} name={`Your answer to exercise ${i + 1}`} autoFocus />
          )}
          {error ? <ErrorNote error={error} /> : null}
        </Exercise>
      </Frame>
      {/* Outside the frame: the scrolling page's animation would keep it under the footer. */}
      {confirm && (
        <Modal
          title="Hand it in now?"
          onClose={() => setConfirm(false)}
          width={440}
          footer={
            <>
              <button type="button" onClick={() => setConfirm(false)} className="h-10 rounded-full border border-line-strong px-4 text-[14px] font-bold text-ink hover:bg-surface-2">
                Keep going
              </button>
              <button type="button" onClick={() => void handIn()} className="lift h-10 rounded-full bg-primary px-4 text-[14px] font-bold text-on-primary">
                Hand in
              </button>
            </>
          }>
          <p className="t-subhead text-ink-2">
            {blanks} {blanks === 1 ? 'exercise is' : 'exercises are'} still blank. A blank answer counts as wrong.
          </p>
        </Modal>
      )}
    </>
  );
}

// --- A test's result -----------------------------------------------------------

function Results({ a, where }: { a: Attempt; where: Where }) {
  const navigate = useNavigate();
  const start = useStartAttempt();
  const r = a.result;
  const stop = a.kind === 'stop_level_check';
  const level = a.kind === 'level_check' || stop;
  const passed = r?.passed ?? false;
  const wrong = a.items.filter((x) => !isSelfItem(x.item) && x.state.result !== 'right');
  const again = (kind: 'level_check' | 'extra_practice') => start.mutate({ kind: stop ? 'stop_level_check' : kind, place: a.place }, { onSuccess: (n) => void navigate(`/foundation/attempts/${n.id}`, { replace: true }) });
  const startError = start.error instanceof ApiError && start.error.code === 'no_extra_practice' ? 'There are no more exercises like these right now. Go back to the steps you missed, then try the level check again.' : start.error ? errorText(start.error) : null;
  return (
    <div className="min-h-dvh bg-paper">
      <div className="rise mx-auto flex w-full max-w-[760px] flex-col gap-4 p-4 pb-12 sm:p-6 md:p-8">
        <Link to={where.back} className="t-subhead inline-flex items-center gap-1.5 self-start font-semibold text-ink-2 hover:text-ink">
          <ArrowLeft size={16} aria-hidden="true" /> {where.backLabel}
        </Link>
        <header className="rounded-card border border-line bg-surface p-5 md:p-6">
          <p className="t-micro text-ink-3">{where.sub}</p>
          <h1 className="text-[26px] font-semibold leading-8 tracking-[-0.02em] text-title">{where.title}</h1>
          {r && (
            <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-3">
              <span className={`flex size-[76px] shrink-0 items-center justify-center rounded-full text-[26px] font-bold tabular ${passed ? 'bg-good-tint text-good' : 'bg-watch-tint text-watch'}`}>{r.percent}%</span>
              <div className="min-w-0">
                <p className="t-title3 text-ink">
                  {r.correct} of {r.total} right
                </p>
                {r.passed != null && <p className="t-subhead text-ink-2">{r.passed ? `Passed. You needed ${a.pass_percent}%.` : `Not passed yet. You need ${a.pass_percent}% to pass.`}</p>}
                {a.late && <p className="t-subhead text-ink-2">Handed in after the time limit, and marked all the same.</p>}
                <XpEarned a={a} className="mt-2" />
              </div>
            </div>
          )}
          <div className="mt-5 flex flex-wrap gap-2.5">
            {level && !stop && !passed && wrong.length > 0 && (
              <button type="button" onClick={() => again('extra_practice')} disabled={start.isPending} className="lift inline-flex h-10 items-center gap-1.5 rounded-full bg-primary px-4 text-[14px] font-bold text-on-primary hover:bg-primary-hover disabled:opacity-60">
                <Dumbbell size={16} aria-hidden="true" /> More practice
              </button>
            )}
            {level && (
              <button
                type="button"
                onClick={() => again('level_check')}
                disabled={start.isPending}
                className={`inline-flex h-10 items-center gap-1.5 rounded-full px-4 text-[14px] font-bold disabled:opacity-60 ${passed ? 'border border-line-strong bg-surface text-ink hover:bg-surface-2' : 'border border-line-strong bg-surface text-ink hover:bg-surface-2'}`}>
                <RotateCcw size={15} aria-hidden="true" /> Try the level check again
              </button>
            )}
            <Link to={where.back} className={`inline-flex h-10 items-center gap-1.5 rounded-full px-4 text-[14px] font-bold ${level && !passed ? 'text-accent hover:underline' : 'lift bg-primary text-on-primary hover:bg-primary-hover'}`}>
              {where.backLabel}
            </Link>
          </div>
          {startError && (
            <p role="alert" className="t-subhead mt-3 rounded-control bg-watch-tint px-3.5 py-2.5 text-ink">
              {startError}
            </p>
          )}
          {level && !passed && wrong.length > 0 && <p className="t-footnote mt-3 text-ink-2">{stop ? 'Each wrong answer below links to the lesson step that teaches it. A new try has new exercises of the same kind.' : 'Each wrong answer below links to the step that teaches it. A new try of the level check has new exercises of the same kind.'}</p>}
          {stop && passed && <p className="t-footnote mt-3 text-ink-2">If this level check counts for the lesson (the extra stop says so) and every question was new to you, the lesson’s level check is passed too.</p>}
        </header>
        <ol className="flex flex-col gap-3">
          {a.items.map((x, k) => (
            <li key={x.item.id}>
              <ResultItem a={a} x={x} n={k + 1} />
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}

function ResultItem({ a, x, n }: { a: Attempt; x: AttemptItem; n: number }) {
  const s = x.state;
  const self = isSelfItem(x.item);
  const pill = RESULT_PILL[s.result ?? 'blank']!;
  const set = a.sets[x.item.set];
  return (
    <article className={`overflow-hidden rounded-card border bg-surface ${s.result === 'right' ? 'border-line' : self ? 'border-line' : 'border-bad/30'}`}>
      <header className="flex flex-wrap items-center gap-2 border-b border-line px-4 py-2.5">
        <span className="t-subhead flex size-7 items-center justify-center rounded-[8px] bg-paper-2 font-bold text-ink tabular">{n}</span>
        {self ? (
          <Pill tone="neutral">On paper, not counted</Pill>
        ) : (
          <Pill tone={pill.tone}>
            {s.result === 'right' ? <Check size={12} strokeWidth={3} aria-hidden="true" /> : s.result === 'blank' ? <CircleHelp size={12} aria-hidden="true" /> : <X size={12} strokeWidth={3} aria-hidden="true" />}
            {pill.text}
          </Pill>
        )}
        {(a.kind === 'level_check' || (a.kind === 'stop_level_check' && x.item.lesson)) && s.result !== 'right' && !self && x.item.step != null && (
          <Link to={`/foundation/lessons/${a.kind === 'stop_level_check' ? x.item.lesson : a.place}?step=${x.item.step}`} className="t-footnote ml-auto inline-flex items-center gap-1 font-bold text-accent hover:underline">
            Back to step {x.item.step} <ArrowRight size={13} aria-hidden="true" />
          </Link>
        )}
      </header>
      <div className="flex flex-col gap-3 p-4">
        <div className="lx min-w-0 text-ink">
          {set && (
            <p className="t-footnote text-ink-2">
              <Rich text={set.instruction} />
            </p>
          )}
          <Problem it={x.item} figures={a.figures} />
        </div>
        {!self && (
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 rounded-control bg-paper-2 px-4 py-2.5">
            <span className="t-micro text-ink-2">Your answer</span>
            <div className="min-w-0 flex-1 text-ink">
              <Typed x={x} />
            </div>
          </div>
        )}
        {(s.result === 'form' || s.result === 'unreadable') && <MarkNote result={s.result} marks={s.marks} parts={fieldsOf(x.item)} mode="test" />}
        <TheAnswer a={a} x={x} />
      </div>
    </article>
  );
}
