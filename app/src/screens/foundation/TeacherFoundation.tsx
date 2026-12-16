import { BookOpen, CalendarClock, Check, ChevronRight, Lock, Minus, Pencil, Plus, Trash2, Users } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';

import { ApiError } from '@/api/client';
import { describeError } from '@/api/errors';
import { useDeleteDue, useFoundationGroup, useFoundationMap, useSetDue, useSetPosition, type DueDate, type DueKind, type GroupFoundation, type Position } from '@/api/foundation';
import { dueLong, fromLocalInput, toLocalInput } from '@/components/assignments/format';
import { Spinner } from '@/components/Button';
import { Notice } from '@/components/Notice';
import { EmptyState, Skeleton } from '@/components/States';
import { Pill } from '@/components/ui';
import { useNow } from '@/lib/clock';
import { normalCase } from '@/lib/groups';
import { formatDate } from '@/lib/schedule';

// The teacher's side of the Foundation course (spec 41.9–41.11): the
// group's lesson ("Today: lesson 7", changed with one tap: −/+ and Save),
// the group's progress table (students × lessons, then the checkpoints and
// month tests), and the due dates. A student's work opens read only
// (screens/foundation/StudentWork): nobody changes a student's work.

/** How the group's lesson was found: counted from the lessons held, or set by a teacher. */
function howCounted(p: Position): string {
  const since = formatDate(p.anchor.since);
  if (p.anchor.set_by === 'teacher') return p.held > 0 ? `Set to lesson ${p.anchor.lesson} on ${since}, then ${p.held} ${p.held === 1 ? 'lesson' : 'lessons'} held.` : `Set by a teacher on ${since}.`;
  return `Counted from the lessons held since ${since} (${p.counted === 'attendance' ? 'attendance' : 'the timetable'}).`;
}

/**
 * The group's lesson today, with a link to the teacher's view of it and a
 * one-tap change: −/+ to the right lesson, then Save.
 */
export function TodayLesson({ groupId, position, compact = false }: { groupId: number; position: Position; compact?: boolean }) {
  const map = useFoundationMap();
  const set = useSetPosition(groupId);
  const [editing, setEditing] = useState<number | null>(null);
  const total = map.data?.course.lessons ?? map.data?.units.reduce((n, u) => n + u.lessons.length, 0) ?? position.lesson;
  const titleOf = (n: number) => map.data?.units.flatMap((u) => u.lessons).find((l) => l.number === n)?.title ?? '';
  const save = () => {
    if (editing == null) return;
    if (editing === position.lesson) return setEditing(null);
    set.mutate(editing, { onSuccess: () => setEditing(null) });
  };
  return (
    <div className={`flex flex-col gap-2 rounded-control border border-line bg-surface-2 ${compact ? 'px-3 py-2.5' : 'px-4 py-3'}`}>
      {editing == null ? (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-[9px] bg-primary text-[14px] font-bold text-on-primary tabular" aria-hidden="true">
            {position.lesson}
          </span>
          <Link to={`/teach/foundation/lessons/${position.lesson_id}`} className="group min-w-0 flex-1 basis-40">
            <span className="t-micro block text-ink-3">Foundation Math today</span>
            <span className="t-subhead block font-bold text-ink group-hover:underline">
              Today: lesson {position.lesson}, {position.title}
            </span>
          </Link>
          <button type="button" onClick={() => (set.reset(), setEditing(position.lesson))} className="t-subhead inline-flex h-9 items-center gap-1.5 rounded-full border border-line-strong bg-surface px-3.5 font-bold text-ink hover:bg-surface-2">
            <Pencil size={14} aria-hidden="true" /> Change
          </button>
        </div>
      ) : (
        <div className="flex flex-col gap-2.5">
          <p className="t-subhead font-bold text-ink">Which lesson is the group on today?</p>
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-1.5" role="group" aria-label="Lesson number">
              <button
                type="button"
                onClick={() => setEditing((n) => Math.max(1, (n ?? 1) - 1))}
                disabled={editing <= 1}
                aria-label="One lesson back"
                className="flex size-10 items-center justify-center rounded-full border border-line-strong bg-surface text-ink hover:bg-surface-2 disabled:opacity-40">
                <Minus size={17} aria-hidden="true" />
              </button>
              <span className="t-title3 min-w-[64px] text-center text-ink tabular" aria-live="polite">
                Lesson {editing}
              </span>
              <button
                type="button"
                onClick={() => setEditing((n) => Math.min(total, (n ?? 1) + 1))}
                disabled={editing >= total}
                aria-label="One lesson on"
                className="flex size-10 items-center justify-center rounded-full border border-line-strong bg-surface text-ink hover:bg-surface-2 disabled:opacity-40">
                <Plus size={17} aria-hidden="true" />
              </button>
            </div>
            <span className="t-subhead min-w-0 flex-1 basis-40 text-ink-2">{titleOf(editing)}</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={save} disabled={set.isPending} className="lift inline-flex h-9 items-center gap-1.5 rounded-full bg-primary px-4 text-[13.5px] font-bold text-on-primary hover:bg-primary-hover disabled:opacity-60">
              {set.isPending ? <Spinner className="size-3.5" /> : <Check size={15} strokeWidth={2.6} aria-hidden="true" />} Save
            </button>
            <button type="button" onClick={() => setEditing(null)} className="t-subhead h-9 rounded-full px-3 font-bold text-ink-2 hover:text-ink">
              Cancel
            </button>
            <span className="t-footnote text-ink-3">Students in the group open lessons up to this one.</span>
          </div>
          {set.error ? (
            <p className="t-footnote text-bad" role="alert">
              {describeError(set.error)}
            </p>
          ) : null}
        </div>
      )}
      {!compact && editing == null && <p className="t-footnote text-ink-3">{howCounted(position)}</p>}
    </div>
  );
}

