import { ArrowLeft, Clock, DoorOpen, MessageSquareText, Target, Users } from 'lucide-react';
import { useState } from 'react';
import { Link, useParams } from 'react-router';

import { describeError } from '@/api/errors';
import { SUBJECT_LABEL, useAskRecheck, useMyExam, type StudentExam } from '@/api/termExams';
import { Notice } from '@/components/Notice';
import { ErrorState, Skeleton } from '@/components/States';
import { MarkGrid, roomText, sittingTitle, sittingWhen } from '@/components/termExams/parts';
import { Action, Card, Progress, Widget, WidgetLabel } from '@/components/ui';
import { useNow } from '@/lib/clock';
import { formatDate, relativeDay, schoolClock, schoolDate } from '@/lib/schedule';
import { useTitle } from '@/lib/title';
import { StateChip } from '@/screens/TermExams';

// "/term-exams/:seat" (spec 35.5): one paper of a student's. Before the
// results, where it stands; once published, the right answers out of the
// paper's questions, each question right, wrong or skipped, and a re-check
// to ask for once, within the days the API allows (it says until when).

const REASON_MAX = 1000;

export function TermExamResult() {
  const seat = Number(useParams().seat);
  const q = useMyExam(Number.isFinite(seat) ? seat : 0);
  useTitle(q.data ? sittingTitle(q.data) : 'Term exam');
  return (
    <div className="mx-auto w-full max-w-[900px]">
      <Link to="/term-exams" className="t-subhead mb-3 inline-flex items-center gap-1.5 font-semibold text-accent hover:underline">
        <ArrowLeft size={16} aria-hidden="true" />
        Term exams
      </Link>
      {q.isPending ? (
        <div className="flex flex-col gap-3">
          <Skeleton height={60} radius={12} />
          <Skeleton height={220} radius={16} />
        </div>
      ) : q.isError ? (
        <ErrorState title="Couldn’t load this exam" message={describeError(q.error)} onRetry={() => void q.refetch()} retrying={q.isFetching} />
      ) : (
        <Paper e={q.data} />
      )}
    </div>
  );
}

function Paper({ e }: { e: StudentExam }) {
  return (
    <>
      <header className="mb-5">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <h1 className="text-[26px] font-semibold leading-[32px] tracking-[-0.03em] text-title md:text-[30px] md:leading-[36px]">{sittingTitle(e)}</h1>
          <StateChip e={e} />
        </div>
        <p className="t-subhead mt-0.5 text-ink-2">{e.exam.title}</p>
        <ul className="t-footnote mt-2 flex flex-wrap gap-x-4 gap-y-1 text-ink-2">
          <li className="inline-flex items-center gap-1.5">
            <Clock size={14} aria-hidden="true" />
            {sittingWhen(e.starts_at, e.ends_at)}
          </li>
          {e.room && (
            <li className="inline-flex items-center gap-1.5">
              <DoorOpen size={14} aria-hidden="true" />
              {roomText(e.room)}
            </li>
          )}
          <li className="inline-flex items-center gap-1.5">
            <Users size={14} aria-hidden="true" />
            {e.group_name}
          </li>
        </ul>
      </header>

      {e.state === 'published' && e.result ? (
        <div className="flex flex-col gap-3.5">
          <Widget accent="var(--color-primary)">
            <WidgetLabel icon={Target} label="Your result" accent="var(--color-primary)" />
            <div className="flex flex-wrap items-end gap-x-8 gap-y-3">
              <p className="flex items-baseline gap-2">
                <span className="t-number text-[56px] leading-none text-ink">{e.result.correct}</span>
                <span className="t-headline text-ink-2">of {e.result.total} right</span>
              </p>
              <p className="flex items-baseline gap-1.5 pb-1">
                <span className="t-number text-[28px] leading-none text-ink">{e.result.percent}%</span>
              </p>
            </div>
            <Progress value={e.result.percent / 100} tone={e.result.percent >= 80 ? 'good' : e.result.percent >= 60 ? 'primary' : 'watch'} className="mt-3" />
            <p className="t-footnote mt-3 text-ink-2">
              {e.result.sat > 0 && `On the SAT’s scale this would be about ${e.result.sat} for ${SUBJECT_LABEL[e.subject]}, as a guide. `}
              It is your {e.exam.kind === 'final' ? 'final' : 'mid-term'} grade for the group, with your other grades on the Rating page.
            </p>
          </Widget>
          {e.marks.length > 0 && (
            <Card>
              <h2 className="t-headline mb-3 text-ink">Question by question</h2>
              <MarkGrid marks={e.marks} />
            </Card>
          )}
          <Recheck e={e} />
        </div>
      ) : (
        <Card>
          <p className="t-body text-ink">{stateText(e)}</p>
        </Card>
      )}
    </>
  );
}

