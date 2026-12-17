import { ArrowLeft, CalendarClock, Check, ChevronRight, ClipboardCheck, Clock, Lock, MapPin, PlayCircle, Trophy, Users } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Link, useParams } from 'react-router';

import { describeError } from '@/api/errors';
import { isAbsent, lessonsById, plainText, useFoundationMap, type FoundationLessonEntry } from '@/api/foundation';
import { dueLong } from '@/components/assignments/format';
import { Notice } from '@/components/Notice';
import { Skeleton } from '@/components/States';
import { Pill, Progress } from '@/components/ui';
import { useTitle } from '@/lib/title';
import { Flag } from '@/screens/roadmap/flags';
import { Medallion } from '@/screens/roadmap/JourneyMap';

import { checkpointDetail, LockNotice, TestRow, testDetail, testsAfter, unitState, type Lock as LockReason } from './route';

// "/foundation/stops/:unitId": a stop of the Foundation course, laid out like
// a roadmap's stop (`RoadmapUnit`): its university, its three lessons on a
// timeline (done, open or locked, with the level check and the homework),
// then its checkpoint and, after a month's last stop, the month test.
// Teachers see every lesson open, each leading to the teacher's lesson.

export function FoundationStop() {
  const { unitId = '' } = useParams();
  const map = useFoundationMap();
  const c = map.data;
  const unit = c?.units.find((u) => u.id === unitId);
  useTitle(unit ? plainText(unit.title) : 'Foundation Math');
  const [locked, setLocked] = useState<LockReason | null>(null);

  if (map.isPending) return <Skeleton height={420} radius={16} />;
  if (map.isError) return <Notice tone={isAbsent(map.error) ? 'info' : 'error'} message={isAbsent(map.error) ? 'This course isn’t open yet. It will appear here when it is.' : describeError(map.error)} />;
  if (!c || !unit) return <Notice tone="error" message="This stop isn’t on the course." />;

  const teacher = c.done_lessons == null;
  const countryIndex = Math.max(0, c.countries.findIndex((k) => k.units.includes(unit.id)));
  const country = c.countries[countryIndex];
  const done = unit.lessons.filter((l) => l.state === 'done').length;
  const pct = unit.lessons.length ? Math.round((100 * done) / unit.lessons.length) : 0;
  const state = unitState(unit);
  const lastLesson = unit.lessons[unit.lessons.length - 1];
  const lessons = lessonsById(c);

  return (
    <div className="mx-auto w-full max-w-[880px]">
      <Link to="/foundation" className="t-subhead mb-4 inline-flex items-center gap-1.5 font-semibold text-ink-2 hover:text-ink">
        <ArrowLeft size={16} aria-hidden="true" /> {c.course.title}
      </Link>
      <header className="relative overflow-hidden rounded-card bg-[#0d1b33] p-5 text-white md:p-6">
        <div className="flex flex-wrap items-center gap-4">
          <Medallion name={unit.stop.university} size={68} state={state === 'done' ? 'done' : state === 'locked' ? 'locked' : 'open'} country={countryIndex} logo={unit.stop.logo_url} />
          <div className="min-w-0 flex-1">
            <p className="text-[12px] font-bold uppercase tracking-[0.12em] text-[#f6c343]">
              Stop {unit.number}, month {unit.month}
            </p>
            <h1 className="text-[26px] font-semibold leading-8 tracking-[-0.02em]">{plainText(unit.title)}</h1>
            <p className="mt-1 flex flex-wrap items-center gap-1.5 text-[13.5px] text-white/75">
              <MapPin size={14} aria-hidden="true" /> {unit.stop.university}, {unit.stop.city}
              {country && (
                <span className="ml-1 inline-flex items-center gap-1.5">
                  <Flag code={country.code} size={16} /> {country.name}
                </span>
              )}
            </p>
          </div>
        </div>
        <p className="mt-4 max-w-2xl text-[14.5px] leading-6 text-white/85">{unit.summary}</p>
      </header>

      {!teacher && (
        <section className="mt-3.5 rounded-card border border-line bg-surface p-[18px]">
          <div className="flex items-center justify-between">
            <p className="t-micro text-ink-2">Progress</p>
            <p className="t-headline text-ink">{pct}%</p>
          </div>
          <Progress value={pct / 100} className="mt-2" />
          <p className="t-footnote mt-2 text-ink-2">
            {done} of {unit.lessons.length} lessons completed
          </p>
        </section>
      )}

      <ol className="relative mt-3.5 flex flex-col gap-3 pl-6 before:absolute before:bottom-6 before:left-[11px] before:top-6 before:w-0.5 before:bg-line">
        {unit.lessons.map((l) => (
          <LessonCard key={l.id} lesson={l} teacher={teacher} classHere={c.group_lesson === l.number} onLocked={setLocked} />
        ))}
        <TimelineItem icon={<ClipboardCheck size={12} aria-hidden="true" />} tone={unit.checkpoint.progress?.passed ? 'done' : 'test'}>
          <TestRow kind="checkpoint" place={unit.id} title="Stop checkpoint" detail={checkpointDetail(unit)} progress={unit.checkpoint.progress} after={lastLesson?.number} />
        </TimelineItem>
        {testsAfter(c, unit).map((t) => (
          <TimelineItem key={t.id} icon={<Trophy size={12} aria-hidden="true" />} tone={t.progress?.passed ? 'done' : 'month'}>
            <TestRow kind="month_test" place={t.id} title={`Month ${t.month} test`} detail={testDetail(t)} progress={t.progress} after={lessons.get(t.after_lesson)?.number} />
          </TimelineItem>
        ))}
      </ol>
      {locked && <LockNotice lock={locked} onClose={() => setLocked(null)} />}
    </div>
  );
}

