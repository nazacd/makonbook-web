import { CalendarDays, Check, Crown, MessageSquare, Minus, Plus, Save, Trash2, Users } from 'lucide-react';
import { useState } from 'react';

import { describeError } from '@/api/errors';
import { useMe } from '@/api/queries';
import { CRITERIA, monthName, points, useRatingBoard, useRatingSheet, useRemoveRating, useSaveRatings, type Criterion, type RatingInput, type RatingSheet, type SheetStudent } from '@/api/rating';
import type { Profile } from '@/api/types';
import { Notice } from '@/components/Notice';
import { RatingBoard } from '@/components/rating/Board';
import { EmptyState, ErrorState, Skeleton } from '@/components/States';
import { PageHeader, Pill, Segmented, SelectMenu } from '@/components/ui';
import { useNow } from '@/lib/clock';
import { confirm } from '@/lib/confirm';
import { addDays, formatDate, schoolDate } from '@/lib/schedule';
import { useTitle } from '@/lib/title';

// The teacher's "/rating" (spec 29): rate a lesson, or look at the board.
// A lesson is one sheet: the group's students, five scores each, saved
// together. The days are the last week's (a lesson can be rated on its day
// and for a week after); the group's lesson days are marked, the ones
// already rated ticked. Where the app's attendance was taken, the sheet says
// who was late or absent and suggests the attendance score from it; the
// teacher decides. Nothing is sent until Save.

type Row = Record<Criterion, number | null> & { comment: string };
type Draft = Record<number, Row>;

const EMPTY: Row = { homework: null, progress: null, activity: null, attendance: null, behavior: null, comment: '' };
/** What the app's attendance suggests for the attendance score. */
const SUGGEST: Record<string, number> = { present: 10, late: 7, absent: 0 };
const ATTENDANCE: Record<string, { label: string; tone: 'good' | 'watch' | 'bad' }> = { present: { label: 'Present', tone: 'good' }, late: { label: 'Late', tone: 'watch' }, absent: { label: 'Absent', tone: 'bad' } };

const rowOf = (s: SheetStudent): Row => (s.rating ? { homework: s.rating.homework, progress: s.rating.progress, activity: s.rating.activity, attendance: s.rating.attendance, behavior: s.rating.behavior, comment: s.rating.comment } : EMPTY);
const draftOf = (sheet: RatingSheet): Draft => Object.fromEntries(sheet.students.map((s) => [s.client_id, rowOf(s)]));
const complete = (r: Row) => CRITERIA.every((c) => r[c.key] != null);
const touched = (r: Row) => CRITERIA.some((c) => r[c.key] != null) || r.comment.trim() !== '';
const same = (a: Row, b: Row) => CRITERIA.every((c) => a[c.key] === b[c.key]) && a.comment.trim() === b.comment.trim();
const meanOf = (r: Row) => (complete(r) ? CRITERIA.reduce((n, c) => n + r[c.key]!, 0) / 5 : null);
/** To the nearest half, inside 0 to 10. */
const snap = (n: number) => Math.max(0, Math.min(10, Math.round(n * 2) / 2));

export function TeacherRating() {
  useTitle('Rating');
  const me = useMe().data as Profile;
  const groups = me.groups;
  const [tab, setTab] = useState<'rate' | 'board'>('rate');
  return (
    <div className="mx-auto w-full max-w-[1100px]">
      <PageHeader
        icon={Crown}
        title="Rating"
        subtitle="Rate each lesson on five things. A month of ratings is a student’s figure and their place on the board."
        actions={
          <Segmented
            label="Rating"
            value={tab}
            onChange={setTab}
            options={[
              { value: 'rate', label: 'Rate a lesson' },
              { value: 'board', label: 'The board' },
            ]}
          />
        }
      />
      {tab === 'board' ? <BoardTab /> : groups.length === 0 ? <EmptyState icon={Users} title="No groups yet" message="Your groups appear here once the office puts you on their schedule." /> : <RateTab groups={groups} />}
    </div>
  );
}

