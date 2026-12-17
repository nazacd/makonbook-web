import { ArrowLeft, CalendarClock, Check, ChevronRight, ClipboardCheck, Clock, Flag as FlagIcon, Lock, Trophy, Users } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router';

import { describeError } from '@/api/errors';
import { isAbsent, lessonsById, useFoundationMap, useStartAttempt, type CheckProgress, type FoundationLessonEntry, type FoundationMap as Course, type FoundationTest, type FoundationUnit } from '@/api/foundation';
import { dueLong } from '@/components/assignments/format';
import { Spinner } from '@/components/Button';
import { Notice } from '@/components/Notice';
import { LockedModal } from '@/components/shell/LockedModal';
import { Skeleton } from '@/components/States';
import { Modal, Pill, Progress } from '@/components/ui';
import { useTitle } from '@/lib/title';
import { Flag } from '@/screens/roadmap/flags';
import { Medallion } from '@/screens/roadmap/RoadmapMap';

// "/foundation": the Foundation Math course as a route (spec 41). Three
// months; each month its university stops (a unit each, in a country of the
// route) with their three lessons and the stop's checkpoint; a month test
// after each month. A lesson is done, open or locked: locked until the
// lesson before is done or the student's class reaches it in class
// (`previous_lesson`), or, for a free account past its first lessons, until
// they enrol (`enrolled_only`). Checkpoints and month tests open with the
// lesson they follow, are timed, and are practice only.

export function FoundationMap() {
  useTitle('Foundation Math');
  const map = useFoundationMap();
  return (
    <div className="mx-auto w-full max-w-[900px]">
      <Link to="/roadmaps" className="t-subhead mb-3 inline-flex items-center gap-1.5 font-semibold text-ink-2 hover:text-ink">
        <ArrowLeft size={16} aria-hidden="true" /> Roadmaps
      </Link>
      {map.isPending ? (
        <div className="flex flex-col gap-3">
          <Skeleton height={130} radius={16} />
          <Skeleton height={320} radius={16} />
          <Skeleton height={320} radius={16} />
        </div>
      ) : map.isError ? (
        <Notice tone={isAbsent(map.error) ? 'info' : 'error'} message={isAbsent(map.error) ? 'This course isn’t open yet. It will appear here when it is.' : describeError(map.error)} />
      ) : (
        <Route course={map.data} />
      )}
    </div>
  );
}

type Lock = 'enrolled_only' | 'previous_lesson';

