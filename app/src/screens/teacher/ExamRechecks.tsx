import { ArrowLeft, MessageSquareText } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';

import { describeError } from '@/api/errors';
import { useExamAppeals, useKeepResult, type TeacherExamAppeal } from '@/api/termExams';
import { Notice } from '@/components/Notice';
import { EmptyState, ErrorState, Skeleton } from '@/components/States';
import { sittingTitle } from '@/components/termExams/parts';
import { Action, Card, PageHeader, Pill } from '@/components/ui';
import { useNow } from '@/lib/clock';
import { relativeDay } from '@/lib/schedule';
import { useTitle } from '@/lib/title';

// "/term-exams/rechecks" (spec 35.6): the re-checks students asked for on
// their published papers. A teacher of the student's group (or who kept the
// room) answers each: by correcting the paper on the answer sheet (the
// correction's reason answers it), or by keeping the result, with why.

const RESPONSE_MAX = 1000;

export function ExamRechecks() {
  useTitle('Re-checks');
  const q = useExamAppeals();
  const list = q.data ?? [];
  const open = list.filter((a) => a.status === 'open');
  const answered = list.filter((a) => a.status !== 'open');
  return (
    <div className="mx-auto w-full max-w-[900px]">
      <Link to="/term-exams" className="t-subhead mb-3 inline-flex items-center gap-1.5 font-semibold text-accent hover:underline">
        <ArrowLeft size={16} aria-hidden="true" />
        Term exams
      </Link>
      <PageHeader icon={MessageSquareText} title="Re-checks" subtitle="Students who asked for their exam paper to be looked at again. Correct the paper, or keep the result and say why." />
      {q.isPending ? (
        <div className="flex flex-col gap-3">
          <Skeleton height={140} radius={16} />
        </div>
      ) : q.isError ? (
        <ErrorState title="Couldn’t load the re-checks" message={describeError(q.error)} onRetry={() => void q.refetch()} retrying={q.isFetching} />
      ) : list.length === 0 ? (
        <Card>
          <EmptyState icon={MessageSquareText} title="No re-checks" message="When a student asks for their paper to be checked again, it comes here." />
        </Card>
      ) : (
        <div className="flex flex-col gap-6">
          <section aria-labelledby="open-rechecks">
            <h2 id="open-rechecks" className="t-headline mb-2.5 text-ink">
              To answer <span className="tabular text-ink-3">{open.length}</span>
            </h2>
            {open.length === 0 ? (
              <p className="t-subhead text-ink-2">Every re-check is answered.</p>
            ) : (
              <ul className="flex flex-col gap-3">
                {open.map((a) => (
                  <li key={a.id}>
                    <Recheck a={a} />
                  </li>
                ))}
              </ul>
            )}
          </section>
          {answered.length > 0 && (
            <section aria-labelledby="answered-rechecks">
              <h2 id="answered-rechecks" className="t-headline mb-2.5 text-ink">
                Answered <span className="tabular text-ink-3">{answered.length}</span>
              </h2>
              <ul className="flex flex-col gap-3">
                {answered.map((a) => (
                  <li key={a.id}>
                    <Recheck a={a} />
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

function Recheck({ a }: { a: TeacherExamAppeal }) {
  const now = useNow();
  const keep = useKeepResult();
  const [keeping, setKeeping] = useState(false);
  const [response, setResponse] = useState('');
  return (
    <Card className="flex flex-col gap-3">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div className="min-w-0">
          <p className="t-headline text-ink">
            {a.student.first_name} {a.student.last_name}
          </p>
          <p className="t-footnote text-ink-2">
            {sittingTitle(a)}, {a.group_name}. Asked {relativeDay(Date.parse(a.created_at), now)}.
          </p>
        </div>
        <span className="flex items-center gap-2">
          {a.result && <Pill>{`${a.result.correct} of ${a.result.total}`}</Pill>}
          {a.status === 'accepted' && <Pill tone="good">Corrected</Pill>}
          {a.status === 'rejected' && <Pill>Kept</Pill>}
        </span>
      </div>
      <p className="t-subhead rounded-control border-l-4 border-l-line-strong bg-surface-2 px-3 py-2 text-ink">{a.reason}</p>
      {a.status !== 'open' ? (
        <p className="t-footnote text-ink-2">
          {a.response && <span className="mb-1 block text-ink">{a.response}</span>}
          {a.resolved_by ? `${a.resolved_by}, ` : ''}
          {a.resolved_at ? relativeDay(Date.parse(a.resolved_at), now) : ''}
        </p>
      ) : keeping ? (
        <form
          className="flex flex-col gap-2.5"
          onSubmit={(e) => {
            e.preventDefault();
            if (response.trim()) keep.mutate({ id: a.id, response: response.trim() });
          }}>
          <label htmlFor={`keep-${a.id}`} className="t-footnote text-ink-2">
            Why does the result stay? The student reads this.
          </label>
          <textarea id={`keep-${a.id}`} rows={3} maxLength={RESPONSE_MAX} value={response} onChange={(e) => setResponse(e.target.value)} placeholder="I looked at your sheet again: question 14 is marked B there." className="t-body w-full rounded-control border border-line bg-surface-2 px-3 py-2.5 text-ink outline-none focus:border-primary" />
          {keep.isError && <Notice tone="error" message={describeError(keep.error)} />}
          <div className="flex flex-wrap justify-end gap-2.5">
            <Action variant="outline" onClick={() => setKeeping(false)}>
              Cancel
            </Action>
            <Action type="submit" disabled={!response.trim() || keep.isPending}>
              {keep.isPending ? 'Sending…' : 'Keep the result'}
            </Action>
          </div>
        </form>
      ) : (
        <div className="flex flex-wrap justify-end gap-2.5">
          <Action variant="outline" onClick={() => setKeeping(true)}>
            Keep the result
          </Action>
          <Link to={`/term-exams/sessions/${a.session_id}?seat=${a.seat_id}`} className="inline-flex h-10 items-center justify-center rounded-control bg-primary px-4 text-[14px] font-bold text-on-primary hover:bg-primary-hover">
            Open the paper
          </Link>
        </div>
      )}
    </Card>
  );
}
