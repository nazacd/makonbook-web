import { ChevronRight, Clock, DoorOpen, ScrollText, Users } from 'lucide-react';
import { Link } from 'react-router';

import { ApiError } from '@/api/client';
import { describeError } from '@/api/errors';
import { useMe } from '@/api/queries';
import { useMyExams, type StudentExam } from '@/api/termExams';
import { DateLeaf, roomText, sittingTitle, sittingWhen, untilText } from '@/components/termExams/parts';
import { EmptyState, ErrorState, Skeleton } from '@/components/States';
import { Card, PageHeader, Pill } from '@/components/ui';
import { useNow } from '@/lib/clock';
import { useTitle } from '@/lib/title';
import { TeacherTermExams } from '@/screens/teacher/TermExams';

// "/term-exams" (spec 35): the mid-term and final exams, sat on paper. A
// student sees the sittings to come (when, where, which group) and then each
// paper's result once the office publishes it; teachers get their sittings to
// type in and check (screens/teacher/TermExams).

export function TermExams() {
  const me = useMe().data;
  return me?.kind === 'teacher' ? <TeacherTermExams /> : <StudentTermExams />;
}

/** Where a past paper stands, as a pill. */
export function StateChip({ e }: { e: StudentExam }) {
  switch (e.state) {
    case 'upcoming':
      return <Pill tone="info">Coming up</Pill>;
    case 'in_progress':
      return <Pill tone="primary">On now</Pill>;
    case 'waiting':
      return <Pill tone="watch">Being checked</Pill>;
    case 'absent':
      return <Pill>Absent</Pill>;
    case 'late':
      return <Pill>Late</Pill>;
    case 'annulled':
      return <Pill tone="bad">Annulled</Pill>;
    case 'published':
      return e.result ? <Pill tone={e.result.percent >= 80 ? 'good' : e.result.percent >= 60 ? 'primary' : 'watch'}>{`${e.result.correct} of ${e.result.total}`}</Pill> : <Pill>Published</Pill>;
  }
}

function StudentTermExams() {
  useTitle('Term exams');
  const now = useNow();
  const q = useMyExams();
  const list = q.data ?? [];
  const coming = list.filter((e) => e.state === 'upcoming' || e.state === 'in_progress').sort((a, b) => a.starts_at.localeCompare(b.starts_at));
  const past = list.filter((e) => e.state !== 'upcoming' && e.state !== 'in_progress').sort((a, b) => b.starts_at.localeCompare(a.starts_at));
  return (
    <div className="mx-auto w-full max-w-[900px]">
      <PageHeader icon={ScrollText} title="Term exams" subtitle="Your mid-term and final exams on paper: when and where, then your results." />
      {q.isPending ? (
        <div className="flex flex-col gap-3">
          <Skeleton height={112} radius={16} />
          <Skeleton height={72} radius={16} />
        </div>
      ) : q.isError ? (
        q.error instanceof ApiError && q.error.code === 'enrolled_only' ? (
          <Card>
            <EmptyState icon={ScrollText} title="For SATMAKON students" message="Mid-term and final exams are for students in SATMAKON’s groups." />
          </Card>
        ) : (
          <ErrorState title="Couldn’t load your exams" message={describeError(q.error)} onRetry={() => void q.refetch()} retrying={q.isFetching} />
        )
      ) : list.length === 0 ? (
        <Card>
          <EmptyState icon={ScrollText} title="No exams yet" message="When the office sets a mid-term or final exam for your group, it shows here with its time and room." />
        </Card>
      ) : (
        <div className="flex flex-col gap-6">
          {coming.length > 0 && (
            <section aria-labelledby="coming">
              <h2 id="coming" className="t-headline mb-2.5 text-ink">
                Coming up
              </h2>
              <ul className="flex flex-col gap-3">
                {coming.map((e) => (
                  <li key={e.seat_id}>
                    <Card className="flex gap-4">
                      <DateLeaf iso={e.starts_at} />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                          <p className="t-headline text-ink">{sittingTitle(e)}</p>
                          {e.state === 'in_progress' ? <Pill tone="primary">On now</Pill> : <Pill tone="info">{untilText(e.starts_at, now)}</Pill>}
                        </div>
                        <p className="t-footnote mt-0.5 text-ink-2">{e.exam.title}</p>
                        <ul className="t-subhead mt-2.5 flex flex-wrap gap-x-5 gap-y-1.5 text-ink">
                          <li className="inline-flex items-center gap-1.5">
                            <Clock size={15} className="text-ink-3" aria-hidden="true" />
                            {sittingWhen(e.starts_at, e.ends_at)}
                          </li>
                          <li className="inline-flex items-center gap-1.5">
                            <DoorOpen size={15} className="text-ink-3" aria-hidden="true" />
                            {e.room ? roomText(e.room) : 'Room to be told'}
                          </li>
                          <li className="inline-flex min-w-0 items-center gap-1.5">
                            <Users size={15} className="shrink-0 text-ink-3" aria-hidden="true" />
                            <span className="truncate">{e.group_name}</span>
                          </li>
                        </ul>
                        <p className="t-footnote mt-2.5 text-ink-2">On paper, {e.minutes} minutes.</p>
                      </div>
                    </Card>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {past.length > 0 && (
            <section aria-labelledby="results">
              <h2 id="results" className="t-headline mb-2.5 text-ink">
                Results
              </h2>
              <ul className="overflow-hidden rounded-card border border-line bg-surface">
                {past.map((e) => (
                  <li key={e.seat_id} className="border-b border-line last:border-b-0">
                    <Link to={`/term-exams/${e.seat_id}`} className="flex items-center gap-3 px-4 py-3.5 transition-colors hover:bg-surface-2">
                      <DateLeaf iso={e.starts_at} tone="muted" />
                      <span className="min-w-0 flex-1">
                        <span className="t-subhead block font-semibold text-ink">{sittingTitle(e)}</span>
                        <span className="t-footnote block truncate text-ink-2">
                          {e.exam.title}, {e.group_name}
                        </span>
                      </span>
                      <StateChip e={e} />
                      <ChevronRight size={17} className="shrink-0 text-ink-3" aria-hidden="true" />
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
