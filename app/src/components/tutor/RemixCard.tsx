import { useQuery } from '@tanstack/react-query';
import { Check, Shuffle, X } from 'lucide-react';
import { useEffect, useState } from 'react';

import { ApiError } from '@/api/client';
import { describeError } from '@/api/errors';
import { checkRemix, requestRemix, useTutorRefresh, type TutorRemix } from '@/api/tutor';
import { Panda } from '@/components/mascot/Panda';
import { AnswerChoice } from '@/components/practice/AnswerChoice';
import { GridInInput } from '@/components/practice/GridInInput';
import { RichContent } from '@/components/practice/RichContent';
import { formatDate, schoolDate } from '@/lib/schedule';

import { MakoPanel } from './MakoPanel';

// A remix (spec 34.1): a new question on the same skill as one the student is
// done with, to try at once. Mako makes it (or takes one already made and
// checked from the pool); once answered it shows the key and the
// explanation, and Mako can be asked about it. Another one is a press away:
// remixes other students had are free, and Mako makes a student a new one
// within an allowance (one in 15 days; 429 remix_limit says when the next is).

const NO_IMAGES = {};
const NO_LINKS = {} as Parameters<typeof RichContent>[0]['links'];
const LETTERS = ['A', 'B', 'C', 'D'];

export function RemixCard({ questionId, assessmentId, onClose }: { questionId: string; assessmentId?: string; onClose: () => void }) {
  const [round, setRound] = useState(0);
  // One remix a round, asked for once (it may be made now: a POST, kept, not refetched).
  const asked = useQuery({
    queryKey: ['tutor-remix', questionId, assessmentId ?? '', round],
    queryFn: () => requestRemix(questionId, assessmentId),
    staleTime: Infinity,
    gcTime: 0,
    retry: false,
    refetchOnWindowFocus: false,
  });
  const [answered, setAnswered] = useState<TutorRemix | null>(null);
  const remix = answered && answered.id === asked.data?.id ? answered : (asked.data ?? null);
  const loading = asked.isPending;
  const [checkError, setCheckError] = useState<unknown>(null);
  const error = checkError ?? asked.error;
  const [answer, setAnswer] = useState('');
  const [checking, setChecking] = useState(false);
  const [asking, setAsking] = useState(false);
  const refresh = useTutorRefresh();

  useEffect(() => {
    const key = (e: KeyboardEvent) => e.key === 'Escape' && !asking && onClose();
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [onClose, asking]);

  const check = async () => {
    if (!remix || !answer.trim() || checking) return;
    setChecking(true);
    setCheckError(null);
    try {
      setAnswered(await checkRemix(remix.id, answer.trim()));
      void refresh();
    } catch (e) {
      setCheckError(e);
    } finally {
      setChecking(false);
    }
  };

  const done = remix?.answered;
  const errorText =
    error instanceof ApiError && error.code === 'not_remixable'
      ? 'This question has a figure, so Mako can’t remix it yet.'
      : error instanceof ApiError && error.code === 'remix_failed'
        ? 'Mako’s remix didn’t come out right this time. Try again.'
        : error instanceof ApiError && error.code === 'remix_limit'
          ? error.retryAfter
            ? `You’ve had your new remix for now. Mako can make you another on ${formatDate(schoolDate(asked.errorUpdatedAt + error.retryAfter * 1000))}.`
            : 'You’ve had your new remix for now. Mako can make you another in a few days.'
          : error
            ? describeError(error)
            : null;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 sm:items-center sm:p-4" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label="A remixed question" className="pop flex max-h-[94dvh] w-full max-w-[680px] flex-col overflow-hidden rounded-t-[20px] bg-paper sm:rounded-[20px]" onClick={(e) => e.stopPropagation()}>
        <header className="flex shrink-0 items-center gap-2.5 border-b border-line bg-bar px-4 py-3">
          <span className="flex items-center gap-1.5 rounded-full bg-accent-tint px-2.5 py-1 text-[12px] font-bold text-accent">
            <Shuffle size={13} aria-hidden="true" /> Remix
          </span>
          <span className="t-caption min-w-0 flex-1 truncate text-ink-3">{remix ? `${remix.domain}, ${remix.skill}` : 'A new question on the same skill'}</span>
          <button type="button" onClick={onClose} aria-label="Close the remix" className="flex size-9 items-center justify-center rounded-full text-ink-2 hover:bg-paper-2 hover:text-ink">
            <X size={19} aria-hidden="true" />
          </button>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto p-5 sm:p-7">
          {loading ? (
            <div className="flex flex-col items-center gap-3 py-10 text-center">
              <span className="relative size-20 overflow-hidden rounded-full bg-accent-tint">
                <Panda className="absolute left-1/2 top-1 w-[84px] -translate-x-1/2" initial="thinking" gaze={false} label="" />
              </span>
              <p className="t-subhead text-ink-2">Mako is remixing the question…</p>
            </div>
          ) : !remix ? (
            <p className="t-subhead rounded-[12px] bg-surface-2 p-3 text-ink-2">{errorText}</p>
          ) : (
            <>
              {remix.passage && <RichContent text={remix.passage} images={NO_IMAGES} links={NO_LINKS} className="rich rich-lg mb-5 border-b border-line pb-5 text-ink" />}
              <RichContent text={remix.stem} images={NO_IMAGES} links={NO_LINKS} className="rich rich-lg text-ink" />
              {remix.type === 'mcq' ? (
                <div className="mt-5 flex flex-col gap-3" role="radiogroup" aria-label="Answer choices">
                  {LETTERS.filter((l) => remix.choices[l] != null).map((l) => (
                    <AnswerChoice
                      key={l}
                      letter={l}
                      content={<RichContent text={remix.choices[l]} images={NO_IMAGES} links={NO_LINKS} displayMath className="rich" />}
                      selected={(done?.answer ?? answer).toUpperCase() === l}
                      eliminated={false}
                      crossOut={false}
                      locked={!!done}
                      result={done ? (l === done.correct_answer ? 'right' : l === done.answer.toUpperCase() && !done.correct ? 'wrong' : undefined) : undefined}
                      onSelect={() => setAnswer(answer === l ? '' : l)}
                      onToggleEliminate={() => {}}
                    />
                  ))}
                </div>
              ) : (
                <div className="mt-5 max-w-xs">
                  <p className="t-micro mb-2 text-ink-3">Your answer</p>
                  <GridInInput value={done?.answer ?? answer} onChange={(v) => !done && setAnswer(v)} />
                </div>
              )}
              {done && (
                <section className={`rise mt-5 rounded-card border p-4 ${done.correct ? 'border-good/40 bg-good-tint/60' : 'border-bad/40 bg-bad-tint/60'}`} aria-live="polite">
                  <p className="t-headline flex flex-wrap items-center gap-2 text-ink">
                    <span className={`flex size-6 items-center justify-center rounded-full text-brand ${done.correct ? 'bg-good' : 'bg-bad'}`}>{done.correct ? <Check size={14} strokeWidth={3.2} aria-hidden="true" /> : <X size={14} strokeWidth={3.2} aria-hidden="true" />}</span>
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
              {errorText && <p className="t-caption mt-4 rounded-[10px] bg-bad-tint px-3 py-2 text-bad">{errorText}</p>}
            </>
          )}
        </div>
        {remix && (
          <footer className="flex shrink-0 flex-wrap items-center justify-end gap-2 border-t border-line bg-bar px-4 py-3">
            <button type="button" onClick={() => setAsking(true)} className="t-callout mr-auto flex h-10 items-center gap-2 rounded-full border border-line-strong px-4 font-semibold text-ink hover:bg-paper-2">
              <span className="relative size-6 overflow-hidden rounded-full bg-accent-tint">
                <Panda className="absolute left-1/2 top-px w-[25px] -translate-x-1/2" gaze={false} label="" />
              </span>
              Ask Mako
            </button>
            {done ? (
              <button
                type="button"
                onClick={() => {
                  setAnswer('');
                  setCheckError(null);
                  setRound((r) => r + 1);
                }}
                className="lift t-callout flex h-10 items-center gap-2 rounded-full bg-primary px-5 font-semibold text-on-primary hover:bg-primary-hover">
                <Shuffle size={15} aria-hidden="true" /> Another remix
              </button>
            ) : (
              <button type="button" onClick={() => void check()} disabled={!answer.trim() || checking} className="lift t-callout flex h-10 items-center gap-1.5 rounded-full bg-ink px-5 font-semibold text-surface disabled:opacity-50">
                {checking ? 'Checking…' : 'Check'} <Check size={16} aria-hidden="true" />
              </button>
            )}
          </footer>
        )}
      </div>
      {asking && remix && (
        <div onClick={(e) => e.stopPropagation()}>
          <MakoPanel key={`${remix.id}-${done ? 'done' : 'open'}`} target={{ questionId: remix.question_id, remixId: remix.id, remixAnswered: !!done }} onClose={() => setAsking(false)} />
        </div>
      )}
    </div>
  );
}