function Route({ course }: { course: Course }) {
  const [locked, setLocked] = useState<Lock | null>(null);
  const months = [...new Set(course.units.map((u) => u.month))].sort((a, b) => a - b);
  const lessons = course.units.reduce((n, u) => n + u.lessons.length, 0);
  return (
    <>
      <header className="rounded-card border border-line bg-surface p-4 md:p-6">
        <div className="flex items-start gap-3.5">
          <span className="flex size-12 shrink-0 items-center justify-center rounded-[14px] bg-primary text-on-primary">
            <FlagIcon size={23} aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h1 className="text-[26px] font-semibold leading-8 tracking-[-0.02em] text-title md:text-[30px] md:leading-9">{course.course.title}</h1>
            <p className="t-subhead mt-0.5 text-ink-2">
              {lessons} lessons, {course.units.length} university stops, {months.length} months
            </p>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap gap-1.5" aria-label="Countries of the route">
          {course.countries.map((c) => (
            <span key={c.id} className="t-caption inline-flex items-center gap-1.5 rounded-full border border-line bg-surface-2 py-1 pl-1 pr-2.5 text-ink-2">
              <Flag code={c.code} size={18} className="!ring-0" />
              {c.name}
            </span>
          ))}
        </div>
        {course.done_lessons != null && (
          <div className="mt-4 max-w-md">
            <p className="t-footnote flex justify-between text-ink-2">
              <span>Lessons done</span>
              <span className="tabular">
                {course.done_lessons} of {lessons}
              </span>
            </p>
            <Progress className="mt-1" value={lessons ? course.done_lessons / lessons : 0} tone="good" />
          </div>
        )}
        {course.group_lesson != null && (
          <p className="t-subhead mt-3 flex items-center gap-2 text-ink">
            <Users size={16} className="shrink-0 text-accent" aria-hidden="true" />
            <span>
              Your class is on lesson {course.group_lesson}
              {lessonsById(course).size ? `: ${[...lessonsById(course).values()].find((l) => l.number === course.group_lesson)?.title ?? ''}` : ''}.
            </span>
          </p>
        )}
        {course.free_lessons != null && (
          <p className="t-subhead mt-4 rounded-control bg-accent-tint px-3.5 py-2.5 text-ink">
            Your free account opens the first {course.free_lessons} lessons. The rest of the course opens for SATMAKON students.
          </p>
        )}
      </header>

      {months.map((m) => (
        <Month key={m} month={m} course={course} onLocked={setLocked} />
      ))}

      {locked === 'enrolled_only' && <LockedModal title="This lesson is locked" message="Free accounts read the first lessons of the course. Enrol at SATMAKON to open every lesson, with practice, level checks and tests." onClose={() => setLocked(null)} />}
      {locked === 'previous_lesson' && (
        <Modal title="Not open yet" onClose={() => setLocked(null)} width={440}>
          <p className="t-subhead text-ink-2">Finish the lesson before, or wait for your class to reach it.</p>
        </Modal>
      )}
    </>
  );
}

function Month({ month, course, onLocked }: { month: number; course: Course; onLocked: (lock: Lock) => void }) {
  const units = course.units.filter((u) => u.month === month);
  const tests = course.tests.filter((t) => t.month === month);
  // A month test stands after the stop whose lesson it follows (else at the month's end).
  const after = (u: FoundationUnit) => tests.filter((t) => u.lessons.some((l) => l.id === t.after_lesson));
  const placed = new Set(units.flatMap((u) => after(u).map((t) => t.id)));
  return (
    <section className="mt-6" aria-labelledby={`month-${month}`}>
      <h2 id={`month-${month}`} className="t-title3 mb-3 px-1 text-ink">
        Month {month}
      </h2>
      <ol className="relative flex flex-col gap-3 pl-7 before:absolute before:bottom-8 before:left-[13px] before:top-8 before:w-0.5 before:rounded-full before:bg-line-strong">
        {units.map((u) => (
          <li key={u.id} className="contents">
            <Stop u={u} course={course} onLocked={onLocked} />
            {after(u).map((t) => (
              <MonthTest key={t.id} t={t} course={course} />
            ))}
          </li>
        ))}
        {tests
          .filter((t) => !placed.has(t.id))
          .map((t) => (
            <li key={t.id} className="contents">
              <MonthTest t={t} course={course} />
            </li>
          ))}
      </ol>
    </section>
  );
}

