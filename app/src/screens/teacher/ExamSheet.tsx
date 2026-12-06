import { ArrowLeft, ChevronDown, ChevronLeft, ChevronRight, CircleCheck, History, PencilLine, ScrollText } from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';

import { describeError } from '@/api/errors';
import { STATUS_LABEL, useCheckTyped, useCorrectPaper, useExamSheet, useSaveSheet, type ExamChange, type ExamKeyItem, type ExamSheet, type Mark, type SeatStatus, type SheetSeat } from '@/api/termExams';
import { Notice } from '@/components/Notice';
import { ErrorState, Skeleton } from '@/components/States';
import { roomText, sittingTitle, sittingWhen } from '@/components/termExams/parts';
import { Action, Card, Pill } from '@/components/ui';
import { useNow } from '@/lib/clock';
import { confirm } from '@/lib/confirm';
import { isCorrect } from '@/lib/practice/grade';
import type { PackageQuestion } from '@/lib/practice/types';
import { relativeDay, schoolClock } from '@/lib/schedule';
import { useTitle } from '@/lib/title';

// The answer sheet (spec 35.3, "/term-exams/sessions/:id"): one sitting's
// papers that are the teacher's (their groups', or every paper for the
// teacher who keeps the room). It opens when the sitting is over. A paper at
// a time, as the teacher picks it up: its answers typed into numbered cells
// (a letter moves on by itself), right and wrong shown from the key as a
// preview (the API grades on save), then its status: checked, absent, late
// or annulled with a reason. Typed papers wait in this tab until saved
// (sessionStorage, so a look at another page doesn't lose them). Once the
// office publishes, a paper is corrected with a reason, which the student
// is told and which answers an open re-check.

type Draft = { answers: Record<string, string>; status: SeatStatus; reason: string };
type Drafts = Record<number, Draft>;

const ANSWER_MAX = 12;
const REASON_MAX = 300;
const TYPING: SeatStatus[] = ['pending', 'checked', 'absent', 'late', 'annulled'];
const FIXING: SeatStatus[] = ['checked', 'absent', 'late', 'annulled'];
const STATUS_TONE: Record<SeatStatus, 'neutral' | 'good' | 'watch' | 'bad' | 'info'> = { pending: 'watch', checked: 'good', absent: 'neutral', late: 'neutral', annulled: 'bad' };

const draftOf = (s: SheetSeat): Draft => ({ answers: s.answers, status: s.status, reason: s.reason });
const sameAnswers = (a: Record<string, string>, b: Record<string, string>) => {
  const ka = Object.keys(a).filter((k) => a[k]);
  const kb = Object.keys(b).filter((k) => b[k]);
  return ka.length === kb.length && ka.every((k) => a[k] === b[k]);
};
/** The same paper: a reason counts only on an annulled one. */
const same = (a: Draft, b: Draft) => a.status === b.status && (a.status !== 'annulled' || a.reason.trim() === b.reason.trim()) && sameAnswers(a.answers, b.answers);
const fullName = (s: SheetSeat) => `${s.student.last_name} ${s.student.first_name}`;
/** The answer sheet's statuses with answers on them. */
const answered = (status: SeatStatus) => status === 'pending' || status === 'checked' || status === 'annulled';

/** A question's mark for an answer, as the API's scoring decides it (lib/practice/grade.ts reads only these fields). */
function markOf(k: ExamKeyItem | undefined, answer: string | undefined): Mark | null {
  if (!k) return null;
  if (!answer?.trim()) return 'skipped';
  return isCorrect({ type: k.type, correct: k.correct, accepted: k.accepted } as unknown as PackageQuestion, answer) ? 'right' : 'wrong';
}

function useDrafts(id: string): [Drafts, (fn: (d: Drafts) => Drafts) => void] {
  const key = `mb.examSheet.${id}`;
  const [drafts, setDrafts] = useState<Drafts>(() => {
    try {
      return JSON.parse(sessionStorage.getItem(key) ?? '{}') as Drafts;
    } catch {
      return {};
    }
  });
  useEffect(() => {
    try {
      if (Object.keys(drafts).length) sessionStorage.setItem(key, JSON.stringify(drafts));
      else sessionStorage.removeItem(key);
    } catch {
      // Not kept past this page.
    }
  }, [key, drafts]);
  return [drafts, setDrafts];
}