/** The group page's Foundation tab. */
export function GroupFoundationTab({ groupId }: { groupId: number }) {
  const q = useFoundationGroup(groupId);
  if (q.isPending) return <Skeleton height={300} radius={16} />;
  if (q.isError) return <Notice tone={q.error instanceof ApiError && q.error.code === 'not_foundation_group' ? 'info' : 'error'} message={describeError(q.error)} />;
  const g = q.data;
  return (
    <div className="flex min-w-0 flex-col gap-5">
      <TodayLesson groupId={groupId} position={g.position} />
      <ProgressTable g={g} groupId={groupId} />
      <DueDates g={g} groupId={groupId} />
    </div>
  );
}

function ProgressTable({ g, groupId }: { g: GroupFoundation; groupId: number }) {
  if (g.students.length === 0) return <EmptyState icon={Users} title="No students yet" message="Students show up here once the office adds them to this group." />;
  // Lessons by unit, for the header's first row.
  const units = g.units.map((u) => ({ ...u, span: g.lessons.filter((l) => l.unit === u.id).length })).filter((u) => u.span > 0);
  const th = 'border-b border-line px-1 py-1.5 font-medium text-ink-3';
  return (
    <section className="flex min-w-0 flex-col gap-2.5" aria-labelledby="fp-title">
      <h2 id="fp-title" className="t-title3 text-ink">
        Progress
      </h2>
      <p className="t-footnote flex flex-wrap items-center gap-x-4 gap-y-1 text-ink-2">
        <Legend className="bg-fill-good" text="Done" />
        <Legend className="bg-watch-tint ring-1 ring-inset ring-fill-watch" text="Level check best %" />
        <Legend className="bg-surface-2" text="Open, not started" />
        <span className="inline-flex items-center gap-1.5">
          <Lock size={11} aria-hidden="true" /> Locked
        </span>
        <span>Under each cell: core homework done</span>
      </p>
      <div className="max-w-full overflow-x-auto overscroll-x-contain rounded-card border border-line bg-surface">
        <table className="border-separate border-spacing-0 text-[12px]">
          <caption className="sr-only">Each student’s Foundation lessons, checkpoints and month tests</caption>
          <thead>
            <tr>
              <th scope="col" className="sticky left-0 z-10 min-w-[132px] border-b border-r border-line bg-surface px-3 py-2 text-left font-semibold text-ink-2">
                Student
              </th>
              {units.map((u) => (
                <th key={u.id} scope="colgroup" colSpan={u.span} className="border-b border-l border-line px-2 py-2 text-left font-semibold text-ink-2">
                  <span className="block max-w-[150px] truncate" title={u.title}>
                    Stop {u.number}
                  </span>
                </th>
              ))}
              {g.units.length > 0 && (
                <th scope="colgroup" colSpan={g.units.length} className="border-b border-l border-line px-2 py-2 text-left font-semibold text-ink-2">
                  Checkpoints
                </th>
              )}
              {g.tests.length > 0 && (
                <th scope="colgroup" colSpan={g.tests.length} className="border-b border-l border-line px-2 py-2 text-left font-semibold text-ink-2">
                  Month tests
                </th>
              )}
              <th scope="col" className="border-b border-l border-line px-3 py-2 text-right font-semibold text-ink-2">
                Done
              </th>
            </tr>
            <tr>
              <th scope="col" className="sticky left-0 z-10 border-b border-r border-line bg-surface px-3 py-1.5 text-left font-medium text-ink-3">
                Lesson
              </th>
              {g.lessons.map((l) => (
                <th key={l.id} scope="col" title={l.title} className={`${th} text-center tabular ${l.number === g.position.lesson ? 'bg-accent-tint font-bold text-accent' : ''}`}>
                  <span className="sr-only">Lesson </span>
                  {l.number}
                  {l.number === g.position.lesson && <span className="sr-only">, today</span>}
                </th>
              ))}
              {g.units.map((u, k) => (
                <th key={u.id} scope="col" title={`Stop ${u.number} checkpoint: ${u.title}`} className={`${th} text-center ${k === 0 ? 'border-l' : ''}`}>
                  S{u.number}
                </th>
              ))}
              {g.tests.map((t, k) => (
                <th key={t.id} scope="col" title={`Month ${t.month} test`} className={`${th} text-center ${k === 0 ? 'border-l' : ''}`}>
                  M{t.month}
                </th>
              ))}
              <th className="border-b border-l border-line" />
            </tr>
          </thead>
          <tbody>
            {g.students.map((s) => {
              const name = normalCase(`${s.first_name} ${s.last_name}`);
              return (
                <tr key={s.client_id}>
                  <th scope="row" className="sticky left-0 z-10 border-b border-r border-line bg-surface px-3 py-1.5 text-left font-normal">
                    <Link to={`/groups/${groupId}/foundation/students/${s.client_id}`} className="t-footnote flex max-w-[150px] items-center gap-1 font-semibold text-ink hover:text-accent hover:underline">
                      <span className="truncate">{name}</span>
                      <ChevronRight size={13} className="shrink-0 text-ink-3" aria-hidden="true" />
                    </Link>
                  </th>
                  {g.lessons.map((l, i) => {
                    const c = s.lessons[i];
                    if (!c) return <td key={l.id} className="border-b border-line" />;
                    const hw = `${c.homework_core.final}/${c.homework_core.total}`;
                    const words = c.state === 'done' ? 'done' : c.state === 'locked' ? 'locked' : `${c.level_check_passed ? 'level check passed' : c.level_check_best != null ? `level check best ${c.level_check_best}%` : 'level check not taken'}, homework ${hw}`;
                    const look = c.state === 'done' ? 'bg-fill-good text-white' : c.state === 'locked' ? 'text-ink-3' : c.level_check_best != null ? 'bg-watch-tint text-watch ring-1 ring-inset ring-fill-watch' : 'bg-surface-2 text-ink-3';
                    return (
                      <td key={l.id} className={`border-b border-line p-[3px] ${l.number === g.position.lesson ? 'bg-accent-tint/60' : ''}`}>
                        <span title={`${name}, lesson ${l.number}: ${words}`} aria-label={`Lesson ${l.number}: ${words}`} className={`flex h-9 w-10 flex-col items-center justify-center rounded-[6px] leading-none tabular ${look}`}>
                          <span className="text-[11px] font-bold">{c.state === 'done' ? <Check size={13} strokeWidth={3} aria-hidden="true" /> : c.state === 'locked' ? <Lock size={11} aria-hidden="true" /> : c.level_check_best != null ? `${c.level_check_best}%` : '·'}</span>
                          {c.state !== 'locked' && c.homework_core.total > 0 && <span className={`mt-0.5 text-[9.5px] ${c.state === 'done' ? 'text-white/85' : 'text-ink-3'}`}>{hw}</span>}
                        </span>
                      </td>
                    );
                  })}
                  {g.units.map((u, k) => (
                    <BestCell key={u.id} cell={s.checkpoints[u.id]} pass={u.pass_percent} label={`Stop ${u.number} checkpoint`} first={k === 0} />
                  ))}
                  {g.tests.map((t, k) => (
                    <BestCell key={t.id} cell={s.tests[t.id]} pass={t.pass_percent} label={`Month ${t.month} test`} first={k === 0} />
                  ))}
                  <td className="border-b border-l border-line px-3 py-1.5 text-right font-bold text-ink tabular">
                    {s.done_lessons}/{g.lessons.length}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="t-caption font-normal text-ink-3">A lesson is done when its level check is passed and the core homework is finished. The highlighted column is the group’s lesson today. Open a student to see their answers.</p>
    </section>
  );
}

function BestCell({ cell, pass, label, first }: { cell: { best: number | null; passed: boolean; tries: number } | undefined; pass: number; label: string; first: boolean }) {
  const words = !cell || cell.tries === 0 ? 'not taken' : `best ${cell.best}%${cell.passed ? ', passed' : `, ${pass}% to pass`}, ${cell.tries} ${cell.tries === 1 ? 'try' : 'tries'}`;
  return (
    <td className={`border-b border-line p-[3px] ${first ? 'border-l' : ''}`}>
      <span
        title={`${label}: ${words}`}
        aria-label={`${label}: ${words}`}
        className={`flex h-9 w-10 items-center justify-center rounded-[6px] text-[11px] font-bold tabular ${!cell || cell.tries === 0 ? 'bg-surface-2 text-ink-3' : cell.passed ? 'bg-good-tint text-good' : 'bg-watch-tint text-watch'}`}>
        {!cell || cell.tries === 0 ? '·' : `${cell.best}%`}
      </span>
    </td>
  );
}

function Legend({ className, text }: { className: string; text: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className={`inline-block size-3 rounded-[3px] ${className}`} aria-hidden="true" />
      {text}
    </span>
  );
}

const DUE_KINDS: { value: DueKind; label: string }[] = [
  { value: 'homework_core', label: 'A lesson’s homework' },
  { value: 'checkpoint', label: 'A stop checkpoint' },
  { value: 'month_test', label: 'A month test' },
];

/** Due dates: for a lesson's core homework, a checkpoint or a month test. Each student does it in their own attempt. */
function DueDates({ g, groupId }: { g: GroupFoundation; groupId: number }) {
  const now = useNow();
  const setDue = useSetDue(groupId);
  const remove = useDeleteDue(groupId);
  const [kind, setKind] = useState<DueKind>('homework_core');
  const places = kind === 'homework_core' ? g.lessons.map((l) => ({ value: l.id, label: `Lesson ${l.number}: ${l.title}` })) : kind === 'checkpoint' ? g.units.map((u) => ({ value: u.id, label: `Stop ${u.number}: ${u.title}` })) : g.tests.map((t) => ({ value: t.id, label: `Month ${t.month} test` }));
  const [place, setPlace] = useState<string>(() => g.position.lesson_id);
  const placeNow = places.some((p) => p.value === place) ? place : (places[0]?.value ?? '');
  const [when, setWhen] = useState(() => toLocalInput(new Date(Date.now() + 2 * 86_400_000).toISOString()).slice(0, 11) + '18:00');
  const fields = setDue.error instanceof ApiError ? setDue.error.fields : undefined;
  const past = !!when && Date.parse(fromLocalInput(when)) <= now;
  const submit = () => {
    if (!when || past || !placeNow) return;
    setDue.mutate({ kind, place: placeNow, due_at: fromLocalInput(when) });
  };
  return (
    <section className="flex flex-col gap-3" aria-labelledby="fd-title">
      <h2 id="fd-title" className="t-title3 text-ink">
        Due dates
      </h2>
      {g.due_dates.length === 0 ? (
        <p className="t-subhead text-ink-2">No due dates yet. Students can still do everything at their own pace.</p>
      ) : (
        <ul className="divide-y divide-line overflow-hidden rounded-card border border-line bg-surface">
          {g.due_dates.map((d) => (
            <DueRow key={d.id} d={d} total={g.students.length} now={now} onRemove={() => remove.mutate(d.id)} removing={remove.isPending && remove.variables === d.id} />
          ))}
        </ul>
      )}
      {remove.error ? <p className="t-footnote text-bad">{describeError(remove.error)}</p> : null}
      <form
        className="flex flex-col gap-3 rounded-card border border-line bg-surface p-4"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}>
        <p className="t-headline text-ink">Set a due date</p>
        <div className="grid gap-3 md:grid-cols-[minmax(0,220px)_minmax(0,1fr)_minmax(0,240px)]">
          <label className="flex min-w-0 flex-col gap-1">
            <span className="t-footnote font-bold text-ink-2">What</span>
            <select value={kind} onChange={(e) => setKind(e.target.value as DueKind)} className="h-11 w-full min-w-0 rounded-control border border-line bg-surface px-3 text-[15px] text-ink">
              {DUE_KINDS.map((k) => (
                <option key={k.value} value={k.value}>
                  {k.label}
                </option>
              ))}
            </select>
          </label>
          <label className="flex min-w-0 flex-col gap-1">
            <span className="t-footnote font-bold text-ink-2">Which</span>
            <select value={placeNow} onChange={(e) => setPlace(e.target.value)} aria-invalid={!!fields?.place} className="h-11 w-full min-w-0 rounded-control border border-line bg-surface px-3 text-[15px] text-ink aria-[invalid=true]:border-bad">
              {places.map((p) => (
                <option key={p.value} value={p.value}>
                  {p.label}
                </option>
              ))}
            </select>
          </label>
          <label className="flex min-w-0 flex-col gap-1">
            <span className="t-footnote font-bold text-ink-2">Due (Tashkent time)</span>
            <input type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} aria-invalid={past || !!fields?.due_at} className="h-11 w-full min-w-0 rounded-control border border-line bg-surface px-3 text-[15px] text-ink aria-[invalid=true]:border-bad" />
          </label>
        </div>
        {past && <p className="t-footnote text-bad">Choose a time in the future.</p>}
        {setDue.error && !past ? <p className="t-footnote text-bad">{fields?.due_at ? 'Choose a time in the future.' : describeError(setDue.error)}</p> : null}
        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" disabled={setDue.isPending || past || !when} className="lift inline-flex h-10 items-center gap-1.5 rounded-full bg-primary px-4 text-[14px] font-bold text-on-primary hover:bg-primary-hover disabled:opacity-50">
            {setDue.isPending ? <Spinner className="size-4" /> : <CalendarClock size={16} aria-hidden="true" />} Save the due date
          </button>
          <span className="t-footnote text-ink-3">The group’s students get a notification. Setting it again moves it.</span>
        </div>
        {setDue.isSuccess && !setDue.isPending && (
          <p className="t-footnote text-good" role="status">
            Saved.
          </p>
        )}
      </form>
    </section>
  );
}

function DueRow({ d, total, now, onRemove, removing }: { d: DueDate; total: number; now: number; onRemove: () => void; removing: boolean }) {
  const [sure, setSure] = useState(false);
  const over = Date.parse(d.due_at) < now;
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
      <span className="flex size-9 shrink-0 items-center justify-center rounded-[10px] bg-surface-2 text-ink-2">
        <BookOpen size={17} aria-hidden="true" />
      </span>
      <span className="min-w-0 flex-1 basis-48">
        <span className="t-subhead block font-bold text-ink">{d.title}</span>
        <span className={`t-footnote block ${over ? 'text-ink-3' : 'text-ink-2'}`}>
          {over ? 'Was due' : 'Due'} {dueLong(d.due_at)}
        </span>
      </span>
      <Pill tone={d.done >= total && total > 0 ? 'good' : 'neutral'}>
        {d.done} of {total} done{d.done > 0 ? `, ${d.on_time} on time` : ''}
      </Pill>
      {sure ? (
        <span className="flex items-center gap-1.5">
          <button type="button" onClick={onRemove} disabled={removing} className="t-footnote inline-flex h-8 items-center gap-1 rounded-full bg-bad-tint px-3 font-bold text-bad disabled:opacity-60">
            {removing && <Spinner className="size-3" />} Remove
          </button>
          <button type="button" onClick={() => setSure(false)} className="t-footnote h-8 rounded-full px-2 font-bold text-ink-2 hover:text-ink">
            Keep
          </button>
        </span>
      ) : (
        <button type="button" onClick={() => setSure(true)} aria-label={`Remove the due date of ${d.title}`} className="flex size-8 items-center justify-center rounded-full text-ink-3 hover:bg-surface-2 hover:text-bad">
          <Trash2 size={15} aria-hidden="true" />
        </button>
      )}
    </li>
  );
}
