import { ChevronRight, GraduationCap, ScrollText } from 'lucide-react';
import type { CSSProperties } from 'react';
import { Link, Navigate, useParams } from 'react-router';

import { ApiError } from '@/api/client';
import { describeError } from '@/api/errors';
import { useMe } from '@/api/queries';
import { useMyExams, useMyGrades, type StudentExam } from '@/api/termExams';
import { EmptyState, ErrorState, Skeleton } from '@/components/States';
import { CourseCard, EarlierCourse, GradeRecipe } from '@/components/termExams/CourseGrade';
import { ResultsChart, StatTiles } from '@/components/termExams/GradeStats';
import { GradesHero, useCountUp, type HeroFigure } from '@/components/termExams/GradesHero';
import { KIND_ART, everyResult, gpaOf, pct, points, summarise, toneOf } from '@/components/termExams/grades';
import { NextExams } from '@/components/termExams/NextExam';
import { Reveal } from '@/components/termExams/Reveal';
import { StateChip, sittingTitle, untilText } from '@/components/termExams/parts';
import { useNow } from '@/lib/clock';
import { formatDate, schoolDate } from '@/lib/schedule';
import { useTitle } from '@/lib/title';

// "/grades" (spec 35 and 40): a student's grades and the exams that make
// them. The season's hero with the GPA, the average and the next exam; the
// results in figures; the exams to come with a countdown; the course grades
// (a ring, how the grade is made, the results); every result on a chart; the
// papers, each to its own page (/grades/:seat); the courses that ended; how
// a grade is made. The monthly, mid-term and final exams are sat on paper;
// the examiners type and check them in the admin panel; teachers have no
// page here. It was "/term-exams", which still leads here.

export function Grades() {
  const me = useMe().data;
  return me?.kind === 'teacher' ? <Navigate to="/" replace /> : <StudentGrades />;
}

/** The old addresses (notifications sent before the move link there). */
export function TermExamsMoved() {
  const seat = useParams().seat;
  return <Navigate to={seat ? `/grades/${seat}` : '/grades'} replace />;
}

const isComing = (e: StudentExam) => e.state === 'upcoming' || e.state === 'in_progress';

function Gpa({ to }: { to: number }) {
  const v = useCountUp(to);
  return <>{points(v)}</>;
}

/** "3 days", "Tomorrow", "Today", for the hero's next exam. */
function soon(starts: string, now: number) {
  const s = untilText(starts, now);
  return s.startsWith('Today') ? 'Today' : s.startsWith('Tomorrow') ? 'Tomorrow' : s.replace('In ', '');
}

function StudentGrades() {
  useTitle('Grades');
  const now = useNow();
  const q = useMyExams();
  const grades = useMyGrades();
  const list = q.data ?? [];
  const coming = list.filter(isComing).sort((a, b) => a.starts_at.localeCompare(b.starts_at));
  const past = list.filter((e) => !isComing(e)).sort((a, b) => b.starts_at.localeCompare(a.starts_at));
  const courses = grades.data?.courses ?? [];
  const current = courses.filter((c) => c.course.current);
  const before = courses.filter((c) => !c.course.current);
  const results = everyResult(courses);
  const s = summarise(results);
  const gpa = gpaOf(courses);
  const next = coming[0] ?? null;
  const notEnrolled = (q.error instanceof ApiError && q.error.code === 'enrolled_only') || (grades.error instanceof ApiError && grades.error.code === 'enrolled_only');

  const figures: HeroFigure[] = [];
  if (gpa) figures.push({ value: <Gpa to={gpa.gpa} />, label: 'GPA now', sub: gpa.of === 1 ? 'one course' : `${gpa.of} courses` });
  if (s.average !== null) figures.push({ value: pct(Math.round(s.average * 10) / 10), label: 'Average', sub: `${s.sat.length} ${s.sat.length === 1 ? 'paper' : 'papers'}` });
  if (next) figures.push({ value: next.state === 'in_progress' ? 'Now' : soon(next.starts_at, now), label: 'Next exam', sub: formatDate(schoolDate(Date.parse(next.starts_at))) });
  const line = notEnrolled
    ? 'Monthly, mid-term and final exams, and the grades they make, are for students in SATMAKON’s groups.'
    : 'Your course grades, every result and the exams to come: monthly, mid-term and final, sat on paper.';
  const year = list[0]?.exam.academic_year ?? null;

  return (
    <div className="mx-auto flex w-full max-w-[1040px] flex-col gap-6">
      {q.isPending || grades.isPending ? <Skeleton height={300} radius={22} /> : <GradesHero year={year} line={line} figures={notEnrolled ? [] : figures} />}
      {q.isPending || grades.isPending ? (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} height={128} radius={16} />
          ))}
        </div>
      ) : notEnrolled ? (
        <section className="rounded-card border border-line bg-surface">
          <EmptyState icon={ScrollText} title="For SATMAKON students" message="Monthly, mid-term and final exams are for students in SATMAKON’s groups." />
        </section>
      ) : q.isError ? (
        <ErrorState title="Couldn’t load your exams" message={describeError(q.error)} onRetry={() => void q.refetch()} retrying={q.isFetching} />
      ) : (
        <>
          {grades.isError && <ErrorState title="Couldn’t load your grades" message={describeError(grades.error)} onRetry={() => void grades.refetch()} retrying={grades.isFetching} />}
          {list.length === 0 && courses.length === 0 && (
            <section className="rounded-card border border-line bg-surface">
              <EmptyState icon={ScrollText} title="No exams yet" message="When the office sets an exam for your group, it shows here with its time and room." />
            </section>
          )}
          <Reveal>
            <StatTiles s={s} />
          </Reveal>
          <Reveal>
            <NextExams coming={coming} />
          </Reveal>
          {current.length > 0 && grades.data && (
            <section aria-labelledby="grade">
              <h2 id="grade" className="t-headline mb-2.5 flex items-center gap-2 text-ink">
                <GraduationCap size={18} className="text-ink-3" aria-hidden="true" />
                Your course {current.length === 1 ? 'grade' : 'grades'}
              </h2>
              <div className="flex flex-col gap-4">
                {current.map((c) => (
                  <Reveal key={`${c.group.id}:${c.course.number}`}>
                    <CourseCard c={c} weights={grades.data.weights} />
                  </Reveal>
                ))}
              </div>
            </section>
          )}
          {results.length >= 2 && (
            <Reveal>
              <ResultsChart results={results} average={s.average} />
            </Reveal>
          )}
          {past.length > 0 && (
            <Reveal>
              <Papers past={past} />
            </Reveal>
          )}
          {before.length > 0 && grades.data && (
            <section aria-labelledby="earlier">
              <h2 id="earlier" className="t-headline mb-2.5 text-ink">
                Earlier courses
              </h2>
              <div className="overflow-hidden rounded-card border border-line bg-surface">
                {before.map((c) => (
                  <EarlierCourse key={`${c.group.id}:${c.course.number}`} c={c} weights={grades.data.weights} />
                ))}
              </div>
            </section>
          )}
          {grades.data && courses.length > 0 && (
            <Reveal>
              <GradeRecipe weights={grades.data.weights} />
            </Reveal>
          )}
        </>
      )}
    </div>
  );
}

