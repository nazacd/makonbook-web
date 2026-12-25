import { useQueryClient } from '@tanstack/react-query';
import { Check, Shuffle, X } from 'lucide-react';
import { useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type ReactNode } from 'react';

import { ApiError } from '@/api/client';
import { noteAiRefusal } from '@/api/consent';
import { describeError } from '@/api/errors';
import { checkRemix, requestRemix, useTutorRefresh, type RemixLevel, type TutorRemix } from '@/api/tutor';
import { Panda } from '@/components/mascot/Panda';
import { AnswerChoice } from '@/components/practice/AnswerChoice';
import { GridInInput } from '@/components/practice/GridInInput';
import { RichContent } from '@/components/practice/RichContent';
import { useDialog } from '@/lib/dialog';
import { formatDate, schoolDate } from '@/lib/schedule';

import { ReportAnswer } from './ReportAnswer';

// A remix (spec 34.1, after OnePrep's): a new question on the same skill,
// shown in place of the question it came from. While Mako makes it the
// question area takes on SATMAKON purple (`RemixWash`); then the new
// question rises where the old one was, is answered and checked, and shows
// its key and explanation. Before it is made the student sets how hard it is
// against the question (`RemixPicker`, OnePrep's "Difficulty of variant"). Remixes other students had are free; Mako makes a
// student a new one within an allowance (429 remix_limit says when the next
// is). Before the question is answered too: a new question says nothing of
// this one's answer.

const NO_IMAGES = {};
const NO_LINKS = {} as Parameters<typeof RichContent>[0]['links'];
const LETTERS = ['A', 'B', 'C', 'D'];
/** The wash stays at least this long, so a remix from the pool doesn't flash. */
const MIN_MS = 1100;

export type RemixState = { status: 'idle' } | { status: 'making' } | { status: 'ready'; remix: TutorRemix } | { status: 'error'; error: unknown; at: number };

export type RemixControl = ReturnType<typeof useRemix>;

/** Asks for remixes of a question and checks them. */
export function useRemix(questionId: string, assessmentId?: string) {
  const [state, setState] = useState<RemixState>({ status: 'idle' });
  const [answer, setAnswer] = useState('');
  const [checking, setChecking] = useState(false);
  const [checkError, setCheckError] = useState<unknown>(null);
  const turn = useRef(0); // the newest request wins; closing drops one that answers late
  const lastLevel = useRef<RemixLevel>('same'); // a retry asks for the same again
  const refresh = useTutorRefresh();
  const queryClient = useQueryClient();

  const start = async (chosen?: RemixLevel) => {
    const level = chosen ?? lastLevel.current;
    lastLevel.current = level;
    const mine = ++turn.current;
    setState({ status: 'making' });
    setAnswer('');
    setCheckError(null);
    const started = Date.now();
    try {
      const remix = await requestRemix(questionId, assessmentId, level);
      const wait = MIN_MS - (Date.now() - started);
      if (wait > 0) await new Promise((r) => setTimeout(r, wait));
      if (mine === turn.current) setState({ status: 'ready', remix });
    } catch (error) {
      noteAiRefusal(queryClient, error);
      if (mine === turn.current) setState({ status: 'error', error, at: Date.now() });
    }
  };

  const check = async () => {
    if (state.status !== 'ready' || state.remix.answered || !answer.trim() || checking) return;
    const mine = turn.current;
    setChecking(true);
    setCheckError(null);
    try {
      const remix = await checkRemix(state.remix.id, answer.trim());
      if (mine === turn.current) setState({ status: 'ready', remix });
      void refresh();
    } catch (e) {
      if (mine === turn.current) setCheckError(e);
    } finally {
      setChecking(false);
    }
  };

  const close = () => {
    turn.current++;
    setState({ status: 'idle' });
    setAnswer('');
    setCheckError(null);
  };

  const remix = state.status === 'ready' ? state.remix : null;
  return { state, remix, answer, setAnswer, start, check, checking, checkError, close };
}

/** Whether trying the same remix again may work (a bad remix, a model that didn't answer, the network). */
export function remixRetryable(error: unknown): boolean {
  return !(error instanceof ApiError) || error.code === 'remix_failed' || error.code === 'tutor_unavailable' || error.status >= 500;
}

/** What a failed remix says. */
export function remixErrorText(error: unknown, at: number): string {
  if (error instanceof ApiError) {
    if (error.code === 'not_remixable') return 'This question has a figure, so Mako can’t remix it yet.';
    if (error.code === 'remix_failed') return 'Mako’s remix didn’t come out right this time. Try again.';
    if (error.code === 'tutor_unavailable') return 'Mako can’t make a remix right now. Try again in a little while.';
    if (error.code === 'tutor_busy') return 'Mako has had a very busy day. Try a remix again tomorrow.';
    if (error.code === 'tutor_off') return 'Remixes aren’t on while this is being taken.';
    if (error.code === 'remix_limit') {
      return error.retryAfter
        ? `You’ve had your new remix for now. Mako can make you another on ${formatDate(schoolDate(at + error.retryAfter * 1000))}.`
        : 'You’ve had your new remix for now. Mako can make you another in a few days.';
    }
  }
  return describeError(error);
}

