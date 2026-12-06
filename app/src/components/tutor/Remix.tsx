import { Check, Shuffle, X } from 'lucide-react';
import { useRef, useState, type ReactNode } from 'react';

import { ApiError } from '@/api/client';
import { describeError } from '@/api/errors';
import { checkRemix, requestRemix, useTutorRefresh, type TutorRemix } from '@/api/tutor';
import { Panda } from '@/components/mascot/Panda';
import { AnswerChoice } from '@/components/practice/AnswerChoice';
import { GridInInput } from '@/components/practice/GridInInput';
import { RichContent } from '@/components/practice/RichContent';
import { formatDate, schoolDate } from '@/lib/schedule';

// A remix (spec 34.1, after OnePrep's): a new question on the same skill,
// shown in place of the question it came from. While Mako makes it the
// question area takes on SATMAKON purple (`RemixWash`); then the new
// question rises where the old one was, is answered and checked, and shows
// its key and explanation. Remixes other students had are free; Mako makes a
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
  const refresh = useTutorRefresh();

  const start = async () => {
    const mine = ++turn.current;
    setState({ status: 'making' });
    setAnswer('');
    setCheckError(null);
    const started = Date.now();
    try {
      const remix = await requestRemix(questionId, assessmentId);
      const wait = MIN_MS - (Date.now() - started);
      if (wait > 0) await new Promise((r) => setTimeout(r, wait));
      if (mine === turn.current) setState({ status: 'ready', remix });
    } catch (error) {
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

/** What a failed remix says. */
export function remixErrorText(error: unknown, at: number): string {
  if (error instanceof ApiError) {
    if (error.code === 'not_remixable') return 'This question has a figure, so Mako can’t remix it yet.';
    if (error.code === 'remix_failed') return 'Mako’s remix didn’t come out right this time. Try again.';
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

/** The tag a remix wears beside its number. */
export function RemixTag() {
  return (
    <span className="t-caption flex h-6 items-center gap-1 rounded-full bg-accent-tint px-2 font-bold text-accent">
      <Shuffle size={12} strokeWidth={2.4} aria-hidden="true" /> Remixed
    </span>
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
export function RemixInline({ ctl, onAsk, actions }: { ctl: RemixControl; onAsk: () => void; actions?: ReactNode }) {
  const s = ctl.state;
  if (s.status === 'idle') return null;
  if (s.status === 'error') {
    const failed = s.error instanceof ApiError && s.error.code === 'remix_failed';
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
            <RemixTag />
            <span className="t-caption min-w-0 flex-1 truncate text-ink-3">
              {remix.domain}, {remix.skill}
            </span>
            <button type="button" onClick={ctl.close} aria-label="Close the remix" className="flex size-8 items-center justify-center rounded-full text-ink-2 hover:bg-paper-2 hover:text-ink">
              <X size={17} aria-hidden="true" />
            </button>
          </div>
          <RemixBody ctl={ctl} large={false} />
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <button type="button" onClick={onAsk} className="t-footnote flex h-9 items-center gap-1.5 rounded-full border border-line-strong bg-surface pl-1.5 pr-3.5 font-semibold text-ink hover:border-accent hover:text-accent">
              <span className="relative size-6 overflow-hidden rounded-full bg-accent-tint">
                <Panda className="absolute left-1/2 top-px w-[25px] -translate-x-1/2" gaze={false} label="" initial="happy" />
              </span>
              Ask Mako
            </button>
            {actions}
            <span className="ml-auto flex gap-2">
              {remix.answered ? (
                <button type="button" onClick={() => void ctl.start()} className="lift t-footnote flex h-9 items-center gap-1.5 rounded-full bg-primary px-4 font-semibold text-on-primary hover:bg-primary-hover">
                  <Shuffle size={14} aria-hidden="true" /> Another remix
                </button>
              ) : (
                <button type="button" onClick={() => void ctl.check()} disabled={!ctl.answer.trim() || ctl.checking} className="lift t-footnote flex h-9 items-center gap-1.5 rounded-full bg-ink px-4 font-semibold text-surface disabled:opacity-50">
                  {ctl.checking ? 'Checking…' : 'Check'} <Check size={15} aria-hidden="true" />
                </button>
              )}
            </span>
          </div>
        </div>
      )}
    </section>
  );
}