function Stop({ u, course, onLocked }: { u: FoundationUnit; course: Course; onLocked: (lock: Lock) => void }) {
  const countryIndex = Math.max(0, course.countries.findIndex((c) => c.units.includes(u.id)));
  const country = course.countries[countryIndex];
  const open = u.lessons.some((l) => l.state !== 'locked');
  const stop = u.stop;
  return (
    <div className="relative rounded-card border border-line bg-surface p-4 md:p-5">
      <span className={`absolute -left-[22px] top-7 flex size-4 items-center justify-center rounded-full border-2 border-brand ${open ? 'bg-primary' : 'bg-line-strong'}`} aria-hidden="true" />
      <div className="flex items-start gap-3.5">
        <Medallion name={stop.university} size={54} state={open ? 'open' : 'locked'} country={countryIndex} />
        <div className="min-w-0 flex-1">
          <p className="t-micro text-ink-3">Stop {u.number}</p>
          <p className="t-headline text-ink">{stop.university}</p>
          <p className="t-footnote mt-0.5 flex flex-wrap items-center gap-1.5 text-ink-2">
            {country && <Flag code={country.code} size={15} className="!ring-0" />}
            {stop.city === stop.country ? stop.city : `${stop.city}, ${stop.country}`}
          </p>
        </div>
      </div>
      <p className="t-callout mt-3 font-bold text-ink">{u.title}</p>
      <p className="t-subhead mt-0.5 text-ink-2">{u.summary}</p>
      <ul className="mt-3 flex flex-col gap-1.5">
        {u.lessons.map((l) => (
          <li key={l.id}>
            <LessonRow l={l} onLocked={onLocked} />
          </li>
        ))}
        <li>
          <TestRow
            kind="checkpoint"
            place={u.id}
            title="Stop checkpoint"
            detail={`${u.checkpoint.questions} questions, ${u.checkpoint.time_limit_minutes} minutes, ${u.checkpoint.pass_percent}% to pass`}
            progress={u.checkpoint.progress}
            after={u.lessons[u.lessons.length - 1]?.number}
            icon="checkpoint"
          />
        </li>
      </ul>
    </div>
  );
}

function LessonRow({ l, onLocked }: { l: FoundationLessonEntry; onLocked: (lock: Lock) => void }) {
  const locked = l.state === 'locked';
  const done = l.state === 'done';
  const p = l.progress;
  // Where the student stands in an open lesson: the level check's best and the homework.
  const bits: string[] = [];
  if (p && !done && !locked) {
    if (p.level_check.passed) bits.push('Level check passed');
    else if (p.level_check.best != null) bits.push(`Level check ${p.level_check.best}%`);
    if (p.homework_core.final > 0) bits.push(`Homework ${p.homework_core.final} of ${p.homework_core.total}`);
  }
  const lockText = l.lock === 'enrolled_only' ? ', for SATMAKON students' : locked ? ', after the lesson before' : '';
  const body = (
    <>
      <span className={`flex size-8 shrink-0 items-center justify-center rounded-full text-[13px] font-extrabold ${locked ? 'bg-surface-2 text-ink-3' : done ? 'bg-fill-good text-white' : 'bg-accent-tint text-accent'}`}>{locked ? <Lock size={14} aria-label="Locked" /> : done ? <Check size={15} strokeWidth={3} aria-label="Done" /> : l.number}</span>
      <span className="min-w-0 flex-1">
        <span className={`t-subhead block font-bold ${locked ? 'text-ink-2' : 'text-ink'}`}>
          <span className="sr-only">Lesson {l.number}: </span>
          {l.title}
        </span>
        <span className="t-footnote flex flex-wrap items-center gap-x-1 text-ink-3">
          <Clock size={12} aria-hidden="true" />
          <span>
            {l.minutes} min{lockText}
            {done && <span className="font-semibold text-good">, done</span>}
            {bits.length > 0 && <span className="text-ink-2">, {bits.join(', ')}</span>}
          </span>
        </span>
        {p?.homework_due_at && !done && !locked && (
          <span className="t-footnote flex items-center gap-1 text-ink-2">
            <CalendarClock size={12} aria-hidden="true" /> Homework due {dueLong(p.homework_due_at)}
          </span>
        )}
      </span>
      {!locked && <ChevronRight size={17} className="shrink-0 text-ink-3" aria-hidden="true" />}
    </>
  );
  const cls = 'flex w-full items-center gap-3 rounded-control px-3 py-2.5 text-left transition-colors hover:bg-surface-2';
  return locked ? (
    <button type="button" onClick={() => onLocked(l.lock === 'enrolled_only' ? 'enrolled_only' : 'previous_lesson')} className={cls}>
      {body}
    </button>
  ) : (
    <Link to={`/foundation/lessons/${l.id}`} className={cls}>
      {body}
    </Link>
  );
}