/** The purple wash over the question area while Mako makes a remix. */
export function RemixWash() {
  return (
    <div className="remix-wash" role="status" aria-live="polite">
      <div className="remix-pill flex items-center gap-2.5 rounded-full border border-accent/25 bg-surface py-1.5 pl-1.5 pr-4 shadow-[0_12px_32px_-12px_rgba(62,0,142,.55)]">
        <span className="relative size-9 shrink-0 overflow-hidden rounded-full bg-accent-tint">
          <Panda className="absolute left-1/2 top-0.5 w-[38px] -translate-x-1/2" initial="thinking" gaze={false} label="" />
        </span>
        <span className="t-subhead font-semibold text-accent">Mako is remixing the question…</span>
      </div>
    </div>
  );
}

const LEVELS: { level: RemixLevel; label: string }[] = [
  { level: 'easier', label: 'Slightly easier' },
  { level: 'same', label: 'Same' },
  { level: 'harder', label: 'Slightly harder' },
];
const LEVEL_KEY = 'mb.remix.level';

function savedLevel(): RemixLevel {
  try {
    const v = localStorage.getItem(LEVEL_KEY);
    if (v === 'easier' || v === 'same' || v === 'harder') return v;
  } catch {
    // No storage: the same.
  }
  return 'same';
}

/** The tag a remix wears beside its number, with how hard it is when not the same. */
export function RemixTag({ level }: { level?: RemixLevel }) {
  return (
    <span className="t-caption flex h-6 shrink-0 items-center gap-1 rounded-full bg-accent-tint px-2 font-bold text-accent">
      <Shuffle size={12} strokeWidth={2.4} aria-hidden="true" /> Remixed{level === 'easier' ? ', easier' : level === 'harder' ? ', harder' : ''}
    </span>
  );
}

/**
 * Before a remix (after OnePrep's): how hard against the question, on a
 * three-stop slider from slightly easier through the same to slightly
 * harder, then Generate. A popover placed by `className` beside the button
 * that opened it; the choice is remembered in this browser.
 */
export function RemixPicker({ onGenerate, onClose, className = '' }: { onGenerate: (level: RemixLevel) => void; onClose: () => void; className?: string }) {
  const [level, setLevel] = useState<RemixLevel>(savedLevel);
  const [about, setAbout] = useState(false);
  const box = useDialog<HTMLDivElement>(onClose);
  const at = LEVELS.findIndex((l) => l.level === level);
  const generate = () => {
    try {
      localStorage.setItem(LEVEL_KEY, level);
    } catch {
      // Not remembered: fine.
    }
    onGenerate(level);
  };
  const onKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    const step = e.key === 'ArrowLeft' || e.key === 'ArrowDown' ? -1 : e.key === 'ArrowRight' || e.key === 'ArrowUp' ? 1 : 0;
    if (!step) return;
    e.preventDefault();
    const next = Math.max(0, Math.min(LEVELS.length - 1, at + step));
    setLevel(LEVELS[next]!.level);
    e.currentTarget.querySelectorAll<HTMLButtonElement>('[role="radio"]')[next]?.focus();
  };
  return (
    <>
      <div className="fixed inset-0 z-30" aria-hidden="true" onClick={onClose} />
      <div ref={box} tabIndex={-1} role="dialog" aria-label="Remix this question" className={`pop absolute z-40 w-[288px] rounded-panel border border-line bg-paper p-4 text-left shadow-[0_16px_48px_-12px_rgba(0,0,0,0.35)] outline-none ${className}`}>
        <p className="t-headline text-ink">Difficulty of the remix</p>
        <div role="radiogroup" aria-label="Difficulty of the remix" onKeyDown={onKeyDown} className="relative mx-3.5 mt-4 h-7">
          <div className="absolute inset-x-0 top-1/2 h-2.5 -translate-y-1/2 rounded-full" style={{ background: 'linear-gradient(90deg, var(--color-fill-good), var(--color-fill-watch), var(--color-orange))' }} />
          {LEVELS.map((l, k) => (
            <button
              key={l.level}
              type="button"
              role="radio"
              aria-checked={k === at}
              aria-label={l.label}
              tabIndex={k === at ? 0 : -1}
              onClick={() => setLevel(l.level)}
              style={{ left: `${k * 50}%` }}
              className="absolute top-0 -ml-3.5 flex size-7 items-center justify-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-accent">
              <span className={`rounded-full transition-all ${k === at ? 'size-6 border-[3px] border-ink bg-paper shadow-[0_2px_6px_rgba(0,0,0,.25)]' : 'size-2 bg-paper/90'}`} />
            </button>
          ))}
        </div>
        <div className="t-caption mt-1.5 grid grid-cols-3 text-ink-2">
          {LEVELS.map((l, k) => (
            <button key={l.level} type="button" tabIndex={-1} onClick={() => setLevel(l.level)} className={`${k === 0 ? 'text-left' : k === 1 ? 'text-center' : 'text-right'} ${k === at ? 'font-bold text-ink' : ''}`}>
              {l.label}
            </button>
          ))}
        </div>
        <button type="button" onClick={generate} className="lift t-callout mt-4 flex h-10 w-full items-center justify-center gap-2 rounded-full bg-primary font-semibold text-on-primary hover:bg-primary-hover">
          <Shuffle size={16} aria-hidden="true" /> Generate
        </button>
        <button type="button" onClick={() => setAbout((v) => !v)} aria-expanded={about} className="t-footnote mt-2.5 w-full text-center font-semibold text-accent hover:underline">
          What is remixing?
        </button>
        {about && (
          <p className="t-footnote mt-2 text-ink-2">
            Mako writes a new question on the same skill, as hard as you choose, for you to try at once. It takes this question’s place until you go back to it. Remixes other students have had are always there; a brand new one comes from your allowance.
          </p>
        )}
      </div>
    </>
  );
}