/** Each paper sat, newest first, to its own page. */
function Papers({ past }: { past: StudentExam[] }) {
  return (
    <section aria-labelledby="papers">
      <h2 id="papers" className="t-headline mb-2.5 text-ink">
        Your papers
      </h2>
      <ul className="grid gap-3 md:grid-cols-2">
        {past.map((e, i) => {
          const r = e.state === 'published' ? e.result : null;
          return (
            <li key={e.seat_id} className="gr-rise min-w-0" style={{ '--delay': `${i * 50}ms` } as CSSProperties}>
              <Link to={`/grades/${e.seat_id}`} className="lift group flex h-full items-center gap-3.5 rounded-card border border-line bg-surface p-4 transition-colors hover:border-line-strong">
                <img src={KIND_ART[e.exam.kind]} alt="" className={`size-12 shrink-0 object-contain ${r ? '' : 'opacity-60 grayscale'}`} />
                <span className="min-w-0 flex-1">
                  <span className="t-subhead block font-semibold text-ink">{sittingTitle(e)}</span>
                  <span className="t-footnote block truncate text-ink-2">
                    {formatDate(schoolDate(Date.parse(e.starts_at)))}, {e.group_name}
                  </span>
                </span>
                {r ? <PaperScore percent={r.percent} correct={r.correct} total={r.total} /> : <StateChip e={e} />}
                <ChevronRight size={17} className="shrink-0 text-ink-3 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

const STROKE = { good: 'var(--color-fill-good)', primary: 'var(--color-primary)', watch: 'var(--color-fill-watch)' };

/** A published paper's score: a small ring and the right answers. */
function PaperScore({ percent, correct, total }: { percent: number; correct: number; total: number }) {
  const r = 17;
  const around = 2 * Math.PI * r;
  return (
    <span className="flex shrink-0 items-center gap-2.5">
      <span className="text-right">
        <span className="t-number block text-[18px] leading-none text-ink">{pct(percent)}</span>
        <span className="t-caption mt-1 block font-medium text-ink-3">
          {correct} of {total}
        </span>
      </span>
      <svg viewBox="0 0 42 42" className="size-[38px] -rotate-90" aria-hidden="true">
        <circle cx="21" cy="21" r={r} fill="none" stroke="var(--color-track)" strokeWidth="5" />
        <circle cx="21" cy="21" r={r} fill="none" stroke={STROKE[toneOf(percent)]} strokeWidth="5" strokeLinecap="round" strokeDasharray={`${(Math.min(100, percent) / 100) * around} ${around}`} />
      </svg>
    </span>
  );
}