function TimelineItem({ icon, tone, children }: { icon: ReactNode; tone: 'done' | 'test' | 'month'; children: ReactNode }) {
  const dot = tone === 'done' ? 'bg-good text-white' : tone === 'month' ? 'bg-amber text-[#1a1300]' : 'bg-accent-tint text-accent';
  return (
    <li className="relative">
      <span className={`absolute -left-6 top-5 flex size-6 items-center justify-center rounded-full border-2 border-brand ${dot}`} aria-hidden="true">
        {icon}
      </span>
      {children}
    </li>
  );
}

function LessonCard({ lesson: l, teacher, classHere, onLocked }: { lesson: FoundationLessonEntry; teacher: boolean; classHere: boolean; onLocked: (lock: LockReason) => void }) {
  const locked = l.state === 'locked';
  const done = l.state === 'done';
  const p = l.progress;
  const icon = done ? <Check size={13} strokeWidth={3} /> : locked ? <Lock size={11} /> : <PlayCircle size={13} />;
  const why = () => onLocked(l.lock === 'enrolled_only' ? 'enrolled_only' : 'previous_lesson');
  const body = (
    <>
      <span className={`absolute -left-6 top-5 flex size-6 items-center justify-center rounded-full border-2 border-brand ${done ? 'bg-good text-white' : locked ? 'bg-line-strong text-ink-2' : 'bg-primary text-on-primary'}`} aria-hidden="true">
        {icon}
      </span>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="t-micro text-ink-3">Lesson {l.number}</p>
          <p className={`t-headline mt-0.5 ${locked ? 'text-ink-2' : 'text-ink'}`}>{plainText(l.title)}</p>
        </div>
        <span className="flex shrink-0 flex-wrap justify-end gap-1.5">
          {classHere && (
            <Pill tone="info">
              <Users size={11} aria-hidden="true" /> Your class
            </Pill>
          )}
          {teacher ? null : done ? <Pill tone="good">Done</Pill> : locked ? <Pill tone="neutral">{l.lock === 'enrolled_only' ? 'For SATMAKON students' : 'Locked'}</Pill> : <Pill tone="primary">{p && (p.level_check.best != null || p.homework_core.final > 0) ? 'In progress' : 'Open'}</Pill>}
        </span>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-[12.5px] text-ink-2">
        <span className="inline-flex items-center gap-1.5">
          <Clock size={13} aria-hidden="true" /> {l.minutes} min
        </span>
        {p && (
          <>
            <Dots label="Level check" done={p.level_check.passed ? 1 : 0} total={1} extra={p.level_check.best != null ? `best ${p.level_check.best}%` : undefined} />
            <span className="inline-flex items-center gap-1.5">
              <span className="font-semibold uppercase tracking-[0.06em] text-ink-3">Homework</span>
              <span className="tabular">
                {p.homework_core.final}/{p.homework_core.total}
              </span>
            </span>
          </>
        )}
        {p?.homework_due_at && !done && !locked && (
          <span className="inline-flex items-center gap-1">
            <CalendarClock size={13} aria-hidden="true" /> Homework due {dueLong(p.homework_due_at)}
          </span>
        )}
        {!locked && (
          <span className="ml-auto inline-flex items-center gap-0.5 font-bold text-accent">
            {teacher ? 'Teacher’s view' : 'Open the lesson'} <ChevronRight size={15} aria-hidden="true" />
          </span>
        )}
      </div>
    </>
  );
  return (
    <li className="relative">
      {locked ? (
        <div
          role="button"
          tabIndex={0}
          aria-label={`Lesson ${l.number}: ${plainText(l.title)}. ${l.lock === 'enrolled_only' ? 'For SATMAKON students' : 'Locked until the lesson before is done'}`}
          onClick={why}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              why();
            }
          }}
          className="relative cursor-pointer rounded-card border border-line bg-surface p-4 opacity-70 transition-opacity hover:opacity-90">
          {body}
        </div>
      ) : (
        <Link to={teacher ? `/teach/foundation/lessons/${l.id}` : `/foundation/lessons/${l.id}`} className="relative block rounded-card border border-line bg-surface p-4 transition-colors hover:bg-surface-2">
          {body}
        </Link>
      )}
    </li>
  );
}

function Dots({ label, done, total, extra }: { label: string; done: number; total: number; extra?: string }) {
  return (
    <span className="inline-flex items-center gap-1.5" aria-label={`${label}: ${done} of ${total} done${extra ? `, ${extra}` : ''}`}>
      <span className="font-semibold uppercase tracking-[0.06em] text-ink-3">{label}</span>
      {Array.from({ length: total }, (_, i) => (
        <span key={i} className={`size-2.5 rounded-full ${i < done ? 'bg-good' : 'border border-line-strong'}`} aria-hidden="true" />
      ))}
      {extra && <span className="text-ink-3">{extra}</span>}
    </span>
  );
}
