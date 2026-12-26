import { ArrowLeft, Check, Eye, Keyboard, Pencil, Plus, RotateCcw, Undo2, X } from 'lucide-react';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { Link, useParams } from 'react-router';
import { useQuery } from '@tanstack/react-query';

import { ApiError } from '@/api/client';
import { useAiAnswer } from '@/api/consent';
import { describeError } from '@/api/errors';
import { setPreview, useAddQuestion, useCheckQuestion, usePatchQuestion, useQuestionPicture, useRetrySet, useSet, useSetQuestions, type CheckInput, type HomeworkSet as Set_, type Images, type SetQuestion, type SetQuestions } from '@/api/homeworkSets';
import { MakoOff } from '@/components/consent/AiPermission';
import { GiveHomework, questionsText } from '@/components/homework/GiveHomework';
import { PdfPane, type PdfView } from '@/components/homework/PdfPane';
import { Counts, OrderSwitch, QuestionBody, type ListOrder } from '@/components/homework/QuestionBody';
import { answerGap, answerPatch, BLANK, Fields, QuestionEditor, type Draft } from '@/components/homework/QuestionEditor';
import { useMinWidth } from '@/components/practice/Chrome';
import { Panda } from '@/components/mascot/Panda';
import { ErrorState, Skeleton } from '@/components/States';
import { Action, Modal, Pill, Progress, Segmented } from '@/components/ui';
import { confirm } from '@/lib/confirm';
import { useTitle } from '@/lib/title';

// "/homework/sets/:id": a teacher's set, on the whole screen. Its questions
// beside the PDF they came from; those to check first, one at a time, each
// done with one key (A to D, Enter, X, U). Changing the text or a picture is
// behind Change. When nothing is left to check the set can be given.

export function HomeworkSetPage() {
  const { id = '' } = useParams();
  const set = useSet(id);
  const s = set.data;
  useTitle(s?.title ?? 'Homework');
  const open = s?.state === 'check' || s?.state === 'ready';
  const questions = useSetQuestions(id, open);
  if (open && questions.data) return <Review key={id} s={s} d={questions.data} />;
  return (
    <div className="flex min-h-dvh flex-col bg-paper">
      <Header title={s?.title ?? 'Homework'} />
      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center px-5 py-10">
        {set.isError || questions.isError ? (
          <ErrorState title="The set didn’t load" message={describeError(set.error ?? questions.error)} onRetry={() => void (set.isError ? set.refetch() : questions.refetch())} retrying={set.isFetching || questions.isFetching} />
        ) : s?.state === 'reading' ? (
          <Reading s={s} />
        ) : s?.state === 'failed' ? (
          <Failed s={s} />
        ) : (
          <Skeleton height={320} radius={16} />
        )}
      </main>
    </div>
  );
}

function Header({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <header className="flex min-h-14 shrink-0 flex-wrap items-center gap-x-3 gap-y-2 border-b border-line bg-surface px-3 py-2 sm:px-5">
      <Link to="/homework" aria-label="Back to Homework" className="flex size-9 items-center justify-center rounded-chip text-ink-2 hover:bg-surface-2 hover:text-ink">
        <ArrowLeft size={18} aria-hidden="true" />
      </Link>
      <h1 className="t-headline min-w-0 flex-1 truncate text-ink">{title}</h1>
      {children}
    </header>
  );
}

