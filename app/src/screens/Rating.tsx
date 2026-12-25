import { CalendarCheck2, CalendarDays, ChevronDown, Crown, GraduationCap, MessageSquareText, Sparkles, Star, Users } from 'lucide-react';
import { useState } from 'react';

import { describeError } from '@/api/errors';
import { useMe } from '@/api/queries';
import type { StudentWeek } from '@/api/coming';
import { CRITERIA, monthName, points, useMyRating, weekSpan, type MyRating, type RatingEntry, type RatingScores } from '@/api/rating';
import { RatingBoard } from '@/components/rating/Board';
import { Radar } from '@/components/rating/Radar';
import { ErrorState, Skeleton } from '@/components/States';
import { PageHeader, Progress as Bar, SelectMenu, Widget, WidgetLabel } from '@/components/ui';
import { useNow } from '@/lib/clock';
import { formatDate, schoolDate } from '@/lib/schedule';
import { useTitle } from '@/lib/title';
import { TeacherRating } from '@/screens/teacher/Rating';

// "/rating" (spec 29). For a student: what their teachers thought of this
// month's lessons. Their figure and their place, the five things it is made
// of, where it comes from group by group, every rating with its comment, and
// the school's board. Since the office switched to weekly ratings, week by
// week with a grade of 0 to 5 as well. One signal next to the test scores, and the page says
// so. Under it, the official term grades (spec 30), when the office has
// entered any. Teachers get the lesson sheet (screens/teacher/Rating).

const TERM_LABEL = { monthly: 'Monthly exam', midterm: 'Mid-term', final: 'Final' } as const;
const ACCENT = { mine: 'var(--color-primary)', five: 'var(--color-teal)', groups: 'var(--color-violet)', board: 'var(--color-amber)', history: 'var(--color-slate)', terms: 'var(--color-teal)' };

export function Rating() {
  const me = useMe().data;
  return me?.kind === 'teacher' ? <TeacherRating /> : <StudentRating />;
}

function StudentRating() {
  useTitle('Rating');
  const [month, setMonth] = useState<string | null>(null);
  const q = useMyRating(month);
  const d = q.data;
  return (
    <div className="mx-auto w-full max-w-[1100px]">
      <PageHeader
        icon={Crown}
        title="Rating"
        subtitle="What your teachers think of your lessons, month by month. One signal, next to your scores."
        actions={d && d.months.length > 1 ? <SelectMenu icon={CalendarDays} name="Month" label={monthName(d.month)} value={d.month} onChange={setMonth} options={d.months.map((m) => ({ value: m, label: monthName(m) }))} /> : undefined}
      />
      {q.isPending ? (
        <div className="grid gap-3.5 md:grid-cols-2">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="widget">
              <Skeleton width="40%" height={14} />
              <div className="mt-4">
                <Skeleton height={90} />
              </div>
            </div>
          ))}
        </div>
      ) : q.isError || !d ? (
        <ErrorState title="Your rating didn’t load" message={describeError(q.error)} onRetry={() => void q.refetch()} retrying={q.isFetching} />
      ) : (
        <Loaded d={d} />
      )}
    </div>
  );
}

/** What stands between the student and a place, in words. */
function toPlace(d: MyRating): string {
  const { min_ratings, min_groups } = d.rules;
  const counting = d.mine.groups.filter((g) => g.qualifies).length;
  if (d.mine.groups.length === 0) return `A place on the board takes ${min_ratings} ratings in each of ${min_groups} groups this month.`;
  const close = d.mine.groups.filter((g) => !g.qualifies);
  if (counting + close.length >= min_groups && close.length > 0) {
    const g = close[0]!;
    const more = min_ratings - g.ratings;
    return `${counting} of ${min_groups} groups count so far. ${more} more ${more === 1 ? 'rating' : 'ratings'} in ${g.group_name} and that one counts too.`;
  }
  return `A place takes ${min_groups} groups with ${min_ratings} ratings each this month. ${counting === 0 ? 'None counts yet.' : `${counting} counts so far.`}`;
}

/** How many lessons the list shows before "Show all". */
const FEW = 6;

