import { BookOpen, CalendarClock, Check, ChevronRight, History, Lock, Map as MapIcon, RotateCcw, Trash2, Users } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';

import { ApiError } from '@/api/client';
import { describeError } from '@/api/errors';
import { homeworkOf, mistakesLeft, plainText, stopTitle, useDeleteDue, useFoundationGroup, useSetDue, type DueDate, type DueKind, type GroupFoundation } from '@/api/foundation';
import { dueLong, fromLocalInput, toLocalInput } from '@/components/assignments/format';
import { Spinner } from '@/components/Button';
import { Notice } from '@/components/Notice';
import { EmptyState, Skeleton } from '@/components/States';
import { Pill, Segmented } from '@/components/ui';
import { useNow } from '@/lib/clock';
import { normalCase } from '@/lib/groups';

import { FlowLog, FlowPanel } from './Flow';

// The teacher's side of the Foundation course (spec 41.9–41.11, 42.3): the
// group's place in the lesson flow with Start learning, Confirm done, Add
// extra stop and Undo (`Flow`), its extra stops, the progress table
// (students × lessons, then the checkpoints and month tests; or each lesson's
// homework: exercises, mistakes left, done), the due dates and the flow's log. A student's work opens read only
// (screens/foundation/StudentWork): nobody changes a student's work.

/** The group page's Foundation tab. */
export function GroupFoundationTab({ groupId }: { groupId: number }) {
  const q = useFoundationGroup(groupId);
  if (q.isPending) return <Skeleton height={300} radius={16} />;
  if (q.isError) return <Notice tone={q.error instanceof ApiError && q.error.code === 'not_foundation_group' ? 'info' : 'error'} message={describeError(q.error)} />;
  const g = q.data;
  return (
    <div className="flex min-w-0 flex-col gap-5">
      <div className="flex flex-col gap-2">
        <FlowPanel groupId={groupId} flow={g.flow} />
        <Link to={`/foundation?group=${groupId}`} className="t-footnote inline-flex items-center gap-1 self-start font-bold text-accent hover:underline">
          <MapIcon size={13} aria-hidden="true" /> See the group on the course map
        </Link>
      </div>
      <ExtraStops g={g} groupId={groupId} />
      <ProgressTable g={g} groupId={groupId} />
      <DueDates g={g} groupId={groupId} />
      <FlowLog flow={g.flow} />
    </div>
  );
}

const STOP_STATE = { not_yet: { tone: 'neutral', text: 'Not started' }, learning: { tone: 'primary', text: 'Learning' }, done: { tone: 'good', text: 'Done' } } as const;
const at = (iso: string) => new Date(iso).toLocaleString('en-GB', { timeZone: 'Asia/Tashkent', day: 'numeric', month: 'short' });