/**
 * A stop's checkpoint or a month test: timed, practice only. It opens with
 * the lesson it follows; then Start (or Continue an open one), with the best
 * score so far.
 */
function TestRow({ kind, place, title, detail, progress, after, icon }: { kind: 'checkpoint' | 'month_test'; place: string; title: string; detail: string; progress: CheckProgress | null | undefined; after: number | undefined; icon: 'checkpoint' | 'test' }) {
  const navigate = useNavigate();
  const start = useStartAttempt();
  const open = !!progress?.open;
  const Icon = icon === 'checkpoint' ? ClipboardCheck : Trophy;
  const go = () => (progress?.attempt_id ? void navigate(`/foundation/attempts/${progress.attempt_id}`) : start.mutate({ kind, place }, { onSuccess: (a) => void navigate(`/foundation/attempts/${a.id}`) }));
  return (
    <div className={`flex flex-wrap items-center gap-x-3 gap-y-2 rounded-control border px-3 py-2.5 ${open ? 'border-line bg-surface' : 'border-dashed border-line-strong'}`}>
      <span className={`flex shrink-0 items-center justify-center ${icon === 'checkpoint' ? 'size-8 rounded-full' : 'size-10 rounded-[12px]'} ${open ? (icon === 'checkpoint' ? 'bg-accent-tint text-accent' : 'bg-watch-tint text-watch') : 'bg-surface-2 text-ink-2'}`}>
        <Icon size={icon === 'checkpoint' ? 16 : 19} aria-hidden="true" />
      </span>
      <span className="min-w-0 flex-1 basis-44">
        <span className={`block font-bold text-ink ${icon === 'checkpoint' ? 't-subhead' : 't-headline'}`}>{title}</span>
        <span className="t-footnote block text-ink-2">{detail}</span>
        {progress?.due_at && (
          <span className="t-footnote flex items-center gap-1 text-ink-2">
            <CalendarClock size={12} aria-hidden="true" /> Due {dueLong(progress.due_at)}
          </span>
        )}
      </span>
      <span className="flex items-center gap-2">
        {progress?.best != null && <Pill tone={progress.passed ? 'good' : 'watch'}>Best {progress.best}%</Pill>}
        {progress == null ? (
          <Pill tone="neutral">Practice only</Pill>
        ) : open ? (
          <button type="button" onClick={go} disabled={start.isPending} className="lift inline-flex h-9 items-center gap-1.5 rounded-full bg-primary px-4 text-[13.5px] font-bold text-on-primary hover:bg-primary-hover disabled:opacity-60">
            {start.isPending && <Spinner className="size-3.5" />}
            {progress.attempt_id ? 'Continue' : progress.tries > 0 ? 'Try again' : 'Start'}
          </button>
        ) : (
          <Pill tone="neutral">
            <Lock size={11} aria-hidden="true" /> {after ? `Opens with lesson ${after}` : 'Locked'}
          </Pill>
        )}
      </span>
      {start.error ? (
        <p role="alert" className="t-footnote w-full text-bad">
          {describeError(start.error)}
        </p>
      ) : null}
    </div>
  );
}

function MonthTest({ t, course }: { t: FoundationTest; course: Course }) {
  const after = lessonsById(course).get(t.after_lesson)?.number;
  return (
    <div className="relative [&>div]:rounded-card [&>div]:bg-surface-2 [&>div]:p-3.5">
      <span className="absolute -left-[22px] top-1/2 flex size-4 -translate-y-1/2 rounded-full border-2 border-brand bg-amber" aria-hidden="true" />
      <TestRow kind="month_test" place={t.id} title={`Month ${t.month} test`} detail={`${t.questions} questions${t.time_limit_minutes ? `, ${t.time_limit_minutes} minutes` : ''}, ${t.pass_percent}% to pass. Practice only.`} progress={t.progress} after={after} icon="test" />
    </div>
  );
}
