import { BookMarked, ChevronRight, Clock, Map as MapIcon } from 'lucide-react';
import { Link, Navigate } from 'react-router';

import { describeError } from '@/api/errors';
import { isAbsent, useFoundationMap } from '@/api/foundation';
import { useMe } from '@/api/queries';
import { Notice } from '@/components/Notice';
import { EmptyState, Skeleton } from '@/components/States';
import { PageHeader } from '@/components/ui';
import { useTitle } from '@/lib/title';
import { Flag } from '@/screens/roadmap/flags';

// "/teach/foundation": the Foundation Math course for teachers (spec 41), its
// lessons by month and unit, each opening the teacher's view of the lesson:
// timing, the board, questions to ask, every answer.
export function TeacherCurriculum() {
  useTitle('Curriculum');
  const me = useMe().data;
  const map = useFoundationMap();
  // Students read the course on their own map.
  if (me && me.kind !== 'teacher') return <Navigate to="/foundation" replace />;
  const c = map.data;
  const months = c ? [...new Set(c.units.map((u) => u.month))].sort((a, b) => a - b) : [];
  return (
    <div className="mx-auto w-full max-w-[1040px]">
      <PageHeader
        icon={BookMarked}
        title="Curriculum"
        subtitle={c ? `${c.course.title}: every lesson with its timing, questions and answers.` : 'The lessons you teach, with their timing, questions and answers.'}
        actions={
          c ? (
            <Link to="/foundation" className="lift inline-flex h-10 items-center gap-1.5 rounded-full border border-line bg-surface px-4 text-[14px] font-bold text-ink hover:bg-surface-2">
              <MapIcon size={16} aria-hidden="true" /> The students’ map
            </Link>
          ) : undefined
        }
      />
      {map.isPending ? (
        <div className="grid gap-3.5 md:grid-cols-2">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} height={210} radius={16} />
          ))}
        </div>
      ) : map.isError ? (
        isAbsent(map.error) ? (
          <EmptyState icon={BookMarked} title="No course here yet" message="The Foundation Math course appears here once it is open." />
        ) : (
          <Notice tone="error" message={describeError(map.error)} />
        )
      ) : (
        c &&
        months.map((m) => (
          <section key={m} className="mb-6" aria-labelledby={`tm-${m}`}>
            <h2 id={`tm-${m}`} className="t-title3 mb-3 text-ink">
              Month {m}
            </h2>
            <div className="grid gap-3.5 md:grid-cols-2">
              {c.units
                .filter((u) => u.month === m)
                .map((u) => {
                  const country = c.countries.find((k) => k.units.includes(u.id));
                  return (
                    <article key={u.id} className="rounded-card border border-line bg-surface p-4">
                      <p className="t-micro text-ink-3">
                        Unit {u.number}, week {u.week}
                      </p>
                      <h3 className="t-headline mt-0.5 text-ink">{u.title}</h3>
                      <p className="t-footnote mt-1 flex items-center gap-1.5 text-ink-2">
                        {country && <Flag code={country.code} size={15} className="!ring-0" />}
                        {u.stop.university}, {u.stop.city}
                      </p>
                      <ul className="mt-3 flex flex-col">
                        {u.lessons.map((l) => (
                          <li key={l.id}>
                            <Link to={`/teach/foundation/lessons/${l.id}`} className="flex items-center gap-3 rounded-control px-2 py-2 hover:bg-surface-2">
                              <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-accent-tint text-[13px] font-extrabold text-accent">{l.number}</span>
                              <span className="min-w-0 flex-1">
                                <span className="t-subhead block font-bold text-ink">{l.title}</span>
                                <span className="t-footnote flex items-center gap-1 text-ink-3">
                                  <Clock size={12} aria-hidden="true" /> {l.minutes} min
                                </span>
                              </span>
                              <ChevronRight size={17} className="shrink-0 text-ink-3" aria-hidden="true" />
                            </Link>
                          </li>
                        ))}
                      </ul>
                      <p className="t-footnote mt-2 border-t border-line pt-2.5 text-ink-2">
                        Stop checkpoint: {u.checkpoint.questions} questions, {u.checkpoint.pass_percent}% to pass
                      </p>
                    </article>
                  );
                })}
            </div>
            {c.tests
              .filter((t) => t.month === m)
              .map((t) => (
                <p key={t.id} className="t-subhead mt-3 rounded-control bg-surface-2 px-4 py-2.5 text-ink-2">
                  Month {t.month} test after lesson {c.units.flatMap((u) => u.lessons).find((l) => l.id === t.after_lesson)?.number ?? '?'}: {t.questions} questions, {t.pass_percent}% to pass
                </p>
              ))}
          </section>
        ))
      )}
    </div>
  );
}
