import { ChevronRight, MessageSquareText, ScrollText } from 'lucide-react';
import { Link } from 'react-router';

import { describeError } from '@/api/errors';
import { useExamAppeals, useExamSessions, type TeacherExamSession } from '@/api/termExams';
import { EmptyState, ErrorState, Skeleton } from '@/components/States';
import { DateLeaf, roomText, sittingTitle, sittingWhen, untilText } from '@/components/termExams/parts';
import { Card, PageHeader, Pill, Progress } from '@/components/ui';
import { useNow } from '@/lib/clock';
import { useTitle } from '@/lib/title';

// The teacher's "/term-exams" (spec 35.3): the sittings of their groups'
// mid-term and final exams. Once a sitting is over its papers are typed in
// and checked on the answer sheet (ExamSheet); the office publishes the
// results; re-checks students ask for come to ExamRechecks.

type Section = { key: string; title: string; hint: string; items: TeacherExamSession[] };

/** What is still the teacher's to do on a sitting that's open: papers not checked. */
const toDo = (s: TeacherExamSession) => s.mine.pending;

export function sectionsOf(list: TeacherExamSession[], now: number): Section[] {
  const over = (s: TeacherExamSession) => Date.parse(s.ends_at) <= now;
  const by = (a: TeacherExamSession, b: TeacherExamSession) => a.starts_at.localeCompare(b.starts_at);
  return [
    { key: 'check', title: 'To type and check', hint: 'The exam is over: type each paper’s answers and check it.', items: list.filter((s) => s.open && toDo(s) > 0).sort(by) },
    { key: 'coming', title: 'Coming up', hint: 'The answer sheet opens when the exam is over.', items: list.filter((s) => !s.published_at && !over(s)).sort(by) },
    { key: 'done', title: 'Checked, not published yet', hint: 'Your papers are done; the office publishes the results.', items: list.filter((s) => s.open && toDo(s) === 0).sort(by) },
    { key: 'published', title: 'Published', hint: 'Students see their results. A paper is corrected with a reason.', items: list.filter((s) => !!s.published_at).sort((a, b) => -by(a, b)) },
  ].filter((s) => s.items.length > 0);
}

export function TeacherTermExams() {
  useTitle('Term exams');
  const now = useNow();
  const q = useExamSessions();
  const open = (useExamAppeals().data ?? []).filter((a) => a.status === 'open').length;
  const sections = sectionsOf(q.data ?? [], now);
  return (
    <div className="mx-auto w-full max-w-[1000px]">
      <PageHeader
        icon={ScrollText}
        title="Term exams"
        subtitle="Your groups’ mid-term and final exams on paper. Type in and check the papers once a sitting is over."
        actions={
          <Link to="/term-exams/rechecks" className="t-subhead inline-flex h-10 items-center gap-2 rounded-control border border-line bg-surface px-3.5 font-semibold text-ink hover:bg-surface-2">
            <MessageSquareText size={16} aria-hidden="true" />
            Re-checks
            {open > 0 && <span className="tabular rounded-full bg-primary px-1.5 text-[12px] font-bold text-on-primary">{open}</span>}
          </Link>
        }
      />
      {q.isPending ? (
        <div className="flex flex-col gap-3">
          <Skeleton height={96} radius={16} />
          <Skeleton height={96} radius={16} />
        </div>
      ) : q.isError ? (
        <ErrorState title="Couldn’t load the exams" message={describeError(q.error)} onRetry={() => void q.refetch()} retrying={q.isFetching} />
      ) : sections.length === 0 ? (
        <Card>
          <EmptyState icon={ScrollText} title="No exams for your groups" message="When the office sets a mid-term or final exam for one of your groups, its sittings show here." />
        </Card>
      ) : (
        <div className="flex flex-col gap-6">
          {sections.map((sec) => (
            <section key={sec.key} aria-labelledby={`sec-${sec.key}`}>
              <h2 id={`sec-${sec.key}`} className="t-headline text-ink">
                {sec.title} <span className="tabular text-ink-3">{sec.items.length}</span>
              </h2>
              <p className="t-footnote mb-2.5 text-ink-2">{sec.hint}</p>
              <ul className="flex flex-col gap-2.5">
                {sec.items.map((s) => (
                  <li key={s.id}>
                    <SittingRow s={s} now={now} />
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}

function SittingRow({ s, now }: { s: TeacherExamSession; now: number }) {
  const m = s.mine;
  const done = m.seats - m.pending;
  const coming = !s.published_at && Date.parse(s.ends_at) > now;
  return (
    <Link to={`/term-exams/sessions/${s.id}`} className="flex items-center gap-4 rounded-card border border-line bg-surface p-4 transition-colors hover:border-line-strong">
      <DateLeaf iso={s.starts_at} tone={coming || (s.open && m.pending > 0) ? 'primary' : 'muted'} />
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
          <span className="t-headline text-ink">{sittingTitle(s)}</span>
          {s.keeper && <Pill tone="primary">You keep the room</Pill>}
        </span>
        <span className="t-footnote mt-0.5 block text-ink-2">
          {sittingWhen(s.starts_at, s.ends_at)}
          {s.room ? `, ${roomText(s.room)}` : ''}. {s.exam.title}
        </span>
        {coming ? (
          <span className="t-footnote mt-2 block font-semibold text-info">
            {Date.parse(s.starts_at) <= now ? 'On now' : untilText(s.starts_at, now)}, {m.seats} {m.seats === 1 ? 'paper' : 'papers'} yours to check
          </span>
        ) : (
          <span className="mt-2 flex items-center gap-3">
            <Progress value={m.seats ? done / m.seats : 0} tone={m.pending === 0 ? 'good' : 'primary'} className="max-w-[220px] flex-1" />
            <span className="t-footnote tabular shrink-0 text-ink-2">
              {done} of {m.seats} done{m.entered > 0 ? `, ${m.entered} typed not checked` : ''}
            </span>
          </span>
        )}
      </span>
      <ChevronRight size={18} className="shrink-0 text-ink-3" aria-hidden="true" />
    </Link>
  );
}