function Reading({ s }: { s: Set_ }) {
  // Held up, and it goes on by itself: nothing for the teacher to press.
  const waits = s.progress?.waiting;
  if (waits)
    return (
      <div className="flex flex-col items-center text-center" role="status">
        <span className="size-28">
          <Panda initial="idle" gaze={false} label="" />
        </span>
        <p className="t-title3 mt-3 text-ink">{waits === 'school' ? 'Waiting for the school' : 'This one takes longer'}</p>
        <p className="t-subhead mt-3 max-w-md text-ink-2">{s.progress!.text}</p>
        <p className="t-subhead mt-3 text-ink-2">You can close this page.</p>
        <Link to="/homework" className="mt-5 inline-flex h-10 items-center rounded-control border border-line-strong bg-surface px-4 text-[14px] font-bold text-ink hover:bg-surface-2">
          Back to Homework
        </Link>
      </div>
    );
  return (
    <div className="flex flex-col items-center text-center" role="status">
      <span className="size-28">
        <Panda initial="thinking" gaze={false} label="" />
      </span>
      <p className="t-title3 mt-3 text-ink">{s.progress?.step === 'queued' || !s.progress ? 'Your PDF is waiting its turn' : `${s.progress.text}…`}</p>
      <Progress className="mt-4 w-full max-w-sm" value={(s.progress?.percent ?? 0) / 100} />
      <p className="t-subhead mt-4 text-ink-2">Usually 3 to 10 minutes. You can leave: a notification tells you when the questions are ready to check.</p>
    </div>
  );
}

function Failed({ s }: { s: Set_ }) {
  const retry = useRetrySet(s.id);
  const no = useAiAnswer() === false;
  return (
    <div className="flex flex-col items-center gap-3 text-center">
      <p className="t-title3 text-ink">{s.problem?.message ?? 'We couldn’t read this PDF.'}</p>
      {s.problem?.what_to_do && <p className="t-subhead text-ink-2">{s.problem.what_to_do}</p>}
      {no && <MakoOff line="An AI reads the PDFs, and you chose not to send it anything." />}
      {retry.isError && <p className="t-footnote font-semibold text-bad">{describeError(retry.error)}</p>}
      <div className="mt-2 flex flex-wrap justify-center gap-2.5">
        {s.problem?.can_retry && !no && (
          <Action onClick={() => retry.mutate()} disabled={retry.isPending} icon={RotateCcw}>
            Try again
          </Action>
        )}
        <Link to="/homework" className="inline-flex h-10 items-center rounded-control border border-line-strong bg-surface px-4 text-[14px] font-bold text-ink hover:bg-surface-2">
          Back to Homework
        </Link>
      </div>
    </div>
  );
}

// --- Checking ---------------------------------------------------------------

const DOT: Record<SetQuestion['state'], string> = { to_check: 'border-fill-watch bg-watch-tint text-watch', ok: 'border-line bg-surface text-ink', left_out: 'border-dashed border-line-strong bg-transparent text-ink-3 line-through' };
const FROM: Record<string, string> = { key: 'the PDF’s key', solution: 'a solution' };
type Step = { qid: string; state: SetQuestion['state']; answer: string | null; /** The order of a list's values, when that was changed. */ order?: ListOrder };

