import { ArrowLeft, ChevronRight, ClipboardCheck, Clock, Flag as FlagIcon, Lock, Trophy } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';

import { describeError } from '@/api/errors';
import { isAbsent, useFoundationMap, type FoundationLessonEntry, type FoundationMap as Course, type FoundationTest, type FoundationUnit } from '@/api/foundation';
import { Notice } from '@/components/Notice';
import { LockedModal } from '@/components/shell/LockedModal';
import { Skeleton } from '@/components/States';
import { Pill } from '@/components/ui';
import { useTitle } from '@/lib/title';
import { Flag } from '@/screens/roadmap/flags';
import { Medallion } from '@/screens/roadmap/RoadmapMap';

// "/foundation": the Foundation Math course as a route (spec 41). Three
// months; each month its university stops (a unit each, in a country of the
// route) with their three lessons and the stop's checkpoint; a month test
// after each month. Checkpoints and month tests come in Phase 3, so they
// show as coming later. A free account opens the first lessons; the rest
// show locked, and pressing one says the course opens for SATMAKON students.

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

function Route({ course }: { course: Course }) {
  const [locked, setLocked] = useState(false);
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
        {course.free_lessons != null && (
          <p className="t-subhead mt-4 rounded-control bg-accent-tint px-3.5 py-2.5 text-ink">
            Your free account opens the first {course.free_lessons} lessons. The rest of the course opens for SATMAKON students.
          </p>
        )}
      </header>

      {months.map((m) => (
        <Month key={m} month={m} course={course} onLocked={() => setLocked(true)} />
      ))}

      {locked && <LockedModal title="This lesson is locked" message="Free accounts read the first lessons of the course. Enrol at SATMAKON to open every lesson, with practice, level checks and tests." onClose={() => setLocked(false)} />}
    </>
  );
}

function Month({ month, course, onLocked }: { month: number; course: Course; onLocked: () => void }) {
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
              <MonthTest key={t.id} t={t} />
            ))}
          </li>
        ))}
        {tests
          .filter((t) => !placed.has(t.id))
          .map((t) => (
            <li key={t.id} className="contents">
              <MonthTest t={t} />
            </li>
          ))}
      </ol>
    </section>
  );
}

function Stop({ u, course, onLocked }: { u: FoundationUnit; course: Course; onLocked: () => void }) {
  const countryIndex = Math.max(0, course.countries.findIndex((c) => c.units.includes(u.id)));
  const country = course.countries[countryIndex];
  const open = u.lessons.some((l) => l.state === 'open');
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
        <li className="flex items-center gap-3 rounded-control border border-dashed border-line-strong px-3 py-2.5">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-surface-2 text-ink-2">
            <ClipboardCheck size={16} aria-hidden="true" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="t-subhead block font-bold text-ink">Stop checkpoint</span>
            <span className="t-footnote block text-ink-2">
              {u.checkpoint.questions} questions, {u.checkpoint.pass_percent}% to pass
            </span>
          </span>
          <Pill tone="neutral">Coming later</Pill>
        </li>
      </ul>
    </div>
  );
}

function LessonRow({ l, onLocked }: { l: FoundationLessonEntry; onLocked: () => void }) {
  const locked = l.state === 'locked';
  const body = (
    <>
      <span className={`flex size-8 shrink-0 items-center justify-center rounded-full text-[13px] font-extrabold ${locked ? 'bg-surface-2 text-ink-3' : 'bg-accent-tint text-accent'}`}>{locked ? <Lock size={14} aria-label="Locked" /> : l.number}</span>
      <span className="min-w-0 flex-1">
        <span className={`t-subhead block font-bold ${locked ? 'text-ink-2' : 'text-ink'}`}>
          <span className="sr-only">Lesson {l.number}: </span>
          {l.title}
        </span>
        <span className="t-footnote flex items-center gap-1 text-ink-3">
          <Clock size={12} aria-hidden="true" /> {l.minutes} min{locked ? ', for SATMAKON students' : ''}
        </span>
      </span>
      {!locked && <ChevronRight size={17} className="shrink-0 text-ink-3" aria-hidden="true" />}
    </>
  );
  const cls = 'flex w-full items-center gap-3 rounded-control px-3 py-2.5 text-left transition-colors hover:bg-surface-2';
  return locked ? (
    <button type="button" onClick={onLocked} className={cls}>
      {body}
    </button>
  ) : (
    <Link to={`/foundation/lessons/${l.id}`} className={cls}>
      {body}
    </Link>
  );
}

function MonthTest({ t }: { t: FoundationTest }) {
  return (
    <div className="relative flex items-center gap-3 rounded-card border border-line bg-surface-2 p-4">
      <span className="absolute -left-[22px] top-1/2 flex size-4 -translate-y-1/2 rounded-full border-2 border-brand bg-amber" aria-hidden="true" />
      <span className="flex size-10 shrink-0 items-center justify-center rounded-[12px] bg-watch-tint text-watch">
        <Trophy size={19} aria-hidden="true" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="t-headline block text-ink">Month {t.month} test</span>
        <span className="t-footnote block text-ink-2">
          {t.questions} questions, {t.pass_percent}% to pass
        </span>
      </span>
      <Pill tone="neutral">Coming later</Pill>
    </div>
  );
}