export function ExamSheetPage() {
  const { id = '' } = useParams();
  const q = useExamSheet(id);
  useTitle(q.data ? sittingTitle(q.data) : 'Answer sheet');
  return (
    <div className="mx-auto w-full max-w-[1200px]">
      <Link to="/term-exams" className="t-subhead mb-3 inline-flex items-center gap-1.5 font-semibold text-accent hover:underline">
        <ArrowLeft size={16} aria-hidden="true" />
        Term exams
      </Link>
      {q.isPending ? (
        <div className="flex flex-col gap-3">
          <Skeleton height={70} radius={12} />
          <Skeleton height={360} radius={16} />
        </div>
      ) : q.isError ? (
        <ErrorState title="Couldn’t load the answer sheet" message={describeError(q.error)} onRetry={() => void q.refetch()} retrying={q.isFetching} />
      ) : (
        <Sheet sheet={q.data} />
      )}
    </div>
  );
}

function Sheet({ sheet }: { sheet: ExamSheet }) {
  const [params, setParams] = useSearchParams();
  const [drafts, setDrafts] = useDrafts(sheet.id);
  const save = useSaveSheet(sheet.id);
  const checkTyped = useCheckTyped(sheet.id);
  const seats = sheet.seats;
  const wanted = Number(params.get('seat'));
  const [current, setCurrent] = useState<number | null>(() => (seats.some((s) => s.id === wanted) ? wanted : (seats.find((s) => s.status === 'pending') ?? seats[0])?.id ?? null));
  // On a laptop the cursor starts in the first paper's first empty cell (a phone's keyboard waits for a tap).
  const [focusFirst, setFocusFirst] = useState(() => (sheet.open && window.innerWidth >= 1024 ? 1 : 0));
  const [listOpen, setListOpen] = useState(false);
  const editor = useRef<HTMLDivElement>(null);

  const paperOf = (s: SheetSeat): Draft => drafts[s.id] ?? draftOf(s);
  const dirty = seats.filter((s) => drafts[s.id] && !same(drafts[s.id]!, draftOf(s)));
  const typedPending = seats.filter((s) => s.status === 'pending' && s.entered).length;
  const seat = seats.find((s) => s.id === current) ?? null;
  const index = seat ? seats.indexOf(seat) : -1;
  const groups = new Set(seats.map((s) => s.group.id)).size;
  const published = !!sheet.published_at;

  // Unsaved papers: the browser asks before the tab is closed or reloaded.
  useEffect(() => {
    if (!dirty.length) return;
    const ask = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', ask);
    return () => window.removeEventListener('beforeunload', ask);
  }, [dirty.length]);

  const pick = (id: number, focus = false) => {
    setCurrent(id);
    setListOpen(false);
    if (params.get('seat')) setParams({}, { replace: true });
    if (focus) setFocusFirst((n) => n + 1);
    if (window.innerWidth < 1024) editor.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
  const change = (id: number, d: Draft) =>
    setDrafts((all) => {
      const s = seats.find((x) => x.id === id);
      const next = { ...all };
      if (s && same(d, draftOf(s))) delete next[id];
      else next[id] = d;
      return next;
    });
  const send = (list: Drafts, then?: () => void) => {
    const ids = Object.keys(list).map(Number);
    if (!ids.length) return then?.();
    save.mutate(
      ids.map((id) => ({ id, answers: list[id]!.answers, status: list[id]!.status, reason: list[id]!.status === 'annulled' ? list[id]!.reason.trim() : '' })),
      {
        onSuccess: () => {
          setDrafts((all) => Object.fromEntries(Object.entries(all).filter(([k]) => !ids.includes(Number(k)))));
          then?.();
        },
      },
    );
  };
  const pending = Object.fromEntries(dirty.map((s) => [s.id, drafts[s.id]!]));
  const blocked = dirty.find((s) => drafts[s.id]!.status === 'annulled' && !drafts[s.id]!.reason.trim());
  const nextUnchecked = (after: number) => seats.slice(after + 1).concat(seats.slice(0, after + 1)).find((s, i) => i < seats.length - 1 && paperOf(s).status === 'pending');

  return (
    <>
      <header className="mb-4 flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
        <div className="min-w-0">
          <h1 className="flex items-center gap-2.5 text-[26px] font-semibold leading-[32px] tracking-[-0.03em] text-title md:text-[30px] md:leading-[36px]">
            <ScrollText size={22} className="shrink-0 text-primary" aria-hidden="true" />
            {sittingTitle(sheet)}
          </h1>
          <p className="t-subhead mt-0.5 text-ink-2">
            {sheet.exam.title}. {sittingWhen(sheet.starts_at, sheet.ends_at)}
            {sheet.room ? `, ${roomText(sheet.room)}` : ''}. {sheet.questions} questions.
            {sheet.keeper ? ' You keep the room, so every paper is yours.' : ''}
          </p>
        </div>
        {sheet.open && typedPending > 0 && (
          <Action
            variant="outline"
            icon={CircleCheck}
            disabled={checkTyped.isPending}
            onClick={() =>
              confirm({
                title: `Mark ${typedPending} typed ${typedPending === 1 ? 'paper' : 'papers'} checked?`,
                message: 'Each saved paper whose answers are typed and that isn’t checked yet becomes checked. Look over each against its sheet first.',
                onConfirm: () => checkTyped.mutate(),
              })
            }>
            Mark typed papers checked
          </Action>
        )}
      </header>

      <Counts sheet={sheet} />
      {checkTyped.isError && <Notice tone="error" message={describeError(checkTyped.error)} />}

      {!sheet.open && !published && (
        <div className="mt-3">
          <Notice tone="info" title={`The answer sheet opens at ${schoolClock(Date.parse(sheet.ends_at))}`} message="When the exam is over, type each paper’s answers here and check it." />
        </div>
      )}
      {published && <div className="mt-3"><Notice tone="success" title="Published" message="Students see their results. To change a paper, correct it with a reason: the student is told." /></div>}

      {seats.length === 0 ? (
        <Card className="mt-4">
          <p className="t-subhead text-ink-2">None of this sitting’s papers is yours to check.</p>
        </Card>
      ) : (
        <div className="mt-4 grid items-start gap-4 lg:grid-cols-[300px_minmax(0,1fr)]">
          <PaperList seats={seats} current={current} paperOf={paperOf} dirty={dirty} groups={groups} sheet={sheet} onPick={pick} open={listOpen} onToggle={() => setListOpen((v) => !v)} />
          <div ref={editor} className="scroll-mt-20">
            {seat && (sheet.open || published) ? (
              <Editor
                key={seat.id}
                sheet={sheet}
                seat={seat}
                draft={paperOf(seat)}
                unsaved={!!drafts[seat.id]}
                onChange={(d) => change(seat.id, d)}
                focusFirst={focusFirst}
                index={index}
                count={seats.length}
                onStep={(by) => {
                  const s = seats[index + by];
                  if (s) pick(s.id, true);
                }}
                busy={save.isPending}
                error={save.isError ? describeError(save.error) : blocked ? `${blocked.student.first_name} ${blocked.student.last_name}: write why the paper is annulled.` : null}
                canSave={dirty.length > 0 && !blocked}
                dirtyCount={dirty.length}
                onSave={() => send(pending)}
                onDone={() => {
                  const d = paperOf(seat);
                  const mine = d.status === 'pending' ? { ...d, status: 'checked' as const } : d;
                  const list = { ...pending };
                  if (!same(mine, draftOf(seat))) list[seat.id] = mine;
                  if (Object.values(list).some((x) => x.status === 'annulled' && !x.reason.trim())) return;
                  const next = nextUnchecked(index);
                  const go = () => send(list, () => next && pick(next.id, true));
                  if (d.status === 'pending' && !Object.values(d.answers).some(Boolean))
                    confirm({ title: 'Nothing is typed on this paper', message: 'Mark it checked with every question skipped?', onConfirm: go });
                  else go();
                }}
              />
            ) : (
              <Card>
                <p className="t-subhead text-ink-2">{sheet.open || published ? 'Choose a paper.' : `${seats.length} ${seats.length === 1 ? 'paper is' : 'papers are'} yours to check. They open here when the exam is over.`}</p>
              </Card>
            )}
          </div>
        </div>
      )}
    </>
  );
}

function Counts({ sheet }: { sheet: ExamSheet }) {
  const m = sheet.mine;
  const items: [string, number][] = [
    ['Papers', m.seats],
    ['Checked', m.checked],
    ['Not checked', m.pending],
    ['Absent or late', m.absent + m.late],
    ['Annulled', m.annulled],
  ];
  return (
    <dl className="grid grid-cols-3 gap-2 sm:grid-cols-5">
      {items.map(([label, n]) => (
        <div key={label} className="rounded-control border border-line bg-surface px-3 py-2.5">
          <dt className="t-micro text-ink-3">{label}</dt>
          <dd className="t-number mt-0.5 text-[22px] leading-none text-ink">{n}</dd>
        </div>
      ))}
    </dl>
  );
}

function PaperList({ seats, current, paperOf, dirty, groups, sheet, onPick, open, onToggle }: { seats: SheetSeat[]; current: number | null; paperOf: (s: SheetSeat) => Draft; dirty: SheetSeat[]; groups: number; sheet: ExamSheet; onPick: (id: number, focus?: boolean) => void; open: boolean; onToggle: () => void }) {
  const [find, setFind] = useState('');
  const shown = find.trim() ? seats.filter((s) => fullName(s).toLowerCase().includes(find.trim().toLowerCase())) : seats;
  const right = (s: SheetSeat) => {
    const d = paperOf(s);
    if (!sheet.key.length || !answered(d.status)) return null;
    if (!s.entered && d.status !== 'checked' && !Object.values(d.answers).some(Boolean)) return null;
    return sheet.key.filter((k) => markOf(k, d.answers[String(k.number)]) === 'right').length;
  };
  return (
    <Card className="!p-0 lg:sticky lg:top-4">
      <button type="button" onClick={onToggle} aria-expanded={open} className="flex w-full items-center justify-between gap-2 px-4 py-3 text-left lg:pointer-events-none">
        <span className="t-headline text-ink">
          Papers <span className="tabular text-ink-3">{seats.length}</span>
        </span>
        <span className="flex items-center gap-2">
          {dirty.length > 0 && <Pill tone="watch">{dirty.length} not saved</Pill>}
          <ChevronDown size={17} className={`text-ink-3 transition-transform lg:hidden ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
        </span>
      </button>
      <div className={`${open ? 'block' : 'hidden'} border-t border-line lg:block`}>
        {seats.length > 12 && (
          <div className="px-3 pt-3">
            <input value={find} onChange={(e) => setFind(e.target.value)} placeholder="Find a student" aria-label="Find a student" className="t-subhead h-9 w-full rounded-control border border-line bg-surface-2 px-3 text-ink outline-none focus:border-primary" />
          </div>
        )}
        <ul className="max-h-[calc(100dvh-220px)] overflow-y-auto p-1.5">
          {shown.map((s) => {
            const d = paperOf(s);
            const r = right(s);
            const on = s.id === current;
            const unsaved = dirty.includes(s);
            return (
              <li key={s.id}>
                <button
                  type="button"
                  onClick={() => onPick(s.id, true)}
                  aria-current={on ? 'true' : undefined}
                  className={`flex w-full items-center gap-2.5 rounded-control px-2.5 py-2 text-left transition-colors ${on ? 'bg-accent-tint' : 'hover:bg-surface-2'}`}>
                  <span className="min-w-0 flex-1">
                    <span className={`t-subhead block truncate ${on ? 'font-bold text-accent' : 'font-semibold text-ink'}`}>
                      {fullName(s)}
                      {unsaved && <span className="ml-1.5 inline-block size-1.5 rounded-full bg-watch align-middle" aria-label="not saved" />}
                    </span>
                    {groups > 1 && <span className="t-caption block truncate text-ink-3">{s.group.name}</span>}
                  </span>
                  {r != null && <span className="t-footnote tabular shrink-0 text-ink-2">{r}/{sheet.key.length}</span>}
                  <Pill tone={STATUS_TONE[d.status]} className="shrink-0">
                    {d.status === 'pending' && (s.entered || Object.values(d.answers).some(Boolean)) ? 'Typed' : STATUS_LABEL[d.status]}
                  </Pill>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </Card>
  );
}

type EditorProps = {
  sheet: ExamSheet;
  seat: SheetSeat;
  draft: Draft;
  unsaved: boolean;
  onChange: (d: Draft) => void;
  focusFirst: number;
  index: number;
  count: number;
  onStep: (by: number) => void;
  busy: boolean;
  error: string | null;
  canSave: boolean;
  dirtyCount: number;
  onSave: () => void;
  onDone: () => void;
};

function Editor(p: EditorProps) {
  const { sheet, seat } = p;
  const published = !!sheet.published_at;
  const [fixing, setFixing] = useState<Draft | null>(null);
  const correct = useCorrectPaper(sheet.id);
  // Typing before publication edits the draft; after it, only a correction does.
  const d = published ? (fixing ?? draftOf(seat)) : p.draft;
  const editable = published ? fixing != null : sheet.open;
  const set = (patch: Partial<Draft>) => (published ? setFixing({ ...d, ...patch }) : p.onChange({ ...d, ...patch }));
  const marks = sheet.key.map((k) => markOf(k, d.answers[String(k.number)]));
  const right = marks.filter((m) => m === 'right').length;
  const changes = sheet.changes.filter((c) => c.seat_id === seat.id);
  const showGrid = answered(d.status);
  const missingReason = d.status === 'annulled' && !d.reason.trim();

  return (
    <Card className="flex flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="t-title3 text-ink">{fullName(seat)}</h2>
          <p className="t-footnote text-ink-2">
            {seat.group.name}
            {seat.checked_by ? `. Checked by ${seat.checked_by}` : seat.entered_by ? `. Typed by ${seat.entered_by}` : ''}
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="t-footnote tabular mr-1 text-ink-3">
            {p.index + 1} of {p.count}
          </span>
          <button type="button" onClick={() => p.onStep(-1)} disabled={p.index === 0} aria-label="Previous paper" className="flex size-9 items-center justify-center rounded-control border border-line text-ink hover:bg-surface-2 disabled:opacity-40">
            <ChevronLeft size={17} />
          </button>
          <button type="button" onClick={() => p.onStep(1)} disabled={p.index === p.count - 1} aria-label="Next paper" className="flex size-9 items-center justify-center rounded-control border border-line text-ink hover:bg-surface-2 disabled:opacity-40">
            <ChevronRight size={17} />
          </button>
        </div>
      </div>

      <fieldset>
        <legend className="t-micro mb-1.5 text-ink-3">Paper</legend>
        {editable ? (
          <div role="radiogroup" aria-label="The paper’s status" className="flex flex-wrap gap-1.5">
            {(published ? FIXING : TYPING).map((st) => {
              const on = d.status === st;
              return (
                <button
                  key={st}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => set({ status: st })}
                  className={`t-subhead h-9 rounded-full border px-3.5 font-semibold transition-colors ${on ? 'border-primary bg-primary text-on-primary' : 'border-line bg-surface text-ink hover:bg-surface-2'}`}>
                  {STATUS_LABEL[st]}
                </button>
              );
            })}
          </div>
        ) : (
          <Pill tone={STATUS_TONE[d.status]}>{STATUS_LABEL[d.status]}</Pill>
        )}
        {d.status === 'annulled' &&
          (editable ? (
            <div className="mt-2.5">
              <label htmlFor="annul-reason" className="t-footnote mb-1 block text-ink-2">
                Why is it annulled? The student reads this.
              </label>
              <input id="annul-reason" value={d.reason} maxLength={REASON_MAX} onChange={(e) => set({ reason: e.target.value })} placeholder="Used a phone during the exam" className={`t-subhead h-10 w-full rounded-control border bg-surface-2 px-3 text-ink outline-none focus:border-primary ${missingReason ? 'border-bad' : 'border-line'}`} />
            </div>
          ) : (
            d.reason && <p className="t-footnote mt-1.5 text-ink-2">{d.reason}</p>
          ))}
        {(d.status === 'absent' || d.status === 'late') && <p className="t-footnote mt-2 text-ink-2">An {d.status === 'absent' ? 'absent' : 'late'} paper has no result, and the student’s term grade is left as it was.</p>}
      </fieldset>

      {showGrid && (
        <div>
          <div className="mb-2 flex items-baseline justify-between gap-3">
            <h3 className="t-micro text-ink-3">Answers</h3>
            {sheet.key.length > 0 && (
              <p className="t-subhead text-ink-2">
                <span className="t-number text-[18px] text-ink">{right}</span> of {sheet.key.length} right
              </p>
            )}
          </div>
          <AnswerGrid keyItems={sheet.key} answers={d.answers} marks={marks} editable={editable} focusFirst={p.focusFirst} onAnswer={(n, v) => set({ answers: { ...d.answers, [n]: v } })} />
          {editable && <p className="t-caption mt-2 text-ink-3">Type a letter and it moves on. Arrows move between questions; Backspace clears. Right and wrong are a preview from the key: the paper is graded when it’s saved.</p>}
        </div>
      )}

      {published ? (
        fixing ? (
          <form
            className="flex flex-col gap-2.5 border-t border-line pt-4"
            onSubmit={(e) => {
              e.preventDefault();
              if (!fixing.reason.trim() || d.status === 'pending') return;
              correct.mutate({ seat: seat.id, answers: d.answers, status: d.status as Exclude<SeatStatus, 'pending'>, reason: fixing.reason.trim() }, { onSuccess: () => setFixing(null) });
            }}>
            <p className="t-footnote text-ink-2">The student is told of the correction and its reason, and their term grade follows. An open re-check of this paper is answered with it.</p>
            {d.status !== 'annulled' && (
              <>
                <label htmlFor="fix-reason" className="t-footnote text-ink-2">
                  Why the correction?
                </label>
                <input id="fix-reason" value={fixing.reason} maxLength={REASON_MAX} onChange={(e) => setFixing({ ...fixing, reason: e.target.value })} placeholder="Question 14 was typed wrongly: the sheet says C" className="t-subhead h-10 w-full rounded-control border border-line bg-surface-2 px-3 text-ink outline-none focus:border-primary" />
              </>
            )}
            {correct.isError && <Notice tone="error" message={describeError(correct.error)} />}
            <div className="flex flex-wrap justify-end gap-2.5">
              <Action variant="outline" onClick={() => setFixing(null)}>
                Cancel
              </Action>
              <Action type="submit" disabled={!fixing.reason.trim() || correct.isPending || same(fixing, draftOf(seat))}>
                {correct.isPending ? 'Saving…' : 'Save the correction'}
              </Action>
            </div>
          </form>
        ) : (
          <div className="flex justify-end border-t border-line pt-4">
            <Action variant="outline" icon={PencilLine} onClick={() => setFixing({ ...draftOf(seat), reason: seat.status === 'annulled' ? seat.reason : '' })}>
              Correct this paper
            </Action>
          </div>
        )
      ) : (
        <div className="flex flex-col gap-2.5 border-t border-line pt-4">
          {p.error && <Notice tone="error" message={p.error} />}
          <div className="flex flex-wrap items-center justify-end gap-2.5">
            {p.unsaved && <span className="t-footnote mr-auto text-watch">Not saved yet</span>}
            <Action variant="outline" onClick={p.onSave} disabled={!p.canSave || p.busy}>
              {p.dirtyCount > 1 ? `Save ${p.dirtyCount} papers` : 'Save'}
            </Action>
            <Action onClick={p.onDone} disabled={p.busy || missingReason}>
              {p.busy ? 'Saving…' : d.status === 'pending' ? 'Checked, next paper' : 'Save, next paper'}
            </Action>
          </div>
        </div>
      )}

      {changes.length > 0 && <Journal changes={changes} />}
    </Card>
  );
}

function AnswerGrid({ keyItems, answers, marks, editable, focusFirst, onAnswer }: { keyItems: ExamKeyItem[]; answers: Record<string, string>; marks: (Mark | null)[]; editable: boolean; focusFirst: number; onAnswer: (n: string, v: string) => void }) {
  const cells = useRef<(HTMLInputElement | null)[]>([]);
  const go = (i: number) => {
    const el = cells.current[Math.max(0, Math.min(keyItems.length - 1, i))];
    el?.focus();
    el?.select();
  };
  // A paper picked from the list: the cursor waits in its first empty cell.
  useEffect(() => {
    if (!focusFirst || !editable) return;
    const empty = keyItems.findIndex((k) => !answers[String(k.number)]);
    go(empty < 0 ? 0 : empty);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusFirst]);
  const onKey = (e: KeyboardEvent<HTMLInputElement>, i: number, k: ExamKeyItem) => {
    const n = String(k.number);
    const value = answers[n] ?? '';
    if (e.key === 'ArrowRight' || (e.key === 'Enter' && !e.shiftKey)) {
      e.preventDefault();
      go(i + 1);
    } else if (e.key === 'ArrowLeft' || (e.key === 'Enter' && e.shiftKey)) {
      e.preventDefault();
      go(i - 1);
    } else if (k.type === 'mcq') {
      if (/^[a-d]$/i.test(e.key) && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        onAnswer(n, e.key.toUpperCase());
        go(i + 1);
      } else if (e.key === 'Backspace' || e.key === 'Delete' || e.key === ' ') {
        e.preventDefault();
        if (value) onAnswer(n, '');
        else if (e.key === 'Backspace') go(i - 1);
      } else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey) {
        e.preventDefault(); // only A to D on a multiple-choice question
      }
    } else if (e.key === 'Backspace' && !value) {
      e.preventDefault();
      go(i - 1);
    }
  };
  const keyText = (k: ExamKeyItem) => (k.type === 'mcq' ? (k.correct ?? '') : (k.accepted[0] ?? ''));
  return (
    <ol className="grid grid-cols-[repeat(auto-fill,minmax(58px,1fr))] gap-1.5">
      {keyItems.map((k, i) => {
        const n = String(k.number);
        const value = answers[n] ?? '';
        const m = marks[i];
        const look = m === 'right' ? 'border-good/45 bg-good-tint' : m === 'wrong' ? 'border-bad/45 bg-bad-tint' : 'border-line bg-surface-2';
        return (
          <li key={n} className={`relative flex flex-col rounded-[10px] border ${look} ${k.type === 'grid_in' ? 'col-span-2' : ''}`}>
            <label htmlFor={`q-${n}`} className="t-caption px-1.5 pt-1 font-bold text-ink-3">
              {n}
              {k.type === 'grid_in' && <span className="font-medium"> grid-in</span>}
            </label>
            {editable ? (
              <input
                id={`q-${n}`}
                ref={(el) => {
                  cells.current[i] = el;
                }}
                value={value}
                onKeyDown={(e) => onKey(e, i, k)}
                onChange={(e) => {
                  // Phones' keyboards send no key names: take what was typed.
                  const v = e.target.value;
                  if (k.type === 'mcq') {
                    const letter = v.slice(-1).toUpperCase();
                    if (/^[A-D]$/.test(letter)) {
                      onAnswer(n, letter);
                      go(i + 1);
                    } else if (!v) onAnswer(n, '');
                  } else onAnswer(n, v.slice(0, ANSWER_MAX));
                }}
                onFocus={(e) => e.target.select()}
                maxLength={k.type === 'mcq' ? 2 : ANSWER_MAX}
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="characters"
                spellCheck={false}
                aria-label={`Question ${n}${m ? `, ${m}` : ''}`}
                className="t-number h-9 w-full bg-transparent px-1.5 pb-1 text-center text-[19px] uppercase text-ink outline-none"
              />
            ) : (
              <span className="t-number h-9 px-1.5 pb-1 text-center text-[19px] leading-9 text-ink" aria-label={`Question ${n}: ${value || 'blank'}${m ? `, ${m}` : ''}`}>
                {value || <span className="text-ink-3">–</span>}
              </span>
            )}
            {m === 'wrong' && <span className="t-caption -mt-1 pb-1 text-center font-semibold text-bad">{keyText(k)}</span>}
          </li>
        );
      })}
    </ol>
  );
}

const fieldText = (c: ExamChange) => (c.field === 'status' ? 'Paper' : `Question ${c.field}`);
const valueText = (c: ExamChange, v: string) => (c.field === 'status' ? (STATUS_LABEL[v as SeatStatus] ?? v) : v || 'blank');

function Journal({ changes }: { changes: ExamChange[] }) {
  const now = useNow();
  const [open, setOpen] = useState(false);
  const list = useMemo(() => [...changes].sort((a, b) => b.at.localeCompare(a.at)), [changes]);
  return (
    <div className="border-t border-line pt-3">
      <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} className="t-subhead flex items-center gap-2 font-semibold text-ink-2 hover:text-ink">
        <History size={16} aria-hidden="true" />
        Changes <span className="tabular text-ink-3">{list.length}</span>
        <ChevronDown size={15} className={`transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
      </button>
      {open && (
        <ul className="mt-2 flex flex-col gap-1.5">
          {list.map((c, i) => (
            <li key={i} className="t-footnote rounded-control bg-surface-2 px-3 py-2 text-ink-2">
              <span className="font-semibold text-ink">{fieldText(c)}</span>: {valueText(c, c.old)} to {valueText(c, c.new)}
              <span className="text-ink-3">
                , {c.by}, {relativeDay(Date.parse(c.at), now)} {schoolClock(Date.parse(c.at))}
              </span>
              {c.reason && <span className="mt-0.5 block text-ink">{c.reason}</span>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