function Review({ s, d }: { s: Set_; d: SetQuestions }) {
  const list = d.questions;
  const waiting = list.filter((q) => q.state === 'to_check');
  const wide = useMinWidth(1024);
  const [show, setShow] = useState<'to_check' | 'all'>(waiting.length ? 'to_check' : 'all');
  const [at, setAt] = useState<string | null>((waiting[0] ?? list[0])?.id ?? null);
  const [mode, setMode] = useState<'look' | 'edit' | 'add'>('look');
  const [crop, setCrop] = useState<{ key: string | null } | null>(null);
  const [view, setView] = useState<PdfView>('page');
  const [pdf, setPdf] = useState(false); // on a narrow screen the PDF is behind a button
  const [dialog, setDialog] = useState<'give' | 'preview' | 'keys' | null>(null);
  const [said, setSaid] = useState<string | null>(null);
  const [steps, setSteps] = useState<Step[]>([]);
  const check = useCheckQuestion(s.id);
  const patch = usePatchQuestion(s.id);
  const busy = check.isPending || patch.isPending;
  const picture = useQuestionPicture(s.id);
  const q = list.find((x) => x.id === at) ?? null;
  const [page, setPage] = useState(q?.page ?? 1);
  const pane = useRef<HTMLDivElement>(null);
  const times = s.given.times;
  // Not known for a moment: at least up to the last question's page.
  const pages = s.file.pages ?? Math.max(1, ...list.map((x) => x.page ?? 1));
  const again = (n?: number, how = ' with the new answer') => setSaid(n ? `Finished homework marked again${how}: ${n}.` : null);

  const goto = (to: SetQuestion | undefined) => {
    if (!to) return;
    setAt(to.id);
    setMode('look');
    setCrop(null);
    if (to.page) setPage(to.page);
    pane.current?.scrollTo(0, 0);
  };
  /** A pressed button must not keep the keyboard: the next Enter would press it again, on another question. */
  const settle = () => pane.current?.focus({ preventScroll: true });
  /** The next one to check after this, then from the start. */
  const nextWaiting = (after: SetQuestion) => waiting.find((x) => x.number > after.number) ?? waiting.find((x) => x.id !== after.id);
  const act = (input: CheckInput) => {
    if (!q || busy) return;
    const from = q;
    const go = () => {
      setSaid(null);
      check.mutate(
        { qid: from.id, ...input },
        {
          onSuccess: (r) => {
            setSteps((x) => [...x.slice(-30), { qid: from.id, state: from.state, answer: from.answer }]);
            again(r.marked_again);
            settle();
            if (from.state === 'to_check') goto(nextWaiting(from));
          },
        },
      );
    };
    if (input.do === 'answer' && input.answer !== from.answer && times > 0) confirm({ title: 'Change this answer?', message: 'This set was given before. Homework that is finished is marked again with the new answer.', onConfirm: go });
    else go();
  };
  /** Whether a list's values are right in any order. Saving it also marks the question checked. */
  const setOrder = (order: ListOrder) => {
    if (!q || busy) return;
    const from = q;
    const asked = from.state === 'to_check' && from.why.every((w) => w.code === 'list_order');
    // The one that is chosen already, pressed as the answer to "in any order, or in this one?".
    if (order === from.list_order) return asked ? act({ do: 'ok' }) : undefined;
    const go = () => {
      setSaid(null);
      patch.mutate(
        { qid: from.id, body: { list_order: order } },
        {
          onSuccess: (r) => {
            setSteps((x) => [...x.slice(-30), { qid: from.id, state: from.state, answer: from.answer, order: from.list_order as ListOrder }]);
            again(r.marked_again, '');
            settle();
            // With another doubt left to read, it stays.
            if (asked) goto(nextWaiting(from));
          },
        },
      );
    };
    if (times > 0) confirm({ title: 'Change how this answer counts?', message: 'This set was given before. Homework that is finished is marked again.', onConfirm: go });
    else go();
  };
  const undo = () => {
    const last = steps.at(-1);
    if (!last || busy) return;
    if (last.order) {
      const back = () => {
        setSteps((x) => x.slice(0, -1));
        settle();
        goto(list.find((x) => x.id === last.qid));
      };
      patch.mutate(
        { qid: last.qid, body: { list_order: last.order } },
        {
          onSuccess: (r) => {
            again(r.marked_again, '');
            if (last.state === 'to_check') check.mutate({ qid: last.qid, do: 'undo' }, { onSettled: back });
            else back();
          },
        },
      );
      return;
    }
    // A checked question whose answer was changed gets its old answer back; else it waits to be checked again.
    const input: CheckInput = last.state === 'ok' && last.answer ? { do: 'answer', answer: last.answer } : { do: 'undo' };
    check.mutate(
      { qid: last.qid, ...input },
      {
        onSuccess: (r) => {
          setSteps((x) => x.slice(0, -1));
          again(r.marked_again);
          settle();
          goto(list.find((x) => x.id === last.qid));
        },
      },
    );
  };
  const step = (by: number) => {
    const from = show === 'to_check' && waiting.length ? waiting : list;
    const k = from.findIndex((x) => x.id === at);
    goto(k < 0 ? from[0] : from[Math.max(0, Math.min(from.length - 1, k + by))]);
  };

  const onKey = useEffectEvent((e: KeyboardEvent) => {
    if (e.ctrlKey || e.metaKey || e.altKey || dialog || e.repeat) return;
    const t = e.target instanceof HTMLElement ? e.target : null;
    if (e.key === 'Escape') {
      if (crop) setCrop(null);
      else if (t && ['INPUT', 'TEXTAREA'].includes(t.tagName)) t.blur();
      else if (mode !== 'look') setMode('look');
      return;
    }
    if (mode !== 'look' || crop || !q || (t && (t.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName) || t.closest('[role="dialog"]')))) return;
    const key = e.key.toLowerCase();
    if (key === 'enter') {
      // On a button Enter presses that button.
      if (t?.closest('button, a') || q.state !== 'to_check' || !q.answer) return;
      act({ do: 'ok' });
    } else if (/^[a-d]$/.test(key) && q.type === 'mcq' && q.state === 'to_check' && q.choices?.[key.toUpperCase()] != null) act({ do: 'answer', answer: key.toUpperCase() });
    else if (/^[1-9]$/.test(key) && q.type !== 'mcq' && q.state === 'to_check' && q.suggestions[Number(key) - 1]) act({ do: 'answer', answer: q.suggestions[Number(key) - 1]!.answer });
    else if (key === 't') document.getElementById('typed-answer')?.focus();
    else if (key === 'x' && q.state !== 'left_out') act({ do: 'leave_out' });
    else if (key === 'u') undo();
    else if (key === 'e') setMode('edit');
    else if (key === 'p') setView((v) => (v === 'page' ? 'cut' : 'page'));
    else if (key === 'arrowright' || key === 'arrowdown') step(1);
    else if (key === 'arrowleft' || key === 'arrowup') step(-1);
    else if (key === '[') setPage((n) => Math.max(1, n - 1));
    else if (key === ']') setPage((n) => Math.min(pages, n + 1));
    else if (e.key === '?') setDialog('keys');
    else return;
    e.preventDefault();
  });
  useEffect(() => {
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const startCrop = (key: string | null) => {
    setCrop({ key });
    setPdf(true);
    if (q?.page) setPage(q.page);
  };
  const pdfPane = (
    <PdfPane
      setId={s.id}
      pages={pages}
      page={page}
      onPage={setPage}
      question={q}
      view={view}
      onView={setView}
      cropping={!!crop}
      onStopCrop={() => {
        setCrop(null);
        setPdf(false);
      }}
      onCrop={(c) => {
        const key = crop!.key;
        setCrop(null);
        setPdf(false);
        picture.mutate({ qid: q!.id, crop: { key, ...c } });
      }}
    />
  );
  const shown = show === 'to_check' ? waiting : list;

  return (
    <div className="flex h-dvh flex-col bg-paper">
      <Header title={s.title}>
        <span className="hidden sm:inline-flex">{s.state === 'ready' ? <Pill tone="good">Ready to give</Pill> : <Pill tone="watch">{s.to_check} to check</Pill>}</span>
        <button type="button" onClick={() => setDialog('preview')} className="t-footnote flex h-9 items-center gap-1.5 rounded-full px-3 font-semibold text-ink-2 hover:bg-surface-2 hover:text-ink">
          <Eye size={16} aria-hidden="true" /> <span className="hidden md:inline">As students see it</span>
          <span className="sr-only md:hidden">As students see it</span>
        </button>
        <button type="button" onClick={() => setDialog('keys')} aria-label="Keys" title="Keys (?)" className="hidden size-9 items-center justify-center rounded-chip text-ink-2 hover:bg-surface-2 hover:text-ink lg:flex">
          <Keyboard size={18} aria-hidden="true" />
        </button>
        <button type="button" onClick={() => setDialog('give')} disabled={s.state !== 'ready'} title={s.state === 'ready' ? undefined : 'Check the questions first'} className="lift t-footnote h-9 rounded-full bg-primary px-4 font-semibold text-on-primary hover:bg-primary-hover disabled:opacity-40">
          Give homework
        </button>
      </Header>

      <div className="flex min-h-0 flex-1">
        {wide && <div className="w-[46%] min-w-0 shrink-0 border-r border-line">{pdfPane}</div>}
        <div ref={pane} tabIndex={-1} className="min-w-0 flex-1 overflow-y-auto outline-none">
          <div className="mx-auto flex max-w-[760px] flex-col gap-4 px-4 pb-0 pt-4 md:px-5">
            {s.note && <p className="t-footnote rounded-control bg-info-tint px-3.5 py-2.5 text-ink">{s.note}</p>}
            <div className="flex flex-wrap items-center gap-2.5">
              <Segmented
                label="Which questions"
                value={show}
                onChange={(v) => {
                  setShow(v);
                  if (v === 'to_check' && q?.state !== 'to_check') goto(waiting[0]);
                }}
                options={[
                  { value: 'to_check', label: 'To check', count: waiting.length },
                  { value: 'all', label: 'All', count: list.length },
                ]}
              />
              <button type="button" onClick={() => setMode('add')} className="t-footnote flex h-8 items-center gap-1 rounded-full px-2.5 font-semibold text-accent hover:bg-accent-tint">
                <Plus size={15} aria-hidden="true" /> Add a question
              </button>
              {!wide && (
                <button type="button" onClick={() => setPdf(true)} className="t-footnote ml-auto h-8 rounded-full border border-line-strong bg-surface px-3 font-semibold text-ink">
                  See the PDF
                </button>
              )}
            </div>
            <nav aria-label="Questions" className="flex flex-wrap gap-1.5">
              {shown.map((x) => (
                <button key={x.id} type="button" onClick={() => goto(x)} aria-current={x.id === at ? 'true' : undefined} title={inPdf(x) ?? undefined} aria-label={`Question ${x.number}${inPdf(x) ? `, ${inPdf(x)}` : ''}${x.state === 'to_check' ? ', to check' : x.state === 'left_out' ? ', left out' : ''}`} className={`t-number flex size-8 items-center justify-center rounded-chip border text-[13px] ${DOT[x.state]} ${x.id === at ? 'ring-2 ring-accent ring-offset-1 ring-offset-paper' : ''}`}>
                  {x.number}
                </button>
              ))}
            </nav>

            {said && (
              <p role="status" className="t-footnote rounded-control bg-info-tint px-3.5 py-2.5 text-ink">
                {said}
              </p>
            )}
            {(check.isError || patch.isError || picture.isError) && (
              <p role="alert" className="t-footnote rounded-control bg-bad-tint px-3.5 py-2.5 font-semibold text-bad">
                {describeError(check.error ?? patch.error ?? picture.error)}
              </p>
            )}

            {mode === 'add' ? (
              <AddQuestion setId={s.id} after={q?.number ?? list.length} onDone={() => setMode('look')} />
            ) : show === 'to_check' && waiting.length === 0 ? (
              <AllChecked s={s} onGive={() => setDialog('give')} onAll={() => setShow('all')} onUndo={steps.length ? undo : undefined} />
            ) : !q ? (
              <p className="t-subhead py-10 text-center text-ink-2">No questions here yet.</p>
            ) : mode === 'edit' ? (
              // A new or another picture changes the text too: the fields start again from what is saved.
              <QuestionEditor key={`${q.id}:${q.figures.map((f) => f.key).join()}`} setId={s.id} q={q} images={d.images} givenTimes={times} onDone={() => setMode('look')} onCrop={startCrop} onMarkedAgain={(r) => r.marked_again && again(r.marked_again)} />
            ) : (
              <Look q={q} images={d.images} busy={busy} onAct={act} onOrder={setOrder} onEdit={() => setMode('edit')} onUndo={steps.length ? undo : undefined} />
            )}
          </div>
        </div>
      </div>

      {!wide && pdf && (
        <div className="fixed inset-0 z-40 flex flex-col bg-paper" role="dialog" aria-modal="true" aria-label="The PDF">
          <div className="min-h-0 flex-1">{pdfPane}</div>
          {!crop && (
            <button type="button" onClick={() => setPdf(false)} className="t-subhead m-3 h-11 rounded-full bg-primary font-semibold text-on-primary">
              Back to the question
            </button>
          )}
        </div>
      )}
      {dialog === 'give' && <GiveHomework what={{ set: s }} onClose={() => setDialog(null)} />}
      {dialog === 'preview' && <Preview id={s.id} onClose={() => setDialog(null)} />}
      {dialog === 'keys' && <Keys onClose={() => setDialog(null)} />}
    </div>
  );
}

/** The number the PDF prints, where it isn't the place in the set. */
const inPdf = (q: SetQuestion) => (q.label && q.label !== String(q.number) ? `number ${q.label} in the PDF` : null);

function Look({ q, images, busy, onAct, onOrder, onEdit, onUndo }: { q: SetQuestion; images: Images; busy: boolean; onAct: (i: CheckInput) => void; onOrder: (to: ListOrder) => void; onEdit: () => void; onUndo?: () => void }) {
  const waits = q.state === 'to_check';
  // One the PDF has and nobody could read: only its place is here, to copy it in or leave it out.
  const empty = !q.stem.trim();
  const quiet = 't-footnote flex h-10 items-center gap-1.5 rounded-full border border-line-strong bg-surface px-3.5 font-semibold text-ink hover:bg-surface-2 disabled:opacity-50';
  return (
    <>
      <article className={`rounded-card border bg-surface p-4 md:p-5 ${q.state === 'left_out' ? 'border-dashed border-line-strong opacity-70' : 'border-line'}`} aria-label={`Question ${q.number}`}>
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h2 className="t-headline text-ink">Question {q.number}</h2>
          <span className="t-footnote mr-auto text-ink-2">{inPdf(q)}</span>
          {q.state === 'ok' && (
            <Pill tone="good">
              <Check size={13} strokeWidth={3} aria-hidden="true" /> Checked
            </Pill>
          )}
          {q.state === 'left_out' && <Pill tone="neutral">Left out</Pill>}
        </div>
        {waits && q.why.length > 0 && (
          <ul className="t-subhead mb-3.5 flex flex-col gap-1 rounded-control bg-watch-tint px-3.5 py-2.5 text-ink">
            {q.why.map((w) => (
              <li key={w.code + w.text}>{w.text}</li>
            ))}
          </ul>
        )}
        {empty ? (
          q.page && <p className="t-subhead text-ink-2">It is on page {q.page} of the PDF.</p>
        ) : (
          <QuestionBody passage={q.passage} stem={q.stem} choices={q.choices} correct={q.correct} answer={q.answer} images={images} onChoose={q.state === 'left_out' ? undefined : (l) => (waits || l !== q.correct) && onAct({ do: 'answer', answer: l })} />
        )}
        {q.counts && <Counts counts={q.counts} />}
        {!empty && q.list_order && <OrderSwitch order={q.list_order} busy={busy} onChange={q.state === 'left_out' ? undefined : onOrder} />}
        {!empty && q.type === 'grid_in' && q.state !== 'left_out' && <TypedAnswer key={q.id} q={q} busy={busy} onAnswer={(answer) => onAct({ do: 'answer', answer })} />}
        {q.type === 'mcq' && waits && q.suggestions.length > 1 && (
          <p className="t-footnote mt-3 text-ink-2">{q.suggestions.map((x) => `${x.answer}: ${x.from.map((f) => FROM[f] ?? f).join(' and ')}`).join('. ')}.</p>
        )}
        {q.explanation && (
          <details className="mt-3.5">
            <summary className="t-footnote cursor-pointer font-semibold text-accent">Explanation</summary>
            <div className="mt-2 rounded-control bg-surface-2 px-3.5 py-3">
              <QuestionBody stem={q.explanation} choices={null} images={images} />
            </div>
          </details>
        )}
      </article>
      <div className="sticky bottom-0 -mx-4 mt-auto flex flex-wrap items-center gap-2 border-t border-line bg-paper px-4 py-3 md:-mx-5 md:px-5">
        {empty && q.state !== 'left_out' ? (
          <button type="button" onClick={onEdit} className="lift t-subhead flex h-10 items-center gap-1.5 rounded-full bg-primary px-5 font-semibold text-on-primary hover:bg-primary-hover">
            <Pencil size={15} aria-hidden="true" /> Copy it in <Cap>E</Cap>
          </button>
        ) : (
          waits && (
            <button type="button" onClick={() => onAct({ do: 'ok' })} disabled={busy || !q.answer} title={q.answer ? undefined : 'Choose the answer first'} className="lift t-subhead flex h-10 items-center gap-1.5 rounded-full bg-primary px-5 font-semibold text-on-primary hover:bg-primary-hover disabled:opacity-40">
              <Check size={16} aria-hidden="true" /> Right as it is <Cap>Enter</Cap>
            </button>
          )
        )}
        {q.state === 'left_out' ? (
          <button type="button" onClick={() => onAct({ do: 'undo' })} disabled={busy} className={quiet}>
            <RotateCcw size={15} aria-hidden="true" /> Put it back
          </button>
        ) : (
          <button type="button" onClick={() => onAct({ do: 'leave_out' })} disabled={busy} className={quiet}>
            <X size={15} aria-hidden="true" /> Leave out <Cap>X</Cap>
          </button>
        )}
        {!empty && (
          <button type="button" onClick={onEdit} className={quiet}>
            <Pencil size={14} aria-hidden="true" /> Change <Cap>E</Cap>
          </button>
        )}
        {onUndo && (
          <button type="button" onClick={onUndo} disabled={busy} className={`${quiet} ml-auto`}>
            <Undo2 size={15} aria-hidden="true" /> Undo <Cap>U</Cap>
          </button>
        )}
      </div>
    </>
  );
}

/** A key's name on a button, where there is a keyboard. */
function Cap({ children }: { children: string }) {
  return <kbd className="ml-0.5 hidden rounded-[5px] border border-current px-1 font-sans text-[10.5px] font-semibold opacity-60 lg:inline">{children}</kbd>;
}

function TypedAnswer({ q, busy, onAnswer }: { q: SetQuestion; busy: boolean; onAnswer: (a: string) => void }) {
  const [text, setText] = useState('');
  const waits = q.state === 'to_check';
  return (
    <div className="mt-3 flex flex-col gap-2.5">
      {waits && q.suggestions.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {q.suggestions.map((x, i) => (
            <button key={x.answer} type="button" disabled={busy} onClick={() => onAnswer(x.answer)} className="t-subhead flex h-10 items-center gap-2 rounded-control border border-line-strong bg-surface px-3.5 text-ink hover:border-primary hover:bg-accent-tint disabled:opacity-50">
              <b className="font-mono">{x.answer}</b> <span className="t-caption font-medium text-ink-2">{x.from.map((f) => FROM[f] ?? f).join(', ')}</span> <Cap>{String(i + 1)}</Cap>
            </button>
          ))}
        </div>
      )}
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (text.trim()) onAnswer(text.trim());
        }}>
        <input id="typed-answer" value={text} onChange={(e) => setText(e.target.value)} maxLength={100} autoComplete="off" autoCapitalize="off" spellCheck={false} placeholder="Another answer" aria-label="Another answer" className="h-10 min-w-0 max-w-64 flex-1 rounded-control border border-line-strong bg-surface px-3 font-mono text-[15px] text-ink outline-none placeholder:font-sans placeholder:text-ink-3 focus:border-accent" />
        <button type="submit" disabled={busy || !text.trim()} className="t-footnote h-10 rounded-control border border-line-strong bg-surface px-3.5 font-semibold text-ink hover:bg-surface-2 disabled:opacity-40">
          Use this
        </button>
      </form>
    </div>
  );
}