function BoardTab() {
  const now = useNow();
  const current = schoolDate(now).slice(0, 7);
  const months = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(`${current}-01T00:00:00Z`);
    d.setUTCMonth(d.getUTCMonth() - i);
    return d.toISOString().slice(0, 7);
  });
  const [month, setMonth] = useState(current);
  const q = useRatingBoard(month);
  return (
    <section className="widget">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="t-headline text-ink">The school’s board</h2>
        <SelectMenu icon={CalendarDays} name="Month" label={monthName(month)} value={month} onChange={setMonth} options={months.map((m) => ({ value: m, label: monthName(m) }))} />
      </div>
      {q.isPending ? <Skeleton height={260} radius={12} /> : q.isError || !q.data ? <ErrorState title="The board didn’t load" message={describeError(q.error)} onRetry={() => void q.refetch()} retrying={q.isFetching} /> : <RatingBoard rows={q.data.board} participants={q.data.participants} rules={q.data.rules} />}
    </section>
  );
}

function RateTab({ groups }: { groups: Profile['groups'] }) {
  const [group, setGroup] = useState(groups[0]!.id);
  const [date, setDate] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);
  // Today's sheet says which days can be rated; without a day chosen, the latest lesson day opens.
  const todays = useRatingSheet(group, null);
  const day = date ?? todays.data?.lesson_days.at(-1) ?? todays.data?.date ?? null;
  const sheet = useRatingSheet(day ? group : null, day);
  const leave = (go: () => void) => {
    if (!dirty) return go();
    confirm({
      title: 'Leave this lesson?',
      message: 'The scores you haven’t saved will be lost.',
      onConfirm: () => {
        setDirty(false);
        go();
      },
    });
  };
  const frame = todays.data;
  const rated = new Map((sheet.data ?? frame)?.rated_days.map((d) => [d.date, d.students]) ?? []);
  const days: string[] = [];
  if (frame) for (let d = frame.window.from; d <= frame.window.to; d = addDays(d, 1)) days.push(d);

  return (
    <>
      <div className="mb-3.5 flex flex-wrap items-center gap-2.5">
        {groups.length > 1 ? (
          <SelectMenu
            icon={Users}
            name="Group"
            label={groups.find((g) => g.id === group)?.name ?? 'Group'}
            value={String(group)}
            onChange={(v) =>
              leave(() => {
                setGroup(Number(v));
                setDate(null);
              })
            }
            options={groups.map((g) => ({ value: String(g.id), label: g.name, hint: g.discipline }))}
          />
        ) : (
          <span className="t-headline text-ink">{groups[0]!.name}</span>
        )}
      </div>

      {frame && (
        <div className="mb-3.5 flex gap-1.5 overflow-x-auto pb-1" role="radiogroup" aria-label="The lesson’s day">
          {days.map((d) => {
            const on = d === day;
            const lesson = frame.lesson_days.includes(d);
            const n = rated.get(d);
            return (
              <button
                key={d}
                type="button"
                role="radio"
                aria-checked={on}
                aria-label={`${formatDate(d)}${lesson ? ', a lesson day' : ''}${n ? `, ${n} rated` : ''}`}
                onClick={() => leave(() => setDate(d))}
                className={`flex min-w-[84px] shrink-0 flex-col items-center rounded-control border px-2 py-1.5 transition-colors ${on ? 'border-primary bg-accent-tint text-accent' : lesson ? 'border-line bg-surface text-ink hover:border-line-strong' : 'border-line bg-surface-2 text-ink-3 hover:text-ink-2'}`}>
                <span className="text-[11.5px] font-bold uppercase tracking-wide">{d === frame.window.to ? 'Today' : formatDate(d).slice(0, 3)}</span>
                <span className="t-number text-[17px] leading-6">{formatDate(d).slice(5)}</span>
                <span className="flex h-4 items-center gap-1 text-[10.5px] font-semibold">
                  {n ? (
                    <>
                      <Check size={11} strokeWidth={3} aria-hidden="true" /> {n} rated
                    </>
                  ) : lesson ? (
                    'Lesson'
                  ) : (
                    ''
                  )}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {todays.isError ? (
        <ErrorState title="The lesson didn’t load" message={describeError(todays.error)} onRetry={() => void todays.refetch()} retrying={todays.isFetching} />
      ) : sheet.isError ? (
        <ErrorState title="The lesson didn’t load" message={describeError(sheet.error)} onRetry={() => void sheet.refetch()} retrying={sheet.isFetching} />
      ) : !sheet.data ? (
        <div className="widget">
          <Skeleton height={320} radius={12} />
        </div>
      ) : sheet.data.students.length === 0 ? (
        <EmptyState icon={Users} title="Nobody in this group yet" message="Students appear here once they are enrolled in it." />
      ) : (
        <Sheet key={`${group}:${sheet.data.date}`} group={group} sheet={sheet.data} onDirty={setDirty} />
      )}
    </>
  );
}

function Sheet({ group, sheet, onDirty }: { group: number; sheet: RatingSheet; onDirty: (dirty: boolean) => void }) {
  const save = useSaveRatings(group, sheet.date);
  const remove = useRemoveRating(group, sheet.date);
  const [draft, setDraft] = useState<Draft>(() => draftOf(sheet));
  const [fill, setFill] = useState(8);
  const [notes, setNotes] = useState<Set<number>>(() => new Set(sheet.students.filter((s) => s.rating?.comment).map((s) => s.client_id)));
  const [saved, setSaved] = useState(0);

  const changed = sheet.students.filter((s) => !same(draft[s.client_id] ?? EMPTY, rowOf(s)));
  const ready = changed.filter((s) => complete(draft[s.client_id]!));
  const partial = sheet.students.filter((s) => touched(draft[s.client_id] ?? EMPTY) && !complete(draft[s.client_id] ?? EMPTY));
  const blank = sheet.students.filter((s) => !touched(draft[s.client_id] ?? EMPTY));

  const update = (next: Draft) => {
    setDraft(next);
    setSaved(0);
    onDirty(sheet.students.some((s) => !same(next[s.client_id] ?? EMPTY, rowOf(s))));
  };
  /** One score; a row's first score also takes the attendance the app suggests. */
  const set = (s: SheetStudent, key: Criterion, value: number | null) => {
    const row = { ...(draft[s.client_id] ?? EMPTY), [key]: value };
    if (key !== 'attendance' && value != null && row.attendance == null && s.attendance) row.attendance = SUGGEST[s.attendance] ?? null;
    update({ ...draft, [s.client_id]: row });
  };
  /** All five at once; attendance from the app where it was taken. */
  const setAll = (s: SheetStudent, value: number, into: Draft = draft): Draft => ({
    ...into,
    [s.client_id]: { ...(into[s.client_id] ?? EMPTY), homework: value, progress: value, activity: value, behavior: value, attendance: s.attendance ? (SUGGEST[s.attendance] ?? value) : value },
  });
  const send = () => {
    const body: RatingInput[] = ready.map((s) => {
      const r = draft[s.client_id]!;
      return { client_id: s.client_id, homework: r.homework!, progress: r.progress!, activity: r.activity!, attendance: r.attendance!, behavior: r.behavior!, comment: r.comment.trim() };
    });
    save.mutate(body, {
      onSuccess: (fresh) => {
        // What was sent now equals the server's; rows still being filled keep what was typed.
        const next: Draft = { ...draft };
        for (const s of fresh.students) if (body.some((b) => b.client_id === s.client_id)) next[s.client_id] = rowOf(s);
        setDraft(next);
        setSaved(body.length);
        onDirty(fresh.students.some((s) => !same(next[s.client_id] ?? EMPTY, rowOf(s))));
      },
    });
  };
  const takeBack = (s: SheetStudent) =>
    confirm({
      title: `Take back ${s.first_name}’s rating?`,
      message: `The rating for ${formatDate(sheet.date)} is removed. You can rate the lesson again.`,
      onConfirm: () => remove.mutate(s.client_id, { onSuccess: () => update({ ...draft, [s.client_id]: EMPTY }) }),
    });

  return (
    <section className="widget !p-0">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-line px-4 py-3">
        <div>
          <h2 className="t-headline text-ink">{formatDate(sheet.date)}</h2>
          <p className="t-caption font-medium text-ink-2">
            {sheet.students.filter((s) => s.rating).length} of {sheet.students.length} rated · each score is 0 to 10, in halves
          </p>
        </div>
        {sheet.editable && blank.length > 0 && (
          <div className="flex items-center gap-2">
            <span className="t-footnote text-ink-2">Fill the {blank.length === sheet.students.length ? '' : `${blank.length} `}empty with</span>
            <Score value={fill} onChange={(v) => setFill(v ?? 8)} label="The score to fill with" />
            <button type="button" onClick={() => update(blank.reduce((d, s) => setAll(s, fill, d), draft))} className="t-subhead h-9 rounded-control border border-line-strong px-3 font-semibold text-ink hover:bg-surface-2">
              Fill
            </button>
          </div>
        )}
      </div>

      {!sheet.editable && (
        <div className="px-4 pt-3">
          <Notice tone="info" message="This lesson is more than a week old: its ratings can be read but no longer changed." />
        </div>
      )}

      <ul className="divide-y divide-line">
        {sheet.students.map((s) => {
          const row = draft[s.client_id] ?? EMPTY;
          const mean = meanOf(row);
          const isChanged = !same(row, rowOf(s));
          const att = s.attendance ? ATTENDANCE[s.attendance] : null;
          const uniform = complete(row) && CRITERIA.every((c) => c.key === 'attendance' || row[c.key] === row.homework) ? row.homework : null;
          return (
            <li key={s.client_id} className="px-4 py-3">
              <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center">
                <div className="flex min-w-0 items-center gap-2 lg:w-[230px] lg:shrink-0">
                  <span className="min-w-0 flex-1">
                    <span className="t-subhead flex items-center gap-1.5 font-semibold text-ink">
                      <span className="truncate">
                        {s.last_name} {s.first_name}
                      </span>
                      {s.rating && !isChanged && <Check size={14} strokeWidth={3} className="shrink-0 text-good" aria-label="Rated" />}
                    </span>
                    <span className="t-caption flex flex-wrap items-center gap-x-2 font-medium text-ink-2">
                      {att && <Pill tone={att.tone} className="!h-5 !px-2 !text-[11px]">{att.label}</Pill>}
                      {s.month.rating != null ? `Month ${points(s.month.rating)} · ${s.month.ratings}` : 'No ratings this month'}
                    </span>
                  </span>
                  <span className={`t-number w-11 shrink-0 text-right text-[18px] lg:hidden ${mean == null ? 'text-ink-3' : 'text-ink'}`}>{mean == null ? '–' : points(mean)}</span>
                </div>
                <div className="grid min-w-0 flex-1 grid-cols-3 gap-x-2 gap-y-2 sm:grid-cols-6">
                  <Field label="All five" muted>
                    <Score value={uniform} disabled={!sheet.editable} onChange={(v) => v != null && update(setAll(s, v))} label={`All five for ${s.first_name}`} />
                  </Field>
                  {CRITERIA.map((c) => (
                    <Field key={c.key} label={c.label}>
                      <Score value={row[c.key]} placeholder={c.key === 'attendance' && row.attendance == null && s.attendance ? SUGGEST[s.attendance] : undefined} disabled={!sheet.editable} onChange={(v) => set(s, c.key, v)} label={`${c.label} for ${s.first_name}`} />
                    </Field>
                  ))}
                </div>
                <div className="flex shrink-0 items-center justify-end gap-1 lg:w-[132px]">
                  <span className={`t-number mr-1 hidden w-11 text-right text-[18px] lg:block ${mean == null ? 'text-ink-3' : 'text-ink'}`} aria-label="Mean">
                    {mean == null ? '–' : points(mean)}
                  </span>
                  <button
                    type="button"
                    onClick={() => setNotes((n) => new Set(n.has(s.client_id) ? [...n].filter((x) => x !== s.client_id) : [...n, s.client_id]))}
                    aria-expanded={notes.has(s.client_id)}
                    aria-label={`A comment for ${s.first_name}`}
                    title="A comment the student reads"
                    className={`flex size-9 items-center justify-center rounded-chip ${row.comment.trim() ? 'bg-accent-tint text-accent' : 'text-ink-2 hover:bg-surface-2 hover:text-ink'}`}>
                    <MessageSquare size={16} aria-hidden="true" />
                  </button>
                  {s.rating && sheet.editable && (
                    <button type="button" onClick={() => takeBack(s)} disabled={remove.isPending} aria-label={`Take back ${s.first_name}’s rating`} title="Take this rating back" className="flex size-9 items-center justify-center rounded-chip text-ink-2 hover:bg-bad-tint hover:text-bad disabled:opacity-50">
                      <Trash2 size={16} aria-hidden="true" />
                    </button>
                  )}
                </div>
              </div>
              {notes.has(s.client_id) && (
                <textarea
                  value={row.comment}
                  onChange={(e) => update({ ...draft, [s.client_id]: { ...row, comment: e.target.value } })}
                  disabled={!sheet.editable}
                  maxLength={500}
                  rows={2}
                  placeholder={`A few words ${s.first_name} will read (optional)`}
                  aria-label={`Comment for ${s.first_name}`}
                  className="t-subhead mt-2.5 w-full resize-none rounded-control border border-line-strong bg-surface px-3 py-2 text-ink outline-none placeholder:text-ink-3 focus:border-accent"
                />
              )}
            </li>
          );
        })}
      </ul>

      {sheet.editable && (
        <div className="sticky bottom-[calc(72px+env(safe-area-inset-bottom))] z-10 flex flex-wrap items-center justify-between gap-3 rounded-b-card border-t border-line bg-surface px-4 py-3 md:bottom-0">
          <p className="t-footnote min-w-0 text-ink-2" role="status">
            {save.isError || remove.isError ? (
              <span className="font-semibold text-bad">{describeError(save.error ?? remove.error)}</span>
            ) : partial.length > 0 ? (
              `${partial.length} ${partial.length === 1 ? 'student needs' : 'students need'} all five scores before saving.`
            ) : saved > 0 && ready.length === 0 ? (
              <span className="font-semibold text-good">
                Saved {saved} {saved === 1 ? 'rating' : 'ratings'}. New ones were sent to the students.
              </span>
            ) : ready.length > 0 ? (
              'Not saved yet.'
            ) : (
              'Scores are saved together, when you press Save.'
            )}
          </p>
          <button type="button" onClick={send} disabled={ready.length === 0 || save.isPending} className="lift t-callout flex h-10 items-center gap-2 rounded-full bg-primary px-5 font-semibold text-on-primary hover:bg-primary-hover disabled:opacity-45">
            <Save size={16} aria-hidden="true" /> {save.isPending ? 'Saving…' : ready.length > 0 ? `Save ${ready.length} ${ready.length === 1 ? 'rating' : 'ratings'}` : 'Save'}
          </button>
        </div>
      )}
    </section>
  );
}

function Field({ label, muted = false, children }: { label: string; muted?: boolean; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <p className={`mb-1 truncate text-[10.5px] font-bold uppercase tracking-wide ${muted ? 'text-ink-3' : 'text-ink-2'}`}>{label}</p>
      {children}
    </div>
  );
}

// A score, 0 to 10 in halves: typed, or stepped by a half with the buttons
// and the arrow keys. What is typed snaps to the nearest half when left.
function Score({ value, onChange, label, placeholder, disabled = false }: { value: number | null; onChange: (v: number | null) => void; label: string; placeholder?: number; disabled?: boolean }) {
  const [text, setText] = useState<string | null>(null); // while typing
  const step = (by: number) => onChange(snap((value ?? placeholder ?? 8) + (value == null ? 0 : by)));
  const tone = value == null ? 'text-ink' : value >= 8 ? 'text-good' : value >= 6 ? 'text-ink' : 'text-bad';
  const button = 'flex h-full w-6 shrink-0 items-center justify-center text-ink-3 hover:bg-surface-2 hover:text-ink disabled:opacity-40';
  return (
    <div className={`flex h-9 w-full min-w-[74px] items-stretch overflow-hidden rounded-chip border bg-surface focus-within:border-accent ${value == null ? 'border-line' : 'border-line-strong'} ${disabled ? 'opacity-60' : ''}`}>
      <button type="button" tabIndex={-1} disabled={disabled} onClick={() => step(-0.5)} aria-label={`Half less: ${label}`} className={button}>
        <Minus size={12} strokeWidth={2.6} aria-hidden="true" />
      </button>
      <input
        type="text"
        inputMode="decimal"
        value={text ?? (value == null ? '' : points(value))}
        placeholder={placeholder != null ? points(placeholder) : '–'}
        disabled={disabled}
        aria-label={label}
        onFocus={(e) => e.target.select()}
        onChange={(e) => setText(e.target.value.replace(',', '.'))}
        onBlur={() => {
          if (text == null) return;
          const n = Number(text);
          onChange(text.trim() === '' || Number.isNaN(n) ? null : snap(n));
          setText(null);
        }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
            e.preventDefault();
            setText(null);
            step(e.key === 'ArrowUp' ? 0.5 : -0.5);
          } else if (e.key === 'Enter') e.currentTarget.blur();
        }}
        className={`t-number w-full min-w-0 bg-transparent text-center text-[15px] outline-none placeholder:font-medium placeholder:text-ink-3 ${tone}`}
      />
      <button type="button" tabIndex={-1} disabled={disabled} onClick={() => step(0.5)} aria-label={`Half more: ${label}`} className={button}>
        <Plus size={12} strokeWidth={2.6} aria-hidden="true" />
      </button>
    </div>
  );
}
