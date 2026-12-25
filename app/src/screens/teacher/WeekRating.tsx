import { ArrowLeft, ArrowRight, CalendarOff, Check, ChevronLeft, ChevronRight, CircleCheck, CloudOff, Lock, MessageSquare, Trash2, Undo2, Users } from 'lucide-react';
import { useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import { useSearchParams } from 'react-router';

import { describeError } from '@/api/errors';
import { CRITERIA, points, useRatingWeek, useRemoveWeek, useWeekAnswer, useWeekSheet, weekSpan, type Criterion, type NotCounted, type RatingWeek, type Suggestion, type WeekSheet, type WeekState, type WeekStudent } from '@/api/rating';
import { Notice } from '@/components/Notice';
import { EmptyState, ErrorState, Skeleton } from '@/components/States';
import { Pill, Progress } from '@/components/ui';
import { useNow } from '@/lib/clock';
import { confirm } from '@/lib/confirm';
import { parseClassName } from '@/lib/groups';
import { confirmWeek, forgetRefused, onWeekAnswer, queueKey, send, useWeekQueue, type Refused } from '@/lib/rating/queue';
import { addDays, formatDate, schoolDate } from '@/lib/schedule';

// The teacher's week: every group with what is still missing, and a group as
// a table, five scores of 0 to 5 a student. The API suggests scores from the
// week's own facts; a suggestion looks different (dashed), says where it
// comes from, and is saved only when the teacher confirms that student's row:
// there is no button that takes them all. A confirmed row is saved at once
// (lib/rating/queue, which waits out a lost connection). On a narrow screen
// each student is a card, and the ones done fold up.

/** What the teacher chose and hasn't confirmed: a score, or undefined for "as suggested". */
export type WeekDraft = Partial<Record<Criterion, number>> & { comment?: string };
export type WeekDrafts = Record<string, WeekDraft>;
type SetDrafts = (f: (d: WeekDrafts) => WeekDrafts) => void;

const drop = (all: WeekDrafts, key: string): WeekDrafts => Object.fromEntries(Object.entries(all).filter(([k]) => k !== key));
const students = (n: number) => `${n} ${n === 1 ? 'student' : 'students'}`;
/** Open by the server's word, and its closing time hasn't passed since. */
const useStateNow = (state: WeekState, closesAt: string): WeekState => (useNow() >= Date.parse(closesAt) && state === 'open' ? 'closed' : state);

export function WeekTab({ drafts, setDrafts, onLesson }: { drafts: WeekDrafts; setDrafts: SetDrafts; onLesson: () => void }) {
  const [params, setParams] = useSearchParams();
  const week = params.get('week');
  const group = Number(params.get('group')) || null;
  const q = useRatingWeek(week);
  const answered = useWeekAnswer();
  useEffect(() => onWeekAnswer(answered), [answered]);
  const go = (to: { week?: string | null; group?: number | null }) =>
    setParams((p) => {
      const next = new URLSearchParams(p);
      for (const [k, v] of Object.entries(to)) if (v == null) next.delete(k);
        else next.set(k, String(v));
      return next;
    });
  if (q.isPending) return <WeekLoading />;
  if (q.isError || !q.data.on)
    return <ErrorState title="The week didn’t load" message={q.isError ? describeError(q.error) : 'Please try again.'} onRetry={() => void q.refetch()} retrying={q.isFetching} />;
  const d = q.data;
  const chosen = d.groups.find((g) => g.id === group);
  if (chosen) {
    const at = d.groups.indexOf(chosen);
    const next = [...d.groups.slice(at + 1), ...d.groups.slice(0, at)].find((g) => g.state === 'open' && g.missing > 0);
    return <GroupWeek key={`${chosen.id}:${d.week}`} group={chosen.id} week={d.week} drafts={drafts} setDrafts={setDrafts} onBack={() => go({ group: null })} next={next ? { name: next.name, go: () => go({ group: next.id }) } : undefined} />;
  }
  return <Overview d={d} onWeek={(w) => go({ week: w === d.this_week ? null : w })} onGroup={(id) => go({ group: id })} onLesson={onLesson} />;
}

export function WeekLoading() {
  return (
    <div className="widget">
      <Skeleton height={280} radius={12} />
    </div>
  );
}

// --- All the groups ---------------------------------------------------------

const GROUP_STATE: Record<WeekState, string> = { open: '', not_open: 'Opens with the first lesson', closed: 'Closed', no_lessons: 'No lessons this week' };

function Overview({ d, onWeek, onGroup, onLesson }: { d: RatingWeek; onWeek: (week: string) => void; onGroup: (id: number) => void; onLesson: () => void }) {
  const state = useStateNow(d.state, d.closes_at);
  const name = d.week === d.this_week ? 'This week' : d.week === addDays(d.this_week, -7) ? 'Last week' : 'Week';
  const older = d.open_weeks.filter((w) => w.week !== d.week && w.missing > 0);
  const arrow = 'flex size-9 items-center justify-center rounded-chip border border-line text-ink-2 hover:bg-surface-2 hover:text-ink disabled:opacity-35';
  return (
    <div className="flex flex-col gap-3.5">
      {older.map((w) => (
        <button key={w.week} type="button" onClick={() => onWeek(w.week)} className="flex items-center gap-3 rounded-card border border-watch/30 bg-watch-tint px-4 py-3 text-left">
          <span className="t-subhead min-w-0 flex-1 text-watch">
            <b>
              {weekSpan(w.week, w.until)}: {students(w.missing)} left.
            </b>{' '}
            That week is open until the end of {formatDate(w.closes_on)}.
          </span>
          <ChevronRight size={17} className="shrink-0 text-watch" aria-hidden="true" />
        </button>
      ))}
      <section className="widget">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="t-title3 text-ink">
              {name}, {weekSpan(d.week, d.until)}
            </h2>
            <p className="t-footnote mt-0.5 text-ink-2">{state === 'open' ? `Open until ${formatDate(d.closes_on)}, 23:59.` : state === 'closed' ? `Closed since the end of ${formatDate(d.closes_on)}.` : state === 'no_lessons' ? 'None of your groups had a lesson.' : 'Not open yet.'}</p>
          </div>
          <div className="flex gap-1.5">
            <button type="button" className={arrow} aria-label="The week before" disabled={d.weekly_from == null || d.week <= d.weekly_from} onClick={() => onWeek(addDays(d.week, -7))}>
              <ChevronLeft size={17} aria-hidden="true" />
            </button>
            <button type="button" className={arrow} aria-label="The next week" disabled={d.week >= d.this_week} onClick={() => onWeek(addDays(d.week, 7))}>
              <ChevronRight size={17} aria-hidden="true" />
            </button>
          </div>
        </div>
        {d.due > 0 && (
          <div className="mt-4">
            <p className="t-subhead flex flex-wrap items-baseline justify-between gap-x-4 text-ink">
              <b className={d.missing > 0 ? (state === 'closed' ? 'text-bad' : 'text-watch') : 'text-good'}>{d.missing > 0 ? `${students(d.missing)} ${state === 'closed' ? 'without a rating' : 'left to rate'}` : 'Everyone is rated'}</b>
              <span className="t-footnote text-ink-2">
                {d.due - d.missing} of {d.due} done
              </span>
            </p>
            <Progress className="mt-2" value={(d.due - d.missing) / d.due} tone={d.missing > 0 ? 'primary' : 'good'} />
          </div>
        )}
      </section>

      <ul className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {d.groups.map((g) => (
          <li key={g.id}>
            <button type="button" onClick={() => onGroup(g.id)} className="flex h-full w-full items-center gap-3.5 rounded-card border border-line bg-surface p-4 text-left transition-colors hover:bg-surface-2">
              <span className="min-w-0 flex-1">
                <span className="t-headline block truncate text-ink">{parseClassName(g.name).title}</span>
                <span className="t-footnote block truncate text-ink-2">{g.name}</span>
                <span className="t-caption mt-1 block font-medium text-ink-2">
                  {GROUP_STATE[g.state] || `${g.rated} of ${g.students} rated${g.required && !g.not_counted ? '' : ', if you like'}`}
                  {g.lessons.length > 0 && `, lessons ${g.lessons.map((l) => formatDate(l).slice(0, 3)).join(', ')}`}
                  {g.not_counted && g.state !== 'no_lessons' && <span className="block">{notCounted(g.not_counted)}</span>}
                </span>
              </span>
              {g.missing > 0 ? (
                <Pill tone={g.state !== 'closed' ? 'watch' : g.pays === false ? 'neutral' : 'bad'}>{g.missing} left</Pill>
              ) : g.due > 0 ? (
                <Pill tone="good">
                  <Check size={13} strokeWidth={3} aria-hidden="true" /> Done
                </Pill>
              ) : null}
              <ChevronRight size={17} className="shrink-0 text-ink-3" aria-hidden="true" />
            </button>
          </li>
        ))}
      </ul>
      <p className="t-footnote text-ink-2">
        A lesson you rate counts for its week too.{' '}
        <button type="button" onClick={onLesson} className="font-semibold text-accent hover:underline">
          Rate one lesson
        </button>
      </p>
    </div>
  );
}

// --- One group --------------------------------------------------------------

/** The table's columns, from the width where all five scores fit beside the name. */
const COLUMNS = '@min-[900px]:grid @min-[900px]:grid-cols-[minmax(150px,1fr)_repeat(5,minmax(118px,138px))_104px] @min-[900px]:gap-x-2.5';
const SCORES = [0, 1, 2, 3, 4, 5];
const NOT_DUE: Partial<Record<NonNullable<WeekStudent['not_due']>, string>> = { absent: 'Absent all week', joined_late: 'Joined at the end of the week' };
/** Students who needn't be rated for a reason of their own stand last; a reason that is the whole group's leaves them where they are. */
const apart = (s: WeekStudent) => !!s.not_due && !['not_required', 'not_counted'].includes(s.not_due);
const NOT_COUNTED: Record<NonNullable<NotCounted>, string> = {
  week_off: 'A week off: nothing is due.',
  days_unknown: 'We don’t know this week’s lesson days yet, so nothing is due.',
  worker_down: 'This week isn’t counted, so nothing is due.',
  teachers_unknown: 'We don’t know this week’s teachers yet, so nothing is due.',
};
const notCounted = (why: NotCounted | undefined) => (why ? (NOT_COUNTED[why] ?? 'This week isn’t counted, so nothing is due.') : null);

/** Where a suggestion comes from, short enough for its column. */
function why(s: Suggestion): string {
  const f = s.facts;
  switch (s.code) {
    case 'attendance':
      return `Came to ${f.came} of ${f.lessons}${f.late ? `, late ${f.late === 1 ? 'once' : `${f.late} times`}` : ''}`;
    case 'homework_checks':
      return `${f.done} of ${f.checks} ${f.checks === 1 ? 'check' : 'checks'} done`;
    case 'homework_app':
      return `${f.exercises_done} of ${f.exercises} exercises done`;
    case 'level_check':
      return `Level check ${f.percent}%`;
    case 'homework_answers':
      return `${f.right} of ${f.answers} answers right`;
    case 'last_rating':
      return 'Your last rating';
    default:
      return s.reason;
  }
}

const REFUSED: Record<string, string> = {
  rating_closed: 'The week had closed by then, so this rating wasn’t saved.',
  not_open: 'This week isn’t open yet, so the rating wasn’t saved.',
  no_lessons: 'The group had no lesson that week, so there is nothing to rate.',
  not_in_group: 'This student isn’t in the group any more.',
};
const refusal = (r: Refused) => (r.status === 'older' ? 'Another teacher rated this student after you. Their rating stays.' : r.status === 'taken_back' ? 'This student’s rating was taken back after you gave this one. You can rate them again.' : (REFUSED[r.code ?? ''] ?? 'This rating couldn’t be saved. Please try once more.'));

/** Puts the keyboard on a score (or, without a key, on the row's button). */
function focusOn(client: number, key?: Criterion) {
  requestAnimationFrame(() => {
    const row = document.querySelector<HTMLElement>(`[data-row="${client}"]`);
    const el = key ? row?.querySelector<HTMLElement>(`[data-score="${key}"] [tabindex="0"]`) : row?.querySelector<HTMLElement>('[data-confirm]');
    el?.focus({ preventScroll: true });
    // Clear of the bars at the top and the bottom.
    const r = row?.getBoundingClientRect();
    if (r && (r.top < 90 || r.bottom > window.innerHeight - 150)) row!.scrollIntoView({ block: 'center' });
  });
}

function GroupWeek({ group, week, drafts, setDrafts, onBack, next }: { group: number; week: string; drafts: WeekDrafts; setDrafts: SetDrafts; onBack: () => void; next?: { name: string; go: () => void } }) {
  const q = useWeekSheet(group, week);
  return (
    <div>
      <button type="button" onClick={onBack} className="t-subhead mb-3 inline-flex items-center gap-1.5 font-semibold text-ink-2 hover:text-ink">
        <ArrowLeft size={15} aria-hidden="true" /> All groups
      </button>
      {q.isPending ? (
        <WeekLoading />
      ) : q.isError ? (
        <ErrorState title="The group didn’t load" message={describeError(q.error)} onRetry={() => void q.refetch()} retrying={q.isFetching} />
      ) : (
        <Table d={q.data} drafts={drafts} setDrafts={setDrafts} next={next} />
      )}
    </div>
  );
}

function Table({ d, drafts, setDrafts, next }: { d: WeekSheet; drafts: WeekDrafts; setDrafts: SetDrafts; next?: { name: string; go: () => void } }) {
  const group = d.group.id;
  const state = useStateNow(d.state, d.closes_at);
  const queue = useWeekQueue();
  const [nudge, setNudge] = useState<{ client: number; key: Criterion } | null>(null);
  const [undo, setUndo] = useState<{ label: string; score: number; before: WeekDrafts } | null>(null);
  const keyOf = (s: WeekStudent) => queueKey(group, d.week, s.client_id);
  const waiting = Object.values(queue.waiting).filter((w) => w.state === 'waiting').length;
  // Confirmed here and not answered yet counts as done for the teacher.
  const rated = (s: WeekStudent) => s.rated || !!queue.waiting[keyOf(s)];
  const left = d.students.filter((s) => s.due && !rated(s)).length;
  const main = d.students.filter((s) => !apart(s));
  const rest = d.students.filter(apart);
  const order = [...main, ...rest];
  const editable = state === 'open';
  const today = schoolDate(useNow());
  const before = d.week <= today && today <= d.until ? 'Last week' : 'Week before';
  const chosen = editable && d.students.some((s) => drafts[keyOf(s)]);

  const name = parseClassName(d.group.name).title;
  const head = (
    <div className="px-4 pt-4">
      <h2 className="t-title3 text-ink">{name}</h2>
      <p className="t-footnote mt-0.5 text-ink-2">
        {weekSpan(d.week, d.until)}
        {d.lessons.length > 0 && `, lessons on ${d.lessons.map((l) => formatDate(l).slice(0, 3)).join(', ')}`}. {editable ? `Open until ${formatDate(d.closes_on)}, 23:59.` : ''}
      </p>
    </div>
  );
  const empty =
    d.students.length === 0 ? (
      <EmptyState icon={Users} title="Nobody in this group yet" message="Students appear here once they are enrolled in it." />
    ) : state === 'no_lessons' ? (
      <EmptyState icon={CalendarOff} title="No lessons this week" message="There is nothing to rate." />
    ) : state === 'not_open' ? (
      <EmptyState icon={Lock} title="Not open yet" message={d.opens_on ? `You can rate this week from ${formatDate(d.opens_on)}, the group’s first lesson.` : undefined} />
    ) : null;
  if (empty)
    return (
      <section className="rounded-card border border-line bg-surface">
        {head}
        {empty}
      </section>
    );

  const patch = (s: WeekStudent, change: WeekDraft) => {
    setNudge(null);
    forgetRefused(keyOf(s));
    setDrafts((all) => {
      const row = { ...all[keyOf(s)], ...change };
      for (const k of Object.keys(row) as (keyof WeekDraft)[]) if (row[k] === undefined) delete row[k];
      return Object.keys(row).length ? { ...all, [keyOf(s)]: row } : drop(all, keyOf(s));
    });
  };
  /** The scores a row shows: chosen now, on their way, saved, or suggested. */
  const scoresOf = (s: WeekStudent) => {
    const draft = drafts[keyOf(s)];
    const kept = queue.waiting[keyOf(s)]?.input ?? s.rating;
    return Object.fromEntries(CRITERIA.map(({ key }) => [key, draft?.[key] ?? kept?.[key] ?? (editable ? s.suggestions[key]?.score : undefined) ?? null])) as Record<Criterion, number | null>;
  };
  const save = (s: WeekStudent) => {
    const scores = scoresOf(s);
    const open = CRITERIA.find((c) => scores[c.key] == null);
    if (open) {
      setNudge({ client: s.client_id, key: open.key });
      focusOn(s.client_id, open.key);
      return;
    }
    const comment = drafts[keyOf(s)]?.comment ?? queue.waiting[keyOf(s)]?.input.comment;
    confirmWeek(group, d.week, { client_id: s.client_id, ...(scores as Record<Criterion, number>), ...(comment != null ? { comment: comment.trim() } : {}) });
    setNudge(null);
    setUndo(null);
    setDrafts((all) => drop(all, keyOf(s)));
    const at = order.indexOf(s);
    const to = [...order.slice(at + 1), ...order.slice(0, at)].find((x) => !rated(x) && !apart(x));
    if (to) {
      const first = scoresOf(to);
      focusOn(to.client_id, (CRITERIA.find((c) => first[c.key] == null) ?? CRITERIA[0]!).key);
    }
  };
  const everyone = (key: Criterion, score: number) => {
    const label = CRITERIA.find((c) => c.key === key)!.label;
    setUndo({ label, score, before: drafts });
    setDrafts((all) => ({ ...all, ...Object.fromEntries(main.filter((s) => !rated(s)).map((s) => [keyOf(s), { ...all[keyOf(s)], [key]: score }])) }));
  };
  const step = (s: WeekStudent, key: Criterion, by: number) => {
    const to = order[order.indexOf(s) + by];
    if (to) focusOn(to.client_id, key);
  };
  const row = (s: WeekStudent) => (
    <Row
      key={s.client_id}
      s={s}
      group={group}
      week={d.week}
      draft={drafts[keyOf(s)]}
      scores={scoresOf(s)}
      sending={queue.waiting[keyOf(s)]?.state}
      refused={queue.refused[keyOf(s)]}
      editable={editable}
      before={before}
      nudge={nudge?.client === s.client_id ? nudge.key : null}
      onChange={(change) => patch(s, change)}
      onSave={() => save(s)}
      onStep={(key, by) => step(s, key, by)}
    />
  );
  const free = main.filter((s) => !rated(s)).length;

  return (
    <section className="@container rounded-card border border-line bg-surface">
      {head}
      {editable ? (
        <div className="px-4 pt-3">
          <p className="t-footnote max-w-[760px] text-ink-2">
            <span className="mr-1 inline-flex size-5 items-center justify-center rounded-[6px] border border-dashed border-accent text-[12px] font-bold text-accent" aria-hidden="true">
              4
            </span>
            is only a suggestion, with its reason under it. Change what you see differently, then confirm the student. Nothing is saved before that.
            <span className="hidden @min-[900px]:inline"> On the keyboard: 0 to 5, arrows to move, Enter to confirm.</span>
          </p>
        </div>
      ) : (
        <p className="t-footnote px-4 pt-3 text-ink-2">
          This week closed at the end of {formatDate(d.closes_on)}.{d.missing > 0 && ` ${students(d.missing)} had no rating.`}
        </p>
      )}

      {editable && free > 0 ? (
        <Everyone count={free} onPick={everyone} />
      ) : (
        <div className={`mt-3 hidden border-t border-line px-4 pt-3 ${COLUMNS}`} aria-hidden="true">
          <span />
          {CRITERIA.map((c) => (
            <span key={c.key} className="t-caption text-center font-semibold text-ink">
              {c.label}
            </span>
          ))}
        </div>
      )}
      {undo && (
        <p role="status" className="t-footnote mx-4 mt-3 flex flex-wrap items-center gap-x-3 rounded-control bg-accent-tint px-3 py-2 text-ink">
          {undo.label} {undo.score} for everyone left. Now confirm the students one by one.
          <button
            type="button"
            onClick={() => {
              const { before } = undo;
              setDrafts(() => before);
              setUndo(null);
            }}
            className="inline-flex items-center gap-1 font-semibold text-accent hover:underline">
            <Undo2 size={14} aria-hidden="true" /> Undo
          </button>
        </p>
      )}

      <ul className="mt-2 divide-y divide-line">{main.map(row)}</ul>
      {rest.length > 0 && (
        <>
          <h3 className="t-footnote border-t border-line bg-surface-2 px-4 py-2 font-semibold text-ink-2">No rating needed this week</h3>
          <ul className="divide-y divide-line">{rest.map(row)}</ul>
        </>
      )}

      {editable && (
        <div className="sticky bottom-[calc(72px+env(safe-area-inset-bottom))] z-10 flex min-h-[60px] flex-wrap items-center justify-between gap-3 rounded-b-card border-t border-line bg-surface px-4 py-3 md:bottom-0">
          <p className="t-footnote min-w-0 flex-1 basis-52 text-ink-2" role="status">
            {waiting > 0 ? (
              <span className="flex items-start gap-1.5 text-ink">
                <CloudOff size={15} className="mt-0.5 shrink-0 text-watch" aria-hidden="true" />
                <span>
                  {waiting === 1 ? '1 rating waits' : `${waiting} ratings wait`} for a connection and will be sent by {waiting === 1 ? 'itself' : 'themselves'}. Keep this page open.{' '}
                  <button type="button" onClick={() => void send()} className="font-semibold text-accent hover:underline">
                    Try now
                  </button>
                </span>
              </span>
            ) : left > 0 ? (
              `${students(left)} left.${chosen ? ' What you haven’t confirmed isn’t saved yet.' : ''}`
            ) : chosen ? (
              'What you changed isn’t saved yet: confirm it.'
            ) : d.due > 0 ? (
              <span className="flex items-center gap-1.5 font-semibold text-good">
                <CircleCheck size={16} aria-hidden="true" /> Everyone who needs a rating has one.
              </span>
            ) : (
              `${notCounted(d.not_counted) ?? 'The office doesn’t ask for ratings in this group.'} You can still rate the students.`
            )}
          </p>
          {left === 0 && next && (
            <button type="button" onClick={next.go} className="lift t-callout flex h-10 max-w-full items-center gap-2 rounded-full bg-primary px-5 font-semibold text-on-primary hover:bg-primary-hover">
              <span className="truncate">Next: {parseClassName(next.name).title}</span> <ArrowRight size={16} className="shrink-0" aria-hidden="true" />
            </button>
          )}
        </div>
      )}
    </section>
  );
}

/** One score for every student who isn't rated yet; each still has to be confirmed. */
function Everyone({ count, onPick }: { count: number; onPick: (key: Criterion, n: number) => void }) {
  const [key, setKey] = useState<Criterion | null>(null);
  const label = CRITERIA.find((c) => c.key === key)?.label;
  return (
    <>
      <div className={`mt-3 flex flex-wrap items-center gap-1.5 border-t border-line px-4 pt-3 ${COLUMNS}`}>
        <span className="t-caption w-full font-semibold text-ink-2 @min-[900px]:w-auto">
          <span className="@min-[900px]:hidden">The same score for everyone left:</span>
        </span>
        {CRITERIA.map((c) => (
          <button
            key={c.key}
            type="button"
            onClick={() => setKey(key === c.key ? null : c.key)}
            aria-expanded={key === c.key}
            aria-label={`${c.label}: the same for everyone left`}
            title={c.about}
            className={`t-caption inline-flex h-8 items-center justify-center gap-1 rounded-full border px-2.5 font-semibold @min-[900px]:h-auto @min-[900px]:flex-col @min-[900px]:gap-0 @min-[900px]:rounded-chip @min-[900px]:py-1 ${key === c.key ? 'border-primary bg-accent-tint text-accent' : 'border-line text-ink hover:border-line-strong hover:bg-surface-2 @min-[900px]:border-transparent'}`}>
            {c.label}
            <span className="hidden font-semibold text-accent @min-[900px]:inline">Everyone</span>
          </button>
        ))}
      </div>
      {key && (
        <div className="mx-4 mt-2 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-control bg-surface-2 px-3 py-2.5" onKeyDown={(e) => e.key === 'Escape' && setKey(null)}>
          <span className="t-footnote font-semibold text-ink">
            {label} for {students(count)}
          </span>
          <span className="flex gap-1.5">
            {SCORES.map((n) => (
              <button
                key={n}
                type="button"
                aria-label={`${label} ${n} for everyone left`}
                onClick={() => {
                  setKey(null);
                  onPick(key, n);
                }}
                className="t-number flex size-9 items-center justify-center rounded-chip border border-line bg-surface text-[15px] text-ink hover:border-primary hover:bg-accent-tint hover:text-accent">
                {n}
              </button>
            ))}
          </span>
        </div>
      )}
    </>
  );
}

const DAY: Record<string, { word: string; tone: string }> = {
  present: { word: 'came', tone: 'bg-good-tint text-good' },
  late: { word: 'late', tone: 'bg-watch-tint text-watch' },
  absent: { word: 'absent', tone: 'bg-bad-tint text-bad' },
  none: { word: 'attendance not taken', tone: 'bg-surface-2 text-ink-3' },
};

function Row({ before, s, group, week, draft, scores, sending, refused, editable, nudge, onChange, onSave, onStep }: { before: string; s: WeekStudent; group: number; week: string; draft?: WeekDraft; scores: Record<Criterion, number | null>; sending?: 'sending' | 'waiting'; refused?: Refused; editable: boolean; nudge: Criterion | null; onChange: (change: WeekDraft) => void; onSave: () => void; onStep: (key: Criterion, by: number) => void }) {
  const remove = useRemoveWeek(group, week);
  const [notes, setNotes] = useState(!!s.rating?.comment);
  const [opened, setOpened] = useState(false);
  const area = useRef<HTMLTextAreaElement>(null);
  const done = !draft && (!!s.rating || !!sending);
  const folded = done && !opened && !nudge;
  const values = CRITERIA.map((c) => scores[c.key]);
  const grade = values.every((v) => v != null) ? values.reduce((n, v) => n! + v!, 0)! / 5 : null;
  const comment = draft?.comment ?? s.rating?.comment ?? '';
  const confirmKeys = (e: ReactKeyboardEvent) => {
    if (e.key !== 'Enter' || e.repeat || !editable || done) return;
    e.preventDefault();
    onSave();
  };
  const move = (key: Criterion, by: number) => {
    const to = CRITERIA[CRITERIA.findIndex((c) => c.key === key) + by];
    focusOn(s.client_id, to?.key);
  };
  return (
    <li data-row={s.client_id} className="group/row px-4 py-3">
      <div className={`items-start ${COLUMNS}`}>
        <div className="flex min-w-0 items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="t-subhead flex items-center gap-1.5 font-semibold text-ink">
              <span className="truncate">
                {s.last_name} {s.first_name}
              </span>
            </p>
            <p className="t-caption mt-0.5 flex flex-wrap items-center gap-1 font-medium text-ink-2">
              {s.attendance.map((a) => {
                const t = DAY[a.state ?? 'none']!;
                return (
                  <span key={a.date} className={`rounded-[6px] px-1.5 py-0.5 text-[11px] font-semibold ${t.tone}`} title={`${formatDate(a.date)}: ${t.word}`} aria-label={`${formatDate(a.date)}: ${t.word}`}>
                    {formatDate(a.date).slice(0, 3)}
                  </span>
                );
              })}
            </p>
            <p className="t-caption mt-1 font-medium text-ink-3">
              {s.not_due && NOT_DUE[s.not_due] ? `${NOT_DUE[s.not_due]}. ` : ''}
              {!s.rating && s.lesson_ratings.length > 0 ? `A lesson’s rating counts: ${points(s.grade ?? s.lesson_ratings[0]!.grade)}. ` : ''}
              {s.last_week ? `${before} ${points(s.last_week.grade)}` : ''}
            </p>
          </div>
          <span className="t-number shrink-0 text-[20px] leading-6 text-ink @min-[900px]:hidden">{done && grade != null ? points(grade) : ''}</span>
        </div>

        {CRITERIA.map((c) => (
          <Score
            key={c.key}
            name={c.key}
            label={c.label}
            student={`${s.first_name} ${s.last_name}`}
            value={scores[c.key]}
            suggestion={editable && !s.rating && !sending && draft?.[c.key] == null ? s.suggestions[c.key] : null}
            last={s.last_week?.[c.key]}
            before={before}
            changed={draft?.[c.key] != null}
            disabled={!editable}
            missing={nudge === c.key}
            className={folded ? 'hidden @min-[900px]:block' : ''}
            onPick={(n) => onChange({ [c.key]: n ?? undefined })}
            onTyped={(n) => {
              onChange({ [c.key]: n });
              move(c.key, 1);
            }}
            onStep={(by) => onStep(c.key, by)}
            onEnter={confirmKeys}
          />
        ))}

        <div className="mt-2.5 flex items-center justify-end gap-1 @min-[900px]:mt-0 @min-[900px]:flex-col @min-[900px]:items-stretch">
          {folded && (
            <button type="button" onClick={() => setOpened(true)} className="t-footnote mr-auto font-semibold text-accent hover:underline @min-[900px]:hidden">
              {editable ? 'Change' : 'Show the scores'}
            </button>
          )}
          {done ? (
            <span className={`t-footnote flex h-9 items-center justify-center gap-1.5 font-semibold ${sending === 'waiting' ? 'text-watch' : sending ? 'text-ink-2' : 'text-good'}`}>
              {sending === 'waiting' ? <CloudOff size={15} aria-hidden="true" /> : <Check size={15} strokeWidth={3} aria-hidden="true" />}
              {sending === 'waiting' ? 'Waiting' : sending ? 'Saving…' : `Saved${grade != null ? `, ${points(grade)}` : ''}`}
            </span>
          ) : editable ? (
            <button type="button" data-confirm onClick={onSave} className="t-footnote flex h-9 min-w-28 items-center justify-center rounded-full bg-accent-tint px-4 font-semibold text-accent transition-colors hover:bg-primary hover:text-on-primary group-focus-within/row:bg-primary group-focus-within/row:text-on-primary @min-[900px]:min-w-0" aria-label={`${s.rating ? 'Save' : 'Confirm'} ${s.first_name} ${s.last_name}`}>
              {s.rating ? 'Save' : 'Confirm'}
              {grade != null && <span className="ml-1.5 opacity-80 tabular">{points(grade)}</span>}
            </button>
          ) : (
            <span className="t-footnote text-center text-ink-3">{s.rated ? '' : 'Not rated'}</span>
          )}
          {editable && (
            <span className="flex items-center justify-center">
              <button
                type="button"
                onClick={() => {
                  setNotes((n) => !n);
                  if (!notes) requestAnimationFrame(() => area.current?.focus());
                }}
                aria-expanded={notes}
                aria-label={`A comment for ${s.first_name}`}
                title="A comment (optional)"
                className={`flex size-8 items-center justify-center rounded-chip ${comment.trim() ? 'bg-accent-tint text-accent' : 'text-ink-3 hover:bg-surface-2 hover:text-ink'}`}>
                <MessageSquare size={15} aria-hidden="true" />
              </button>
              {s.rating && !sending && (
                <button
                  type="button"
                  disabled={remove.isPending}
                  onClick={() => confirm({ title: `Take back ${s.first_name}’s rating?`, message: 'The student will have no weekly rating until you give a new one.', onConfirm: () => remove.mutate(s.client_id) })}
                  aria-label={`Take back ${s.first_name}’s rating`}
                  title="Take this rating back"
                  className="flex size-8 items-center justify-center rounded-chip text-ink-3 hover:bg-bad-tint hover:text-bad disabled:opacity-50">
                  <Trash2 size={15} aria-hidden="true" />
                </button>
              )}
            </span>
          )}
        </div>
      </div>
      {nudge && (
        <p role="alert" className="t-footnote mt-2 font-semibold text-watch">
          Choose a score for {CRITERIA.find((c) => c.key === nudge)!.label} first. There is nothing to suggest it from.
        </p>
      )}
      {refused && <p role="alert" className="t-footnote mt-2 font-semibold text-watch">{refusal(refused)}</p>}
      {remove.isError && <Notice tone="error" title="Couldn’t take it back" message={describeError(remove.error)} />}
      {(editable ? notes : !!comment) && (
        <textarea
          ref={area}
          value={comment}
          disabled={!editable}
          onChange={(e) => onChange({ comment: e.target.value === (s.rating?.comment ?? '') ? undefined : e.target.value })}
          onKeyDown={(e) => {
            if (e.ctrlKey || e.metaKey) confirmKeys(e);
          }}
          maxLength={500}
          rows={2}
          placeholder={`A few words ${s.first_name} and the parents will read (optional)`}
          aria-label={`Comment for ${s.first_name}`}
          className="t-subhead mt-2.5 w-full resize-none rounded-control border border-line-strong bg-surface px-3 py-2 text-ink outline-none placeholder:text-ink-3 focus:border-accent disabled:border-line"
        />
      )}
    </li>
  );
}

// Six numbers side by side: a press sets one. On the keyboard the group is one
// stop: a digit sets it and goes on to the next score, left and right change
// it by one, up and down go to the same score of the student above or below,
// Backspace takes the choice back.
function Score({ before, name, label, student, value, suggestion, last, changed, disabled, missing, className, onPick, onTyped, onStep, onEnter }: { before: string; name: Criterion; label: string; student: string; value: number | null; suggestion: Suggestion | null; last?: number; changed: boolean; disabled: boolean; missing: boolean; className: string; onPick: (n: number | null) => void; onTyped: (n: number) => void; onStep: (by: number) => void; onEnter: (e: ReactKeyboardEvent) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const stop = value ?? 0;
  const keys = (e: ReactKeyboardEvent) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'Enter') return onEnter(e);
    if (/^[0-5]$/.test(e.key)) onTyped(Number(e.key));
    else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') onStep(e.key === 'ArrowDown' ? 1 : -1);
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      onPick(value == null ? Math.round(last ?? 3) : Math.max(0, Math.min(5, value + (e.key === 'ArrowRight' ? 1 : -1))));
      requestAnimationFrame(() => box.current?.querySelector<HTMLElement>('[tabindex="0"]')?.focus());
    } else if (e.key === 'Backspace' || e.key === 'Delete') onPick(null);
    else return;
    e.preventDefault();
  };
  const reason = suggestion ? why(suggestion) : null;
  return (
    <div className={`mt-2.5 min-w-0 @min-[900px]:mt-0 ${className}`} data-score={name}>
      <div className="flex items-center gap-3">
        <span className="t-footnote w-[78px] shrink-0 font-semibold text-ink-2 @min-[900px]:hidden">{label}</span>
        <div
          ref={box}
          role="radiogroup"
          aria-label={`${label} for ${student}${suggestion ? `. Suggested ${suggestion.score}: ${reason}` : ''}`}
          aria-disabled={disabled || undefined}
          onKeyDown={disabled ? undefined : keys}
          className={`flex h-10 min-w-0 flex-1 overflow-hidden rounded-chip border @min-[900px]:h-8 ${missing ? 'border-fill-watch bg-watch-tint' : 'border-line'} focus-within:border-accent`}>
          {SCORES.map((n) => {
            const on = value === n;
            return (
              <button
                key={n}
                type="button"
                role="radio"
                aria-checked={on && !suggestion}
                tabIndex={!disabled && n === stop ? 0 : -1}
                disabled={disabled}
                onClick={() => onPick(n)}
                title={on && suggestion ? `Suggested: ${suggestion.reason}` : undefined}
                className={`t-number flex min-w-0 flex-1 items-center justify-center rounded-[7px] border text-[15px] outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent @min-[900px]:text-[13.5px] ${
                  on ? (suggestion ? 'border-dashed border-accent text-accent' : 'border-primary bg-primary text-on-primary') : `border-transparent text-ink-3 ${disabled ? '' : 'hover:bg-surface-2 hover:text-ink'}`
                }`}>
                {n}
              </button>
            );
          })}
        </div>
      </div>
      <p className="mt-0.5 pl-[90px] text-[11px] font-medium leading-[14px] text-ink-3 @min-[900px]:pl-0.5">
        {reason && <span className="text-accent">{reason}</span>}
        {reason && last != null && suggestion?.code !== 'last_rating' && <span className="@min-[900px]:hidden">, </span>}
        {last != null && suggestion?.code !== 'last_rating' && <span className={reason ? '@min-[900px]:block' : ''}>{reason ? before.toLowerCase() : before} {points(last)}</span>}
        {!reason && last == null && !changed && value == null && !disabled && 'No data'}
      </p>
    </div>
  );
}