/**
 * A remix as it is taken: the passage (unless the page shows it beside),
 * what it asks, the choices or a typed answer, and once checked whether it
 * was right, its key and the explanation.
 */
export function RemixBody({ ctl, passage = true, large = true }: { ctl: RemixControl; passage?: boolean; large?: boolean }) {
  const remix = ctl.remix;
  if (!remix) return null;
  const done = remix.answered;
  const size = large ? 'rich rich-lg' : 'rich t-body';
  return (
    <>
      {passage && remix.passage && <RichContent text={remix.passage} images={NO_IMAGES} links={NO_LINKS} className={`${size} mb-5 border-b border-line pb-5 text-ink`} />}
      <RichContent text={remix.stem} images={NO_IMAGES} links={NO_LINKS} className={`${size} text-ink`} />
      {remix.type === 'mcq' ? (
        <div className="mt-5 flex flex-col gap-3" role="radiogroup" aria-label="Answer choices">
          {LETTERS.filter((l) => remix.choices[l] != null).map((l) => (
            <AnswerChoice
              key={l}
              letter={l}
              content={<RichContent text={remix.choices[l]} images={NO_IMAGES} links={NO_LINKS} displayMath className="rich" />}
              selected={(done?.answer ?? ctl.answer).toUpperCase() === l}
              eliminated={false}
              crossOut={false}
              locked={!!done}
              result={done ? (l === done.correct_answer ? 'right' : l === done.answer.toUpperCase() && !done.correct ? 'wrong' : undefined) : undefined}
              onSelect={() => ctl.setAnswer(ctl.answer === l ? '' : l)}
              onToggleEliminate={() => {}}
            />
          ))}
        </div>
      ) : (
        <div className="mt-5 max-w-xs">
          <p className="t-micro mb-2 text-ink-3">Your answer</p>
          <GridInInput value={done?.answer ?? ctl.answer} onChange={(v) => !done && ctl.setAnswer(v)} />
        </div>
      )}
      {done && (
        <section className={`rise mt-5 rounded-card border p-4 ${done.correct ? 'border-good/40 bg-good-tint/60' : 'border-bad/40 bg-bad-tint/60'}`} aria-live="polite">
          <p className="t-headline flex flex-wrap items-center gap-2 text-ink">
            <span className={`flex size-6 items-center justify-center rounded-full text-brand ${done.correct ? 'bg-good' : 'bg-bad'}`}>
              {done.correct ? <Check size={14} strokeWidth={3.2} aria-hidden="true" /> : <X size={14} strokeWidth={3.2} aria-hidden="true" />}
            </span>
            {done.correct ? 'Right' : 'Not quite'}
            <span className="t-subhead font-medium text-ink-2">
              The answer is <b className="font-bold text-ink">{done.correct_answer}</b>
            </span>
          </p>
          <div className="mt-3 border-t border-line pt-3">
            <p className="t-micro mb-1.5 text-ink-3">Explanation</p>
            <RichContent text={done.explanation} images={NO_IMAGES} links={NO_LINKS} className="rich t-subhead text-ink" />
          </div>
        </section>
      )}
      <ReportAnswer key={remix.id} answer={{ remix_id: remix.id }} what="question" />
      {ctl.checkError != null && <p className="t-caption mt-4 rounded-[10px] bg-bad-tint px-3 py-2 text-bad">{describeError(ctl.checkError)}</p>}
    </>
  );
}