function AllChecked({ s, onGive, onAll, onUndo }: { s: Set_; onGive: () => void; onAll: () => void; onUndo?: () => void }) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-card border border-line bg-surface px-6 py-10 text-center" role="status">
      <span className="size-24">
        <Panda initial={s.state === 'ready' ? 'celebrate' : 'idle'} gaze={false} label="" />
      </span>
      <p className="t-title3 text-ink">{s.state === 'ready' ? 'All checked' : 'No questions to give'}</p>
      <p className="t-subhead text-ink-2">{s.state === 'ready' ? `${questionsText(s.questions)}, saved for you. Give them now, or any day later.` : 'Every question is left out. Put some back, or add one.'}</p>
      <div className="mt-3 flex flex-wrap justify-center gap-2.5">
        {s.state === 'ready' && <Action onClick={onGive}>Give homework</Action>}
        <Action variant="outline" onClick={onAll}>
          Look through all
        </Action>
        {onUndo && (
          <Action variant="outline" onClick={onUndo} icon={Undo2}>
            Undo
          </Action>
        )}
      </div>
    </div>
  );
}

function AddQuestion({ setId, after, onDone }: { setId: string; after: number; onDone: () => void }) {
  const add = useAddQuestion(setId);
  const [d, setD] = useState<Draft>(BLANK);
  const gap = !d.stem.trim() ? 'Write the question.' : answerGap(d);
  const save = () =>
    add.mutate({ after, stem: d.stem.trim(), ...(d.passage.trim() ? { passage: d.passage.trim() } : {}), ...(d.explanation.trim() ? { explanation: d.explanation.trim() } : {}), ...answerPatch(d) }, { onSuccess: onDone });
  return (
    <div className="flex flex-col gap-4 pb-4">
      <h2 className="t-title3 text-ink">A new question{after > 0 ? `, after number ${after}` : ''}</h2>
      <Fields d={d} onChange={setD} hasPassage={false} />
      <p className="t-caption font-medium text-ink-3">You can add a picture once the question is saved.</p>
      {add.isError && <p className="t-footnote font-semibold text-bad">{describeError(add.error)}</p>}
      <div className="flex items-center gap-2.5">
        <Action onClick={save} disabled={!!gap || add.isPending}>
          {add.isPending ? 'Saving…' : 'Add the question'}
        </Action>
        <Action variant="outline" onClick={onDone}>
          Cancel
        </Action>
        {gap && d.stem.trim() !== '' && <span className="t-footnote text-ink-2">{gap}</span>}
      </div>
    </div>
  );
}