function Loaded({ d }: { d: MyRating }) {
  const [all, setAll] = useState(false);
  const m = d.mine;
  const ring = 2 * Math.PI * 52;
  // Weekly ratings have begun: the weeks are shown, and the list below keeps the lessons only.
  const today = schoolDate(useNow());
  const from = d.rules.weekly_from;
  const weekly = !!from && from <= today;
  const weeks = weekly ? (d.weeks ?? []) : [];
  const lessons = weekly ? d.history.filter((e) => !e.week) : d.history;
  return (
    <>
      <div className="grid gap-3.5 md:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
        <Widget accent={ACCENT.mine} className="flex flex-col">
          <WidgetLabel icon={Star} label={monthName(d.month)} accent={ACCENT.mine} right={<span className="t-caption text-ink-2">{m.ratings} {m.ratings === 1 ? 'rating' : 'ratings'}</span>} />
          <div className="my-auto flex items-center gap-5">
            <div className="relative size-[124px] shrink-0">
              <svg viewBox="0 0 120 120" className="size-full -rotate-90" aria-hidden="true">
                <circle cx="60" cy="60" r="52" fill="none" stroke="var(--color-track)" strokeWidth="10" />
                {m.rating != null && <circle cx="60" cy="60" r="52" fill="none" stroke="var(--color-primary)" strokeWidth="10" strokeLinecap="round" strokeDasharray={ring} strokeDashoffset={ring * (1 - m.rating / 10)} />}
              </svg>
              <span className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="t-number text-[34px] leading-9 text-ink">{m.rating != null ? points(m.rating) : '–'}</span>
                <span className="t-caption font-semibold text-ink-3">of 10</span>
              </span>
            </div>
            <div className="min-w-0">
              {m.rank != null ? (
                <>
                  <p className="text-ink">
                    <span className="t-number text-[30px] leading-9">#{m.rank}</span> <span className="t-subhead text-ink-2">of {d.participants} on the board</span>
                  </p>
                  <p className="t-footnote mt-1 text-ink-2">The mean of your groups that count this month.</p>
                </>
              ) : (
                <>
                  <p className="t-headline text-ink">{m.hidden ? 'Not shown on the board' : m.rating != null ? 'Not on the board yet' : 'No ratings yet this month'}</p>
                  <p className="t-footnote mt-1 text-ink-2">{m.hidden ? 'The office keeps your name off the board. Your figure and your lessons are still here for you.' : m.rating != null ? toPlace(d) : `${weekly ? 'Your teachers rate you once a week.' : 'Your teachers rate each lesson.'} ${toPlace(d)}`}</p>
                </>
              )}
            </div>
          </div>
        </Widget>

        <Widget accent={ACCENT.five}>
          <WidgetLabel icon={Sparkles} label="The five things" accent={ACCENT.five} />
          {m.criteria ? (
            <div className="flex flex-col items-center gap-3 sm:flex-row">
              <Radar scores={m.criteria} className="w-[250px] max-w-full shrink-0" />
              <ul className="flex w-full min-w-0 flex-col gap-2">
                {CRITERIA.map((c) => (
                  <li key={c.key}>
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="t-subhead font-semibold text-ink">{c.label}</span>
                      <span className="t-number text-[15px] text-ink">{points(m.criteria![c.key])}</span>
                    </div>
                    <Bar value={m.criteria![c.key] / 10} tone={m.criteria![c.key] >= 8 ? 'good' : m.criteria![c.key] >= 6 ? 'primary' : 'watch'} className="mt-1" />
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <ul className="flex flex-col gap-2">
              {CRITERIA.map((c) => (
                <li key={c.key} className="flex items-baseline justify-between gap-3">
                  <span className="t-subhead font-semibold text-ink">{c.label}</span>
                  <span className="t-footnote text-ink-2">{c.about}</span>
                </li>
              ))}
            </ul>
          )}
        </Widget>
      </div>

      {weekly && <Weeks key={d.month} weeks={weeks} />}

      <Widget accent={ACCENT.groups} className="mt-3.5">
        <WidgetLabel icon={Users} label="Where it comes from" accent={ACCENT.groups} />
        {m.groups.length === 0 ? (
          <p className="t-subhead text-ink-2">Nothing yet this month. It fills in by itself after your teachers rate {weekly ? 'the week' : 'a lesson'}.</p>
        ) : (
          <ul className="grid gap-2.5 sm:grid-cols-2">
            {m.groups.map((g) => (
              <li key={g.group_id} className="flex min-w-0 items-center gap-3 rounded-control border border-line p-3">
                <span className="min-w-0 flex-1">
                  <span className="t-subhead block truncate font-semibold text-ink">{g.group_name}</span>
                  <span className="t-caption font-medium text-ink-2">
                    {g.ratings} {g.ratings === 1 ? 'rating' : 'ratings'}, {g.qualifies ? 'so it counts' : `${d.rules.min_ratings - g.ratings} more to count`}
                  </span>
                </span>
                <span className={`t-number text-[22px] ${g.qualifies ? 'text-ink' : 'text-ink-3'}`}>{points(g.rating)}</span>
              </li>
            ))}
          </ul>
        )}
        <p className="t-caption mt-3 font-medium text-ink-3">{weekly ? 'In each group the newest rating weighs most, so one hard week doesn’t decide the month.' : 'In each group the newest lesson weighs most, so one hard day doesn’t decide the month.'}</p>
      </Widget>

      {d.term_grades.length > 0 && (
        <Widget accent={ACCENT.terms} className="mt-3.5">
          <WidgetLabel icon={GraduationCap} label="Term grades" accent={ACCENT.terms} right={<span className="t-caption text-ink-2">Official results</span>} />
          <ul className="grid gap-2.5 sm:grid-cols-2">
            {d.term_grades.map((g) => (
              <li key={`${g.group_id}:${g.academic_year}:${g.term}:${g.awarded_on}:${g.title ?? ''}`} className="min-w-0 rounded-control border border-line p-3">
                <div className="flex items-center gap-3">
                  <span className="min-w-0 flex-1">
                    <span className="t-subhead block truncate font-semibold text-ink">{g.group_name}</span>
                    <span className="t-caption font-medium text-ink-2">
                      {g.title ?? `${TERM_LABEL[g.term]} ${g.academic_year}`}, {formatDate(g.awarded_on).slice(5)}
                    </span>
                  </span>
                  <span className="shrink-0 text-right">
                    <span className="t-number text-[22px] text-ink">{points(g.score)}</span> <span className="t-caption font-semibold text-ink-3">of {points(g.maximum)}</span>
                  </span>
                </div>
                <Bar value={g.percent / 100} tone={g.percent >= 80 ? 'good' : g.percent >= 60 ? 'primary' : 'watch'} className="mt-2" />
              </li>
            ))}
          </ul>
        </Widget>
      )}

      <div className="mt-3.5 grid items-start gap-3.5 lg:grid-cols-2">
        <Widget accent={ACCENT.board}>
          <WidgetLabel icon={Crown} label="The board" accent={ACCENT.board} right={<span className="t-caption text-ink-2">{monthName(d.month)}</span>} />
          <RatingBoard rows={d.board} participants={d.participants} rules={d.rules} />
          {m.rank != null && m.rank > d.board.length && (
            <p className="t-subhead mt-2 rounded-control bg-accent-tint px-3 py-2 font-semibold text-accent">
              You’re #{m.rank} with {points(m.rating!)}.
            </p>
          )}
        </Widget>
        {(!weekly || lessons.length > 0) && <Widget accent={ACCENT.history}>
          <WidgetLabel icon={MessageSquareText} label="Lesson by lesson" accent={ACCENT.history} right={<span className="t-caption text-ink-2">{lessons.length} this month</span>} />
          {lessons.length === 0 ? (
            <p className="t-subhead text-ink-2">No lessons rated in {monthName(d.month)}.</p>
          ) : (
            <ul className="divide-y divide-line">
              {(all ? lessons : lessons.slice(0, FEW)).map((e) => (
                <Entry key={e.id} e={e} />
              ))}
            </ul>
          )}
          {lessons.length > FEW && (
            <button type="button" onClick={() => setAll((v) => !v)} aria-expanded={all} className="t-subhead mt-3 font-semibold text-accent hover:underline">
              {all ? 'Show fewer' : `Show all ${lessons.length}`}
            </button>
          )}
        </Widget>}
      </div>
    </>
  );
}

const outOfFive = (n: number) => (n >= 4 ? 'bg-good-tint text-good' : n >= 3 ? 'bg-watch-tint text-watch' : 'bg-bad-tint text-bad');

/** The weeks that end in this month, newest first: a grade of 0 to 5 in each group. */
function Weeks({ weeks }: { weeks: StudentWeek[] }) {
  const by = new Map<string, StudentWeek[]>();
  for (const w of weeks) by.set(w.week, [...(by.get(w.week) ?? []), w]);
  return (
    <Widget accent={ACCENT.mine} className="mt-3.5">
      <WidgetLabel icon={CalendarCheck2} label="Week by week" accent={ACCENT.mine} right={<span className="t-caption text-ink-2">Grades are out of 5</span>} />
      {weeks.length === 0 ? (
        <p className="t-subhead text-ink-2">No week of this month has a grade yet. Your teachers give one by the end of each Sunday.</p>
      ) : (
        <ul className="divide-y divide-line">
          {[...by.values()].map((list) => (
            <li key={list[0]!.week} className="flex flex-col gap-1.5 py-3 first:pt-0 last:pb-0 md:flex-row md:gap-5">
              <p className="t-subhead shrink-0 font-semibold text-ink md:w-[130px] md:pt-1">{weekSpan(list[0]!.week, list[0]!.until)}</p>
              <ul className="flex min-w-0 flex-1 flex-col gap-1">
                {list.map((w) => (
                  <WeekLine key={w.group_id} w={w} />
                ))}
              </ul>
            </li>
          ))}
        </ul>
      )}
    </Widget>
  );
}

function WeekLine({ w }: { w: StudentWeek }) {
  const [open, setOpen] = useState(false);
  return (
    <li className="py-1">
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex w-full items-center gap-3 text-left">
        <span className="min-w-0 flex-1">
          <span className="t-subhead block truncate font-medium text-ink">{w.group_name}</span>
          <span className="t-caption block font-medium text-ink-2">
            {w.from === 'lessons' ? 'From your lessons that week' : w.teacher_name ? `By ${w.teacher_name}` : ''}
            {w.comment && ', with a comment'}
          </span>
        </span>
        <span className={`t-number rounded-full px-2.5 py-0.5 text-[15px] ${outOfFive(w.grade)}`} aria-label={`${points(w.grade)} of 5`}>
          {points(w.grade)}
        </span>
        <ChevronDown size={16} className={`shrink-0 text-ink-3 transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
      </button>
      {open && <Five scores={w} comment={w.comment} />}
    </li>
  );
}

/** The five scores of a rating, and its comment. */
function Five({ scores, comment }: { scores: RatingScores; comment?: string | null }) {
  return (
    <div className="rise mt-2">
      <dl className="grid grid-cols-5 gap-1.5">
        {CRITERIA.map((c) => (
          <div key={c.key} className="rounded-chip bg-surface-2 px-1 py-1.5 text-center">
            <dt className="text-[10.5px] font-bold uppercase tracking-wide text-ink-3" title={c.label}>
              <span className="sm:hidden">{c.short}</span>
              <span className="hidden sm:inline">{c.label}</span>
            </dt>
            <dd className="t-number text-[16px] text-ink">{points(scores[c.key])}</dd>
          </div>
        ))}
      </dl>
      {comment && <p className="t-subhead mt-2 rounded-control border-l-4 border-l-primary bg-surface-2 px-3 py-2 text-ink">{comment}</p>}
    </div>
  );
}

function Entry({ e }: { e: RatingEntry }) {
  const [open, setOpen] = useState(false);
  const tone = e.mean >= 8 ? 'bg-good-tint text-good' : e.mean >= 6 ? 'bg-watch-tint text-watch' : 'bg-bad-tint text-bad';
  return (
    <li className="py-2.5 first:pt-0 last:pb-0">
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex w-full items-center gap-3 text-left">
        <span className="min-w-0 flex-1">
          <span className="t-subhead block truncate font-semibold text-ink">{e.group_name}</span>
          <span className="t-caption font-medium text-ink-2">
            {formatDate(e.date)} by {e.teacher_name}
            {e.comment && ', with a comment'}
          </span>
        </span>
        <span className={`t-number rounded-full px-2.5 py-0.5 text-[15px] ${tone}`}>{points(e.mean)}</span>
        <ChevronDown size={16} className={`shrink-0 text-ink-3 transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
      </button>
      {open && <Five scores={e} comment={e.comment} />}
    </li>
  );
}