/** A remix's passage, for the left column of a laptop's two. */
export function RemixPassage({ remix }: { remix: TutorRemix }) {
  return remix.passage ? <RichContent text={remix.passage} images={NO_IMAGES} links={NO_LINKS} className="rich rich-lg text-ink" /> : null;
}

/** A note in place of the remix when one couldn't be had. */
export function RemixNote({ text, onClose, onRetry }: { text: string; onClose: () => void; onRetry?: () => void }) {
  return (
    <div className="rise mb-4 flex items-start gap-3 rounded-[14px] border border-accent/25 bg-accent-tint/60 px-3.5 py-3" role="status">
      <Shuffle size={17} className="mt-0.5 shrink-0 text-accent" aria-hidden="true" />
      <p className="t-subhead min-w-0 flex-1 text-ink">{text}</p>
      {onRetry && (
        <button type="button" onClick={onRetry} className="t-footnote shrink-0 font-semibold text-accent hover:underline">
          Try again
        </button>
      )}
      <button type="button" onClick={onClose} aria-label="Dismiss" className="-m-1 flex size-7 shrink-0 items-center justify-center rounded-full text-ink-2 hover:bg-surface hover:text-ink">
        <X size={15} aria-hidden="true" />
      </button>
    </div>
  );
}

/**
 * A remix under a question in a list or a review (no footer there to hold
 * its buttons): the wash over a space while it is made, then the remix with
 * Check, Another remix, Ask Mako and Close.
 */
export function RemixInline({ ctl, onAsk, actions }: { ctl: RemixControl; /** Left out while Mako is off. */ onAsk?: () => void; actions?: ReactNode }) {
  const [picking, setPicking] = useState(false);
  const s = ctl.state;
  if (s.status === 'idle') return null;
  if (s.status === 'error') {
    const failed = remixRetryable(s.error);
    return (
      <div className="mt-3">
        <RemixNote text={remixErrorText(s.error, s.at)} onClose={ctl.close} onRetry={failed ? () => void ctl.start() : undefined} />
      </div>
    );
  }
  const remix = ctl.remix;
  return (
    <section className="relative mt-3 min-h-44 overflow-hidden rounded-card border border-accent/30 bg-paper" aria-label="A remixed question">
      {s.status === 'making' && <RemixWash />}
      {remix && (
        <div key={remix.id} className="rise p-4 sm:p-5">
          <div className="mb-4 flex items-center gap-2">
            <RemixTag level={remix.difficulty} />
            <span className="t-caption min-w-0 flex-1 truncate text-ink-3">
              {remix.domain}, {remix.skill}
            </span>
            <button type="button" onClick={ctl.close} aria-label="Close the remix" className="flex size-8 items-center justify-center rounded-full text-ink-2 hover:bg-paper-2 hover:text-ink">
              <X size={17} aria-hidden="true" />
            </button>
          </div>
          <RemixBody ctl={ctl} large={false} />
          <div className="mt-4 flex flex-wrap items-center gap-2">
            {onAsk && <button type="button" onClick={onAsk} className="t-footnote flex h-9 items-center gap-1.5 rounded-full border border-line-strong bg-surface pl-1.5 pr-3.5 font-semibold text-ink hover:border-accent hover:text-accent">
              <span className="relative size-6 overflow-hidden rounded-full bg-accent-tint">
                <Panda className="absolute left-1/2 top-px w-[25px] -translate-x-1/2" gaze={false} label="" initial="happy" />
              </span>
              Ask Mako
            </button>}
            {actions}
            <span className="relative ml-auto flex gap-2">
              {remix.answered ? onAsk && (
                <button type="button" onClick={() => setPicking((v) => !v)} aria-expanded={picking} className="lift t-footnote flex h-9 items-center gap-1.5 rounded-full bg-primary px-4 font-semibold text-on-primary hover:bg-primary-hover">
                  <Shuffle size={14} aria-hidden="true" /> Another remix
                </button>
              ) : (
                <button type="button" onClick={() => void ctl.check()} disabled={!ctl.answer.trim() || ctl.checking} className="lift t-footnote flex h-9 items-center gap-1.5 rounded-full bg-ink px-4 font-semibold text-surface disabled:opacity-50">
                  {ctl.checking ? 'Checking…' : 'Check'} <Check size={15} aria-hidden="true" />
                </button>
              )}
              {picking && (
                <RemixPicker
                  className="bottom-[calc(100%+10px)] right-0"
                  onClose={() => setPicking(false)}
                  onGenerate={(level) => {
                    setPicking(false);
                    void ctl.start(level);
                  }}
                />
              )}
            </span>
          </div>
        </div>
      )}
    </section>
  );
}