function stateText(e: StudentExam): string {
  switch (e.state) {
    case 'upcoming':
      return `This exam is on ${sittingWhen(e.starts_at, e.ends_at)}${e.room ? `, in ${roomText(e.room).replace(/^Room/, 'room')}` : ''}.`;
    case 'in_progress':
      return 'This exam is on now.';
    case 'waiting':
      return 'Your teachers are checking the papers. Your result comes here, and you’re told, once the office publishes the results.';
    case 'absent':
      return 'You were marked absent, so this paper has no result and your term grade is left as it was. Ask the office about a retake.';
    case 'late':
      return 'You were marked late, so this paper has no result and your term grade is left as it was. Ask the office about a retake.';
    case 'annulled':
      return `This paper was annulled${e.reason ? `: ${e.reason}` : ''}. It has no result.`;
    default:
      return 'The result isn’t here yet.';
  }
}

const day = (iso: string) => formatDate(schoolDate(Date.parse(iso)));

function Recheck({ e }: { e: StudentExam }) {
  const now = useNow();
  const ask = useAskRecheck(e.seat_id);
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const a = e.appeal;
  return (
    <Card>
      <h2 className="t-headline mb-1 flex items-center gap-2 text-ink">
        <MessageSquareText size={17} className="text-ink-3" aria-hidden="true" />
        Re-check
      </h2>
      {a ? (
        <div className="flex flex-col gap-2.5">
          <p className="t-footnote text-ink-2">You asked {relativeDay(Date.parse(a.created_at), now)}:</p>
          <p className="t-subhead rounded-control border-l-4 border-l-line-strong bg-surface-2 px-3 py-2 text-ink">{a.reason}</p>
          {a.status === 'open' ? (
            <p className="t-subhead text-ink-2">Your teacher hasn’t answered yet. You’re told when they do.</p>
          ) : (
            <>
              <p className="t-subhead font-semibold text-ink">{a.status === 'accepted' ? 'Your paper was corrected.' : 'Your result stays as it is.'}</p>
              {a.response && <p className="t-subhead rounded-control border-l-4 border-l-primary bg-surface-2 px-3 py-2 text-ink">{a.response}</p>}
              {a.resolved_at && <p className="t-footnote text-ink-3">Answered {relativeDay(Date.parse(a.resolved_at), now)}</p>}
            </>
          )}
        </div>
      ) : e.can_appeal ? (
        !open ? (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="t-subhead text-ink-2">
              Think a question was marked wrongly? Ask your teacher to look at your paper again, once, until {e.appeal_until ? `${day(e.appeal_until)}, ${schoolClock(Date.parse(e.appeal_until))}` : 'the time is up'}.
            </p>
            <Action variant="outline" onClick={() => setOpen(true)}>
              Ask for a re-check
            </Action>
          </div>
        ) : (
          <form
            className="flex flex-col gap-2.5"
            onSubmit={(ev) => {
              ev.preventDefault();
              if (reason.trim()) ask.mutate(reason.trim());
            }}>
            <label htmlFor="recheck" className="t-subhead text-ink-2">
              Which questions, and why? Your teacher reads this with your paper. You can ask only once.
            </label>
            <textarea
              id="recheck"
              rows={4}
              maxLength={REASON_MAX}
              value={reason}
              onChange={(ev) => setReason(ev.target.value)}
              placeholder="Question 14: I wrote C on the sheet, not B."
              className="t-body w-full rounded-control border border-line bg-surface-2 px-3 py-2.5 text-ink outline-none focus:border-primary"
            />
            {ask.isError && <Notice tone="error" message={describeError(ask.error)} />}
            <div className="flex flex-wrap items-center justify-end gap-2.5">
              <Action variant="outline" onClick={() => setOpen(false)}>
                Cancel
              </Action>
              <Action type="submit" disabled={!reason.trim() || ask.isPending}>
                {ask.isPending ? 'Sending…' : 'Send'}
              </Action>
            </div>
          </form>
        )
      ) : (
        <p className="t-subhead text-ink-2">{e.appeal_until ? `Re-checks could be asked for until ${day(e.appeal_until)}.` : 'No re-check for this paper.'}</p>
      )}
    </Card>
  );
}
