import { useEffect, useRef, useState } from 'react';
import { Bookmark, Calculator as Calc, ChevronUp, Check, Eye, EyeOff, ListChecks, LockKeyhole } from 'lucide-react';
import type { Question, Result, Subject } from '@/api/placement';
import { Rich } from '@/components/lesson/Math';
import { Calculator } from '@/components/practice/Calculator';

export type Attempt = {
  subject: Subject;
  questions: Question[];
  deadline: number;
  ticket: string;
  answers: Record<number, string>;
  index: number;
  result?: Result;
  flags?: Record<number, boolean>;
  calculator?: boolean;
  hasNext?: boolean;
  total?: number;
  locking?: boolean;
};
function DataTable({ data }: { data: NonNullable<Question['content']['table']> }) {
  return (
    <div className="mx-auto max-w-xl">
      {data.title && <h2 className="mb-3 text-center font-bold leading-snug">{data.title}</h2>}
      <div
        className="overflow-x-auto overscroll-x-contain rounded-xl border border-line-strong"
        tabIndex={0}
        role="region"
        aria-label={data.title || data.headers.join(', ')}
      >
        <table className="w-full border-collapse text-center text-sm leading-snug tabular-nums max-sm:text-[13px] max-sm:[&_td]:px-1 max-sm:[&_th]:px-1">
          <thead className="bg-accent-tint text-accent">
            <tr>
              {data.headers.map((h) => (
                <th key={h} scope="col" className="border-r border-line-strong px-2 py-3 last:border-0">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.rows.map((row, i) => (
              <tr key={i} className="border-t border-line-strong even:bg-surface-2">
                {row.map((v, j) =>
                  j === 0 ? (
                    <th key={j} scope="row" className="border-r border-line-strong px-2 py-3 font-bold">
                      {v}
                    </th>
                  ) : (
                    <td key={j} className="border-r border-line-strong px-2 py-3 last:border-0">
                      {v}
                    </td>
                  ),
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {data.headers.length > 3 && <p className="mt-1 text-xs text-ink-2 sm:hidden">Swipe the table to see all columns.</p>}
    </div>
  );
}

function Diagram({ name, id }: { name: string; id: number }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const src = '/placement/' + name + (['math_28', 'math_30'].includes(name) ? '.jpg' : '.svg');
  return (
    <>
      <button className="mx-auto block max-w-full rounded-xl border border-line bg-white p-2" onClick={() => dialog.current?.showModal()}>
        <img className="mx-auto max-h-[44dvh] w-full max-w-md object-contain" src={src} alt={'Figure for question ' + id} />
        <span className="block py-1 text-xs font-bold text-[#3e008e]">Enlarge figure ↗</span>
      </button>
      <dialog
        ref={dialog}
        className="fixed inset-0 m-auto max-h-[95dvh] w-[96vw] max-w-4xl overflow-auto rounded-xl bg-white text-black backdrop:bg-black/60"
      >
        <div className="sticky top-0 z-10 flex justify-end bg-white p-2">
          <button className={quiet} onClick={() => dialog.current?.close()}>
            Close figure
          </button>
        </div>
        <div className="overflow-auto">
          <img className="mx-auto min-w-[560px] p-4" src={src} alt={'Figure for question ' + id} />
        </div>
      </dialog>
    </>
  );
}
function Passage({ q }: { q: Question }) {
  const { text, image, table, underline } = q.content;
  const [before, after] = underline ? (text?.split(underline) ?? []) : [text];
  const paragraph = before && (
    <div>
      <Rich text={before} />
      {after !== undefined && (
        <>
          <u>{underline}</u>
          {after}
        </>
      )}
    </div>
  );
  return (
    <div className="space-y-4 whitespace-pre-line leading-7">
      {table && image && paragraph}
      {table ? <DataTable data={table} /> : image && <Diagram name={image} id={q.id} />}
      {!(table && image) && paragraph}
    </div>
  );
}
export function Prompt({ q }: { q: Question }) {
  return (
    <div className="space-y-4">
      <Passage q={q} />
      <div className="whitespace-pre-line font-bold leading-7">
        <Rich text={q.question} />
      </div>
    </div>
  );
}

const action = 'rounded-full bg-primary px-5 py-2.5 font-bold text-on-primary disabled:opacity-50';
const quiet = 'rounded-full border border-line-strong px-4 py-2.5 font-bold disabled:opacity-40';
export function PlacementRun({
  run,
  update,
  seconds,
  busy,
  problem,
  submit,
  online,
}: {
  run: Attempt;
  update: (a: Attempt) => void;
  seconds: number;
  busy: boolean;
  problem: string;
  submit: (lock: boolean) => void;
  online: boolean;
}) {
  const [review, setReview] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [calc, setCalc] = useState(false);
  const [compact, setCompact] = useState(() => matchMedia('(max-width: 700px), (max-height: 550px)').matches);
  useEffect(() => {
    const media = matchMedia('(max-width: 700px), (max-height: 550px)');
    const change = () => setCompact(media.matches);
    media.addEventListener('change', change);
    return () => media.removeEventListener('change', change);
  }, []);
  const scroll = useRef<HTMLDivElement>(null);
  const { questions, index, answers, flags = {}, calculator, hasNext } = run;
  const q = questions[index]!;
  const blocked = busy || !!run.locking || !seconds;
  const isReview = review || !!run.locking || !seconds;
  const title =
    run.subject === 'english' ? 'Reading and Writing' : hasNext ? 'Math · No calculator' : calculator ? 'Math · Calculator' : 'Math';
  const blank = questions.filter((item) => !answers[item.id]?.trim());
  const marked = questions.filter((item) => flags[item.id]);
  // A question's own material (text, a figure, a table). Reading and Writing
  // sets it beside the question (above it on phones); Math, as in Bluebook, is
  // one column with nothing above the question's bar: the material under it.
  const material = !!(q.content.image || q.content.text || q.content.table);
  const split = run.subject === 'english' && material;
  const go = (i: number) => {
    update({ ...run, index: i });
    setReview(false);
    scroll.current?.scrollTo(0, 0);
  };
  const answer = (v: string) => update({ ...run, answers: { ...answers, [q.id]: v } });
  const openReview = () => {
    setReview(true);
    setCalc(false);
    scroll.current?.scrollTo(0, 0);
  };
  const time = Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
  return (
    <main className="flex h-dvh flex-col bg-surface text-ink">
      <header className="grid shrink-0 grid-cols-[1fr_auto_auto] items-center gap-2 border-b-2 border-dashed border-ink bg-surface-2 px-4 py-3 md:grid-cols-[1fr_auto_1fr] md:px-8 md:py-4">
        <div>
          <h1 className="text-sm font-extrabold sm:text-lg">{title}</h1>
          <p className="text-xs text-ink-2 sm:text-sm">
            {online ? 'Online ' : ''}Level Check {hasNext ? '· Part 1 of 2' : calculator ? '· Part 2 of 2' : ''}
          </p>
        </div>
        <button
          className="flex min-h-10 items-center gap-2 rounded-full px-2 text-lg font-extrabold tabular-nums sm:text-2xl"
          aria-label={hidden ? 'Show timer' : 'Hide timer'}
          onClick={() => setHidden(!hidden)}
        >
          {hidden ? (
            <Eye size={20} />
          ) : (
            <>
              <time className={seconds < 300 ? 'text-a-red' : ''}>{time}</time>
              <EyeOff className="hidden sm:block" size={16} />
            </>
          )}
        </button>
        <div className="justify-self-end">
          {calculator && !isReview && (
            <button
              disabled={blocked}
              className="flex items-center gap-2 rounded-xl bg-primary p-2.5 text-sm font-bold text-on-primary"
              aria-label="Calculator"
              onClick={() => setCalc(!calc)}
            >
              <Calc size={20} />
              <span className="hidden sm:inline">Desmos</span>
            </button>
          )}
          {!calculator && (
            <div className="hidden items-center gap-1 text-sm text-ink-2 md:flex">
              <Check size={16} />
              Saved on this device
            </div>
          )}
        </div>
      </header>
      {problem && (
        <p role="alert" className="bg-accent-tint px-4 py-2 text-center font-bold">
          {problem}
        </p>
      )}
      <div ref={scroll} className="min-h-0 flex-1 overflow-y-auto">
        {isReview ? (
          <section className="mx-auto max-w-3xl px-5 py-6 sm:py-12">
            <h2 className="t-title">
              {!seconds ? 'Time is up' : hasNext ? 'Review part 1' : calculator ? 'Review part 2' : 'Review answers'}
            </h2>
            <p className="my-3 text-ink-2">
              {questions.length - blank.length} of {questions.length} answered · {marked.length} marked for review
            </p>
            <div className="grid grid-cols-5 gap-2 sm:grid-cols-8">
              {questions.map((item, i) => (
                <button
                  key={item.id}
                  className={
                    'relative min-h-11 rounded-lg border font-extrabold ' +
                    (answers[item.id]?.trim()
                      ? 'border-primary bg-primary text-on-primary'
                      : 'border-dashed border-line-strong bg-surface text-ink')
                  }
                  disabled={blocked}
                  onClick={() => go(i)}
                  aria-label={
                    'Question ' + (i + 1) + (answers[item.id]?.trim() ? ', answered' : ', unanswered') + (flags[item.id] ? ', marked' : '')
                  }
                >
                  {i + 1}
                  {flags[item.id] && <Bookmark className="absolute -right-1 -top-1 fill-[#ffc342] text-black" size={16} />}
                </button>
              ))}
            </div>
            <div className="my-6 rounded-2xl bg-accent-tint p-5 leading-relaxed">
              <p className="flex items-center gap-2 font-extrabold">
                <LockKeyhole size={17} />
                {blank.length ? blank.length + ' unanswered' : 'All questions answered'}
              </p>
              <p className="mt-2">
                {!seconds
                  ? 'Your answers will be submitted automatically.'
                  : hasNext
                    ? 'Continuing locks this section permanently. You cannot return, even if you leave questions blank. The timer keeps running and Desmos becomes available.'
                    : 'Once you submit, you cannot change your answers.'}
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              {!blocked && (
                <button className={quiet} onClick={() => go(blank.length ? questions.indexOf(blank[0]!) : index)}>
                  {blank.length ? 'Review unanswered questions' : 'Back to question'}
                </button>
              )}
              <button disabled={busy} className={action} onClick={() => submit(Boolean(run.locking || (hasNext && seconds)))}>
                {busy
                  ? 'Saving…'
                  : run.locking
                    ? 'Retry opening part 2'
                    : hasNext && seconds
                      ? 'Lock part 1 and continue'
                      : 'Submit answers'}
              </button>
            </div>
          </section>
        ) : (
          <div
            key={q.id}
            className={
              'mx-auto grid grid-cols-1 min-h-full max-w-[1520px] content-start gap-5 p-4 sm:p-7 md:gap-0 md:p-0 ' +
              (split ? 'md:h-full md:grid-cols-2 md:content-stretch' : 'md:max-w-3xl')
            }
          >
            {split && (
              <section
                aria-label="Question material"
                className="min-w-0 border-b border-line pb-5 text-[17px] md:overflow-auto md:border-r md:border-b-0 md:p-10 lg:p-14"
              >
                <Passage q={q} />
              </section>
            )}
            <section className="min-w-0 md:overflow-auto md:p-10 lg:p-14">
              <div className="mb-5 flex items-stretch border-b-2 border-dashed border-ink bg-surface-2">
                <strong className="grid min-w-11 place-items-center bg-ink text-surface">{index + 1}</strong>
                <button
                  className="flex min-h-11 items-center gap-2 px-3 text-sm font-bold"
                  aria-pressed={!!flags[q.id]}
                  onClick={() => update({ ...run, flags: { ...flags, [q.id]: !flags[q.id] } })}
                >
                  <Bookmark size={18} className={flags[q.id] ? 'fill-[#ffc342]' : ''} />
                  Mark for Review
                </button>
              </div>
              {material && !split && (
                <div className="mb-5 text-[17px]">
                  <Passage q={q} />
                </div>
              )}
              <div className="mb-6 whitespace-pre-line text-[17px] font-semibold leading-7">
                <Rich text={q.question} />
              </div>
              {q.options ? (
                <div className="grid gap-3">
                  {Object.entries(q.options).map(([k, v]) => {
                    const on = answers[q.id] === k;
                    return (
                      <button
                        key={k}
                        aria-pressed={on}
                        disabled={blocked}
                        className={
                          'flex min-h-14 items-center gap-3 rounded-xl border-2 px-3 py-3 text-left leading-relaxed ' +
                          (on ? 'border-primary bg-accent-tint' : 'border-line-strong hover:border-accent')
                        }
                        onClick={() => answer(on ? '' : k)}
                      >
                        <span
                          className={
                            'grid size-8 shrink-0 place-items-center rounded-full border font-bold ' +
                            (on ? 'border-primary bg-primary text-on-primary' : 'border-ink-2')
                          }
                        >
                          {k}
                        </span>
                        <span className="min-w-0">
                          <Rich text={v} />
                        </span>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <label className="block font-bold">
                  Your answer
                  <input
                    value={answers[q.id] ?? ''}
                    disabled={blocked}
                    autoComplete="off"
                    maxLength={64}
                    placeholder="Integer, decimal or fraction"
                    className="mt-2 block w-full rounded-xl border border-line-strong bg-surface p-4"
                    onChange={(e) => answer(e.target.value)}
                  />
                </label>
              )}
            </section>
          </div>
        )}
      </div>
      {!isReview && (
        <footer className="grid shrink-0 grid-cols-[auto_1fr_auto] items-center gap-2 border-t-2 border-dashed border-ink bg-surface-2 px-3 py-3 pb-[max(12px,env(safe-area-inset-bottom))] text-sm sm:grid-cols-3 sm:px-8 sm:py-4 sm:text-base">
          <button className={quiet + ' justify-self-start'} disabled={index === 0 || blocked} onClick={() => go(index - 1)}>
            Back
          </button>
          <button
            className="flex min-h-11 items-center justify-center gap-1 justify-self-center rounded-xl bg-ink px-3 font-bold text-surface"
            onClick={openReview}
            aria-label="Review questions"
          >
            <ListChecks size={17} />
            <span className="hidden sm:inline">Question</span> {index + 1} of {questions.length}
            <ChevronUp size={16} />
          </button>
          <button
            disabled={blocked}
            className={action + ' justify-self-end'}
            onClick={() => (index + 1 === questions.length ? openReview() : go(index + 1))}
          >
            {index + 1 === questions.length ? 'Review' : 'Next'}
          </button>
        </footer>
      )}
      {calculator && (
        <div
          hidden={!calc || isReview}
          className={
            compact
              ? 'fixed inset-x-0 bottom-0 z-40 h-[min(76dvh,580px)] overflow-hidden rounded-t-2xl border-t border-line bg-surface shadow-[0_-8px_45px_#0003] landscape:h-dvh'
              : 'contents'
          }
        >
          <Calculator
            docked={compact}
            visible={calc && !isReview}
            onClose={() => setCalc(false)}
            runId={'placement-' + run.ticket.slice(0, 24)}
          />
        </div>
      )}
    </main>
  );
}