function Preview({ id, onClose }: { id: string; onClose: () => void }) {
  const q = useQuery({ queryKey: ['homework-sets', 'set', id, 'preview'], staleTime: 0, gcTime: 0, queryFn: () => setPreview(id) });
  return (
    <Modal title="As students see it" subtitle={q.data ? questionsText(q.data.questions.length) : undefined} onClose={onClose} width={760}>
      {q.isPending ? (
        <Skeleton height={300} radius={12} />
      ) : q.isError ? (
        <ErrorState title="It didn’t load" message={q.error instanceof ApiError ? describeError(q.error) : 'Please try again.'} onRetry={() => void q.refetch()} retrying={q.isFetching} />
      ) : (
        <ol className="flex flex-col gap-6">
          {q.data.questions.map((x) => (
            <li key={x.id}>
              <p className="t-micro mb-2 text-ink-3">Question {x.position}</p>
              <QuestionBody passage={x.passage} stem={x.stem} choices={x.type === 'mcq' ? (x.choices ?? null) : null} images={q.data.images} />
              {x.type === 'grid_in' && <p className="mt-3 h-11 max-w-xs rounded-control border border-line-strong px-3.5 text-[15px] leading-[42px] text-ink-3">Type your answer</p>}
            </li>
          ))}
        </ol>
      )}
    </Modal>
  );
}

const KEYS: [string, string][] = [
  ['Enter', 'Right as it is, and the next one'],
  ['A B C D', 'This choice is the answer'],
  ['1 2', 'Take a suggested answer'],
  ['T', 'Type another answer'],
  ['X', 'Leave the question out'],
  ['U', 'Undo'],
  ['E', 'Change the text, the choices or a picture'],
  ['← →', 'The question before, the next one'],
  ['P', 'The page, or only this question'],
  ['[ ]', 'The page before, the next page'],
  ['Esc', 'Leave a field, close'],
];

function Keys({ onClose }: { onClose: () => void }) {
  return (
    <Modal title="Keys" subtitle="Check a set without the mouse." onClose={onClose} width={460}>
      <dl className="flex flex-col gap-2">
        {KEYS.map(([k, what]) => (
          <div key={k} className="flex items-baseline gap-4">
            <dt className="w-20 shrink-0">
              <kbd className="rounded-[6px] border border-line-strong bg-surface-2 px-1.5 py-0.5 font-sans text-[12.5px] font-semibold text-ink">{k}</kbd>
            </dt>
            <dd className="t-subhead text-ink">{what}</dd>
          </div>
        ))}
      </dl>
    </Modal>
  );
}