/** The group's extra stops (spec 42.5), in the flow's order: what each holds, and how many students passed its new level check. */
function ExtraStops({ g, groupId }: { g: GroupFoundation; groupId: number }) {
  const stops = g.extra_stops.filter((x) => !x.removed_at);
  if (stops.length === 0) return null;
  return (
    <section className="flex flex-col gap-2.5" aria-labelledby="fx-title">
      <h2 id="fx-title" className="t-title3 text-ink">
        Extra stops
      </h2>
      <ul className="flex flex-col gap-2.5">
        {stops.map((x) => {
          const passed = g.students.filter((s) => s.extra_stops[x.id]?.level_check.passed).length;
          const st = STOP_STATE[x.state];
          return (
            <li key={x.id}>
              <Link to={`/groups/${groupId}/foundation/extra-stops/${x.id}`} className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-card border border-line bg-surface px-4 py-3 transition-colors hover:bg-surface-2">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-teal/15 text-teal" aria-hidden="true">
                  <RotateCcw size={17} strokeWidth={2.4} />
                </span>
                <span className="min-w-0 flex-1 basis-52">
                  <span className="t-subhead block font-bold text-ink">{stopTitle(x.number, x.lesson)}</span>
                  <span className="t-footnote block text-ink-2">
                    {plainText(x.lesson_title)}. Review {x.review.length}, fresh set {x.fresh.length}, level check {x.level_check.length}
                  </span>
                  <span className="t-footnote block text-ink-3">
                    Added by {x.teacher?.name ?? 'a teacher'}, {at(x.created_at)}
                  </span>
                  {x.level_check_size > 0 && <span className={`t-footnote block ${x.counts_for_lesson ? 'text-good' : 'text-ink-2'}`}>{x.counts_for_lesson ? `Its level check counts for lesson ${x.lesson}.` : `Its level check is practice only: ${x.level_check_size} of the ${x.level_check_needed} questions needed to count.`}</span>}
                  {x.notes.length > 0 && <span className="t-footnote block text-watch">{x.notes.join(' ')}</span>}
                </span>
                <span className="flex flex-wrap items-center gap-1.5">
                  <Pill tone={st.tone}>{st.text}</Pill>
                  {g.students.length > 0 && x.level_check.length > 0 && (
                    <Pill tone={passed >= g.students.length ? 'good' : 'neutral'}>
                      {passed} of {g.students.length} passed
                    </Pill>
                  )}
                  <ChevronRight size={16} className="text-ink-3" aria-hidden="true" />
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function ProgressTable({ g, groupId }: { g: GroupFoundation; groupId: number }) {
  // Lessons by unit, for the header's first row.
  const units = g.units.map((u) => ({ ...u, span: g.lessons.filter((l) => l.unit === u.id).length })).filter((u) => u.span > 0);
  // The homework view needs the homework rule (spec 43.1), which an older API doesn't send.
  const hasHomework = g.students.some((s) => s.lessons.some((c) => homeworkOf(c)));
  const [asked, setAsked] = useState<'lessons' | 'homework'>('lessons');
  const view = hasHomework ? asked : 'lessons';
  const homework = view === 'homework';
  if (g.students.length === 0) return <EmptyState icon={Users} title="No students yet" message="Students show up here once the office adds them to this group." />;
  const th = 'border-b border-line px-1 py-1.5 font-medium text-ink-3';
  return (
    <section className="flex min-w-0 flex-col gap-2.5" aria-labelledby="fp-title">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <h2 id="fp-title" className="t-title3 text-ink">
          Progress
        </h2>
        {hasHomework && (
          <Segmented
            label="What the table shows"
            value={view}
            onChange={setAsked}
            options={[
              { value: 'lessons', label: 'Lessons' },
              { value: 'homework', label: 'Homework' },
            ]}
          />
        )}
      </div>
      {homework && (
        <p className="t-footnote flex flex-wrap items-center gap-x-4 gap-y-1 text-ink-2">
          <Legend className="bg-fill-good" text="Homework done, mistakes too" />
          <Legend className="bg-watch-tint ring-1 ring-inset ring-fill-watch" text="Mistakes left to revise" />
          <Legend className="bg-surface-2" text="Not finished" />
          <span>In each cell: exercises done, then mistakes left</span>
        </p>
      )}
      <p className={`t-footnote flex-wrap items-center gap-x-4 gap-y-1 text-ink-2 ${homework ? 'hidden' : 'flex'}`}>
        <Legend className="bg-fill-good" text="Done" />
        <Legend className="bg-watch-tint ring-1 ring-inset ring-fill-watch" text="Level check best %" />
        <Legend className="bg-surface-2" text="Open, not started" />
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-flex size-3 items-center justify-center rounded-[3px] border border-dashed border-line-strong" aria-hidden="true" /> Taught before the app (nothing owed)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Lock size={11} aria-hidden="true" /> Locked
        </span>
        <span>Under each cell: core homework done</span>
      </p>
      <div className="relative max-w-full overflow-x-auto overscroll-x-contain rounded-card border border-line bg-surface">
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
              {!homework && g.units.length > 0 && (
                <th scope="colgroup" colSpan={g.units.length} className="border-b border-l border-line px-2 py-2 text-left font-semibold text-ink-2">
                  Checkpoints
                </th>
              )}
              {!homework && g.tests.length > 0 && (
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
                <th key={l.id} scope="col" title={`${l.title}${l.group_state === 'learning' ? ' (learning now)' : l.group_state === 'done' ? ' (done)' : ''}`} className={`${th} text-center tabular ${l.number === g.position.lesson ? 'bg-accent-tint font-bold text-accent' : l.group_state === 'done' ? 'text-good' : ''}`}>
                  <span className="sr-only">Lesson </span>
                  {l.number}
                  {l.group_state === 'learning' ? <span className="sr-only">, learning now</span> : l.group_state === 'done' ? <span className="sr-only">, done by the group</span> : l.number === g.position.lesson ? <span className="sr-only">, next to start</span> : null}
                </th>
              ))}
              {(homework ? [] : g.units).map((u, k) => (
                <th key={u.id} scope="col" title={`Stop ${u.number} checkpoint: ${u.title}`} className={`${th} text-center ${k === 0 ? 'border-l' : ''}`}>
                  S{u.number}
                </th>
              ))}
              {(homework ? [] : g.tests).map((t, k) => (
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
                    if (homework) return <HomeworkCell key={l.id} c={c} name={name} lesson={l.number} now={l.number === g.position.lesson} />;
                    const hw = `${c.homework_core.final}/${c.homework_core.total}`;
                    const own = c.level_check_passed ? 'level check passed' : c.level_check_best != null ? `level check best ${c.level_check_best}%` : 'level check not taken';
                    // Taught before the app (the group's lesson was set past it): nothing owed, never missing; the student's own work still shows.
                    const outside = c.taught_outside && !(c.level_check_passed && c.homework_core.final >= c.homework_core.total);
                    const words = outside ? `taught before the app, nothing owed (${own})` : c.state === 'done' ? 'done' : c.state === 'locked' ? 'locked' : `${own}, homework ${hw}`;
                    const look = outside ? 'border border-dashed border-line-strong text-ink-3' : c.state === 'done' ? 'bg-fill-good text-white' : c.state === 'locked' ? 'text-ink-3' : c.level_check_best != null ? 'bg-watch-tint text-watch ring-1 ring-inset ring-fill-watch' : 'bg-surface-2 text-ink-3';
                    return (
                      <td key={l.id} className={`border-b border-line p-[3px] ${l.number === g.position.lesson ? 'bg-accent-tint/60' : ''}`}>
                        <span title={`${name}, lesson ${l.number}: ${words}`} aria-label={`Lesson ${l.number}: ${words}`} className={`flex h-9 w-10 flex-col items-center justify-center rounded-[6px] leading-none tabular ${look}`}>
                          <span className="text-[11px] font-bold">{outside ? c.level_check_best != null ? `${c.level_check_best}%` : <History size={12} aria-hidden="true" /> : c.state === 'done' ? <Check size={13} strokeWidth={3} aria-hidden="true" /> : c.state === 'locked' ? <Lock size={11} aria-hidden="true" /> : c.level_check_best != null ? `${c.level_check_best}%` : '·'}</span>
                          {!outside && c.state !== 'locked' && c.homework_core.total > 0 && <span className={`mt-0.5 text-[9.5px] ${c.state === 'done' ? 'text-white/85' : 'text-ink-3'}`}>{hw}</span>}
                        </span>
                      </td>
                    );
                  })}
                  {(homework ? [] : g.units).map((u, k) => (
                    <BestCell key={u.id} cell={s.checkpoints[u.id]} pass={u.pass_percent} label={`Stop ${u.number} checkpoint`} first={k === 0} />
                  ))}
                  {(homework ? [] : g.tests).map((t, k) => (
                    <BestCell key={t.id} cell={s.tests[t.id]} pass={t.pass_percent} label={`Month ${t.month} test`} first={k === 0} />
                  ))}
                  <td className="border-b border-l border-line px-3 py-1.5 text-right font-bold text-ink tabular">
                    {homework ? s.lessons.filter((c) => homeworkOf(c)?.done_in_app).length : s.done_lessons}/{g.lessons.length}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="t-caption font-normal text-ink-3">{homework ? 'Homework is done when every core exercise is finished and every mistake is revised: the solution seen, gone over with Mako, and three similar problems right (or none left).' : 'A lesson is done when its level check is passed and the core homework is finished.'} The highlighted column is the group’s lesson now; green numbers are the lessons the group has done. Open a student to see their answers.</p>
    </section>
  );
}

/** A lesson's homework (spec 43.1): the core exercises finished, the mistakes left to revise, or done. */
function HomeworkCell({ c, name, lesson, now }: { c: GroupFoundation['students'][number]['lessons'][number]; name: string; lesson: number; now: boolean }) {
  const h = homeworkOf(c);
  const left = h ? mistakesLeft(h) : 0;
  const none = !h || (h.final === 0 && h.mistakes === 0);
  const count = h ? `${h.final}/${h.total}` : '';
  const words = none
    ? c.taught_outside
      ? 'taught before the app, nothing owed'
      : c.state === 'locked'
        ? 'locked'
        : 'homework not started'
    : `${h.final} of ${h.total} homework exercises finished, ${h.mistakes === 0 ? 'no mistakes' : `${h.mistakes} ${h.mistakes === 1 ? 'mistake' : 'mistakes'}, ${left === 0 ? 'all revised' : `${left} left to revise`}`}${h.done_in_app ? ', done' : ''}`;
  const look = none ? (c.taught_outside ? 'border border-dashed border-line-strong text-ink-3' : c.state === 'locked' ? 'text-ink-3' : 'bg-surface-2 text-ink-3') : h.done_in_app ? 'bg-fill-good text-white' : left > 0 ? 'bg-watch-tint text-watch ring-1 ring-inset ring-fill-watch' : 'bg-surface-2 text-ink-2';
  return (
    <td className={`border-b border-line p-[3px] ${now ? 'bg-accent-tint/60' : ''}`}>
      <span title={`${name}, lesson ${lesson}: ${words}`} aria-label={`Lesson ${lesson}: ${words}`} className={`flex h-9 w-10 flex-col items-center justify-center gap-0.5 rounded-[6px] leading-none tabular ${look}`}>
        {none ? (
          <span className="text-[11px] font-bold">{c.taught_outside ? <History size={12} aria-hidden="true" /> : c.state === 'locked' ? <Lock size={11} aria-hidden="true" /> : '·'}</span>
        ) : (
          <>
            <span className="text-[11px] font-bold">{count}</span>
            {h.done_in_app ? <Check size={11} strokeWidth={3} aria-hidden="true" /> : left > 0 ? <span className="text-[9.5px] font-semibold">{left} left</span> : null}
          </>
        )}
      </span>
    </td>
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
