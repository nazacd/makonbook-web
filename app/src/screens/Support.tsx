import { CalendarPlus, Check, Clock, DoorOpen, Hourglass, Languages, LifeBuoy, MessageSquareText, Video } from 'lucide-react';
import { useState } from 'react';
import { Navigate } from 'react-router';

import { ApiError } from '@/api/client';
import type { RequestBooking, YoursCard } from '@/api/coming';
import { describeError } from '@/api/errors';
import { useMe } from '@/api/queries';
import {
  subjectsOf,
  SUBJECT_LABEL,
  useAskSupport,
  useCancelSupportRequest,
  useRateSupport,
  useSupport,
  type SupportRequest,
  type SupportTeacherCard,
  type SupportTopic,
  type SupportView,
} from '@/api/support';
import { EmptyState, ErrorState, Skeleton } from '@/components/States';
import { Face, hoursText, schoolWhen, StarInput, Stars, SubjectPills, TEXTAREA } from '@/components/support/parts';
import { DateLeaf, roomText, sittingWhen, untilText } from '@/components/termExams/parts';
import { Action, Card, Modal, PageHeader, Pill } from '@/components/ui';
import { useNow } from '@/lib/clock';
import { relativeDay } from '@/lib/schedule';
import { useTitle } from '@/lib/title';
import { SupportBookings } from '@/screens/teacher/SupportBookings';
import { SupportPlanner } from '@/screens/teacher/SupportPlanner';

// "/support" (spec 36): support lessons. A student asks a support teacher of
// their branch for help with a topic; the request joins a planned session
// with a seat, or waits for the teacher to plan one. Support teachers get
// their planner here (screens/teacher/SupportPlanner); other teachers what
// they booked for their own students (screens/teacher/SupportBookings).

export function Support() {
  const me = useMe().data;
  if (me?.kind === 'teacher') return me.support ? <SupportPlanner /> : <SupportBookings />;
  return <StudentSupport />;
}

/** "/support-bookings": a teacher's own bookings; anybody else belongs on "/support". */
export function TeacherBookings() {
  return useMe().data?.kind === 'teacher' ? <SupportBookings /> : <Navigate to="/support" replace />;
}

const bookedBy = (r: SupportRequest) => (r as RequestBooking).booked_by ?? null;
/** Those the student asked for themselves: what a teacher booked doesn't use up their requests. */
const askedOpen = (v: SupportView) => v.requests.filter((r) => OPEN.has(r.status) && !bookedBy(r)).length;

const OPEN = new Set(['waiting', 'booked']);

function StudentSupport() {
  useTitle('Support lessons');
  const q = useSupport();
  const [asking, setAsking] = useState<SupportTeacherCard | null>(null);
  const [sent, setSent] = useState<SupportRequest | null>(null);
  const v = q.data;
  return (
    <div className="mx-auto w-full max-w-[1000px]">
      <PageHeader icon={LifeBuoy} title="Support lessons" subtitle="Extra help from a support teacher of your branch: ask for a topic, and they plan a time." />
      {q.isPending ? (
        <div className="flex flex-col gap-3">
          <Skeleton height={96} radius={16} />
          <Skeleton height={220} radius={16} />
        </div>
      ) : q.isError ? (
        q.error instanceof ApiError && q.error.code === 'enrolled_only' ? (
          <Card>
            <EmptyState icon={LifeBuoy} title="For SATMAKON students" message="Support lessons are for students in SATMAKON’s groups." />
          </Card>
        ) : (
          <ErrorState title="Couldn’t load support lessons" message={describeError(q.error)} onRetry={() => void q.refetch()} retrying={q.isFetching} />
        )
      ) : (
        <div className="flex flex-col gap-7">
          {sent && <SentNote r={sent} onClose={() => setSent(null)} />}
          <Requests v={v!} />
          <Teachers v={v!} onAsk={setAsking} />
        </div>
      )}
      {asking && v && (
        <AskModal
          teacher={asking}
          v={v}
          onClose={() => setAsking(null)}
          onSent={(r) => {
            setAsking(null);
            setSent(r);
          }}
        />
      )}
    </div>
  );
}

/** What happened to the request just sent: booked into a session, or waiting. */
function SentNote({ r, onClose }: { r: SupportRequest; onClose: () => void }) {
  const first = r.teacher.name.split(' ')[0];
  return (
    <div role="status" className="rise flex items-start gap-3 rounded-card border border-good/30 bg-good-tint px-4 py-3">
      <Check size={18} className="mt-0.5 shrink-0 text-good" aria-hidden="true" />
      <p className="t-subhead min-w-0 flex-1 text-ink">
        {r.status === 'booked' && r.session
          ? `You’re in: ${r.topic.name} with ${first}, ${sittingWhen(r.session.starts_at, r.session.ends_at)}.`
          : `Sent to ${first}. When they plan a time for ${r.topic.name}, you’ll get a notification.`}
      </p>
      <button type="button" onClick={onClose} className="t-footnote font-semibold text-ink-2 hover:text-ink">
        OK
      </button>
    </div>
  );
}

function Requests({ v }: { v: SupportView }) {
  const now = useNow();
  const open = v.requests.filter((r) => OPEN.has(r.status)).sort((a, b) => (a.session?.starts_at ?? '9').localeCompare(b.session?.starts_at ?? '9') || a.created_at.localeCompare(b.created_at));
  const past = v.requests.filter((r) => !OPEN.has(r.status));
  const [cancelling, setCancelling] = useState<SupportRequest | null>(null);
  return (
    <>
      <section aria-labelledby="mine">
        <div className="mb-2.5 flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="mine" className="t-headline text-ink">
            Your lessons
          </h2>
          <span className="t-footnote text-ink-3">
            {askedOpen(v)} of {v.open_limit} requests open
          </span>
        </div>
        {open.length === 0 ? (
          <Card className="flex items-center gap-4">
            <span className="flex size-11 shrink-0 items-center justify-center rounded-[12px] bg-accent-tint text-primary">
              <LifeBuoy size={22} aria-hidden="true" />
            </span>
            <p className="t-subhead text-ink-2">Stuck on something? Choose a support teacher below and ask for a topic. If they have a session of it planned, you join it at once.</p>
          </Card>
        ) : (
          <ul className="flex flex-col gap-3">
            {open.map((r) => (
              <li key={r.id}>
                <OpenRequest r={r} now={now} onCancel={() => setCancelling(r)} />
              </li>
            ))}
          </ul>
        )}
      </section>
      {past.length > 0 && (
        <section aria-labelledby="past">
          <h2 id="past" className="t-headline mb-2.5 text-ink">
            Before
          </h2>
          <ul className="overflow-hidden rounded-card border border-line bg-surface">
            {past.map((r) => (
              <li key={r.id} className="border-b border-line last:border-b-0">
                <PastRequest r={r} now={now} />
              </li>
            ))}
          </ul>
        </section>
      )}
      {cancelling && <CancelModal r={cancelling} onClose={() => setCancelling(null)} />}
    </>
  );
}

function OpenRequest({ r, now, onCancel }: { r: SupportRequest; now: number; onCancel: () => void }) {
  const s = r.session;
  const first = r.teacher.name.split(' ')[0];
  const on = s && now >= Date.parse(s.starts_at);
  const booker = bookedBy(r);
  return (
    <Card className="flex gap-4">
      {s ? (
        <DateLeaf iso={s.starts_at} />
      ) : (
        <span aria-hidden="true" className="flex size-[52px] shrink-0 items-center justify-center self-start rounded-[12px] border border-line bg-surface-2 text-ink-3">
          <Hourglass size={22} />
        </span>
      )}
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
          <p className="t-headline text-ink">{r.topic.name}</p>
          {s ? on ? <Pill tone="primary">On now</Pill> : <Pill tone="info">{untilText(s.starts_at, now)}</Pill> : <Pill tone="watch">Waiting for a time</Pill>}
        </div>
        <p className="t-footnote mt-0.5 text-ink-2">
          {SUBJECT_LABEL[r.topic.subject]} with {r.teacher.name}
        </p>
        {booker && <p className="t-footnote mt-0.5 font-semibold text-ink">Booked by {booker.name}</p>}
        {s ? (
          <ul className="t-subhead mt-2.5 flex flex-wrap gap-x-5 gap-y-1.5 text-ink">
            <li className="inline-flex items-center gap-1.5">
              <Clock size={15} className="text-ink-3" aria-hidden="true" />
              {sittingWhen(s.starts_at, s.ends_at)}
            </li>
            {s.room && (
              <li className="inline-flex items-center gap-1.5">
                <DoorOpen size={15} className="text-ink-3" aria-hidden="true" />
                {roomText(s.room)}
              </li>
            )}
            {s.meeting_link && (
              <li className="inline-flex items-center gap-1.5">
                <Video size={15} className="text-ink-3" aria-hidden="true" />
                <a href={s.meeting_link} target="_blank" rel="noreferrer" className="font-semibold text-accent hover:underline">
                  Join online
                </a>
              </li>
            )}
          </ul>
        ) : (
          <p className="t-subhead mt-2.5 text-ink-2">
            Asked {relativeDay(Date.parse(r.created_at), now)}. {first} plans a time; you’ll get a notification.
          </p>
        )}
        {s?.note && <p className="t-footnote mt-2.5 border-l-2 border-line-strong pl-2.5 text-ink-2">{s.note}</p>}
        {r.note && (
          <p className="t-footnote mt-2 inline-flex items-start gap-1.5 text-ink-3">
            <MessageSquareText size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
            <span>You wrote: {r.note}</span>
          </p>
        )}
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
          {r.can_cancel ? (
            <button type="button" onClick={onCancel} className="t-footnote font-semibold text-bad hover:underline">
              {booker ? 'I can’t come' : s ? 'Cancel my place' : 'Take back the request'}
            </button>
          ) : (
            s && !on && <span className="t-footnote text-ink-3">Too close to the start to cancel here: tell {first} if you can’t come.</span>
          )}
          {s && r.can_cancel && r.cancel_until && <span className="t-footnote text-ink-3">{booker ? 'You can say so here until' : 'You can cancel here until'} {schoolWhen(r.cancel_until)}.</span>}
        </div>
      </div>
    </Card>
  );
}

const PAST_LABEL: Record<string, { label: string; tone: 'good' | 'bad' | 'neutral' }> = {
  done: { label: 'Had it', tone: 'good' },
  missed: { label: 'Didn’t come', tone: 'bad' },
  cancelled: { label: 'Cancelled', tone: 'neutral' },
};

function PastRequest({ r, now }: { r: SupportRequest; now: number }) {
  const [rating, setRating] = useState(0);
  const [feedback, setFeedback] = useState('');
  const [open, setOpen] = useState(false);
  const rate = useRateSupport();
  const p = PAST_LABEL[r.status] ?? PAST_LABEL.cancelled!;
  const when = r.session ? sittingWhen(r.session.starts_at, r.session.ends_at) : `Asked ${relativeDay(Date.parse(r.created_at), now)}`;
  const booker = bookedBy(r);
  const by = (r as RequestBooking).cancelled_by_who;
  const who = by === 'teacher' && booker ? `by ${booker.name.split(' ')[0]}` : r.cancelled_by === 'student' ? 'by you' : r.cancelled_by === 'teacher' ? `by ${r.teacher.name.split(' ')[0]}` : r.cancelled_by === 'admin' ? 'by the office' : '';
  return (
    <div className="px-4 py-3.5">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
        <span className="min-w-0 flex-1">
          <span className="t-subhead block font-semibold text-ink">{r.topic.name}</span>
          <span className="t-footnote block text-ink-2">
            {r.teacher.name}, {when}
          </span>
          {booker && <span className="t-footnote block text-ink-2">Booked by {booker.name}</span>}
        </span>
        {r.rating != null && <Stars value={r.rating} />}
        <Pill tone={p.tone}>{p.label}</Pill>
        {r.can_rate && !open && (
          <Action variant="outline" className="h-9" onClick={() => setOpen(true)}>
            Rate it
          </Action>
        )}
      </div>
      {r.status === 'cancelled' && (who || r.cancel_reason) && (
        <p className="t-footnote mt-1.5 text-ink-3">
          Cancelled {who}
          {r.cancel_reason ? `: ${r.cancel_reason}` : '.'}
        </p>
      )}
      {r.feedback && <p className="t-footnote mt-1.5 text-ink-2">You wrote: {r.feedback}</p>}
      {open && (
        <form
          className="mt-3 flex flex-col gap-3 rounded-control border border-line bg-surface-2 p-3"
          onSubmit={(e) => {
            e.preventDefault();
            rate.mutate({ id: r.id, rating, feedback: feedback.trim() }, { onSuccess: () => setOpen(false) });
          }}>
          <p className="t-footnote text-ink-2">How was it? Only you and the office see who wrote it; {r.teacher.name.split(' ')[0]} reads it without your name.</p>
          <StarInput value={rating} onChange={setRating} />
          <textarea value={feedback} onChange={(e) => setFeedback(e.target.value)} maxLength={1000} rows={2} placeholder="What helped, or what could be better (optional)" aria-label="What you think" className={TEXTAREA} />
          {rate.isError && <p className="t-footnote text-bad">{describeError(rate.error)}</p>}
          <div className="flex gap-2.5">
            <Action type="submit" disabled={rating === 0 || rate.isPending}>
              {rate.isPending ? 'Sending…' : 'Send'}
            </Action>
            <Action variant="outline" onClick={() => setOpen(false)}>
              Not now
            </Action>
          </div>
        </form>
      )}
    </div>
  );
}

function CancelModal({ r, onClose }: { r: SupportRequest; onClose: () => void }) {
  const cancel = useCancelSupportRequest();
  const [reason, setReason] = useState('');
  const booked = r.status === 'booked' && r.session;
  const booker = bookedBy(r);
  const first = r.teacher.name.split(' ')[0];
  // Everybody who reads the reason.
  const told = booker ? `${first} and ${booker.name.split(' ')[0]}` : first;
  return (
    <Modal
      title={booker ? 'Can’t come?' : booked ? 'Cancel your place?' : 'Take back the request?'}
      subtitle={booked ? `${r.topic.name}, ${sittingWhen(r.session!.starts_at, r.session!.ends_at)}. ${told} ${booker ? 'are' : 'is'} told${booker ? '.' : ', and your seat goes to someone else.'}` : `${r.topic.name} with ${r.teacher.name}.`}
      onClose={onClose}
      width={480}
      footer={
        <>
          <Action variant="outline" onClick={onClose}>
            {booker ? 'I’ll come' : 'Keep it'}
          </Action>
          <Action onClick={() => cancel.mutate({ id: r.id, reason: reason.trim() }, { onSuccess: onClose })} disabled={cancel.isPending}>
            {cancel.isPending ? 'Saving…' : booker ? 'I can’t come' : booked ? 'Cancel my place' : 'Take it back'}
          </Action>
        </>
      }>
      <label htmlFor="cancel-why" className="t-caption text-ink-2">
        Why (optional, {told} {booker ? 'read' : 'reads'} it)
      </label>
      <textarea id="cancel-why" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} rows={2} className={`${TEXTAREA} mt-1.5`} />
      {cancel.isError && <p className="t-footnote mt-2 text-bad">{describeError(cancel.error)}</p>}
    </Modal>
  );
}

function Teachers({ v, onAsk }: { v: SupportView; onAsk: (t: SupportTeacherCard) => void }) {
  return (
    <section aria-labelledby="teachers">
      <h2 id="teachers" className="t-headline mb-2.5 text-ink">
        Support teachers
      </h2>
      {v.teachers.length === 0 ? (
        <Card>
          <EmptyState icon={LifeBuoy} title="No support teachers yet" message="Your branch hasn’t named its support teachers yet. Ask at the office." />
        </Card>
      ) : (
        <ul className="grid gap-3 md:grid-cols-2">
          {v.teachers.map((t) => (
            <li key={t.id} className="flex">
              <TeacherCard t={t} topics={v.topics} onAsk={() => onAsk(t)} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function TeacherCard({ t, topics, onAsk }: { t: SupportTeacherCard; topics: SupportTopic[]; onAsk: () => void }) {
  const [more, setMore] = useState(false);
  const topicName = new Map(topics.map((x) => [x.id, x.name]));
  // The support teacher of one of the student's own teachers: the API puts them first.
  const { yours, yours_with: withWhom = [] } = t as YoursCard;
  // A lesson on a teacher's own words isn't one to ask for.
  const planned = t.sessions.filter((x) => topicName.has(x.topic_id));
  return (
    <Card as="article" className="flex w-full flex-col">
      <div className="flex items-start gap-3">
        <Face id={t.id} name={t.name} photo={t.photo_url} size={52} />
        <div className="min-w-0 flex-1">
          <h3 className="t-headline text-ink">{t.name}</h3>
          {yours && <p className="t-footnote font-semibold text-accent">{withWhom.length > 0 ? `Works with your ${withWhom.length === 1 ? 'teacher' : 'teachers'} ${withWhom.map((p) => p.name).join(' and ')}` : 'Works with your teacher'}</p>}
          {t.headline && <p className="t-footnote text-ink-2">{t.headline}</p>}
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            <SubjectPills subjects={subjectsOf(t.subjects)} />
          </div>
        </div>
      </div>
      {t.bio && (
        <p className={`t-footnote mt-3 text-ink-2 ${more ? '' : 'line-clamp-3'}`}>
          {t.bio}{' '}
          {!more && t.bio.length > 160 && (
            <button type="button" onClick={() => setMore(true)} className="font-semibold text-accent hover:underline">
              More
            </button>
          )}
        </p>
      )}
      <ul className="t-footnote mt-3 flex flex-col gap-1.5 text-ink">
        <li className="flex items-start gap-2">
          <Clock size={14} className="mt-0.5 shrink-0 text-ink-3" aria-hidden="true" />
          {t.hours.length > 0 ? hoursText(t.hours) : <span className="text-ink-3">No hours set yet</span>}
        </li>
        {t.room && (
          <li className="flex items-start gap-2">
            <DoorOpen size={14} className="mt-0.5 shrink-0 text-ink-3" aria-hidden="true" />
            {roomText(t.room)}
          </li>
        )}
        {t.languages && (
          <li className="flex items-start gap-2">
            <Languages size={14} className="mt-0.5 shrink-0 text-ink-3" aria-hidden="true" />
            {t.languages}
          </li>
        )}
      </ul>
      {planned.length > 0 && (
        <div className="mt-3 rounded-control border border-line bg-surface-2 px-3 py-2.5">
          <p className="t-micro text-ink-3">Planned, with seats</p>
          <ul className="t-footnote mt-1.5 flex flex-col gap-1 text-ink">
            {planned.slice(0, 4).map((s) => (
              <li key={s.id} className="flex flex-wrap justify-between gap-x-3">
                <span className="font-semibold">{topicName.get(s.topic_id)}</span>
                <span className="text-ink-2">
                  {sittingWhen(s.starts_at, s.ends_at)}, {s.seats_left === 1 ? '1 seat' : `${s.seats_left} seats`} left
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
      <div className="mt-auto flex flex-wrap items-center justify-between gap-3 pt-4">
        <span className="t-footnote text-ink-3">{t.lessons_done > 0 ? `${t.lessons_done} ${t.lessons_done === 1 ? 'lesson' : 'lessons'} given` : 'New support teacher'}</span>
        <Action icon={CalendarPlus} onClick={onAsk}>
          Ask for help
        </Action>
      </div>
    </Card>
  );
}

function AskModal({ teacher, v, onClose, onSent }: { teacher: SupportTeacherCard; v: SupportView; onClose: () => void; onSent: (r: SupportRequest) => void }) {
  const ask = useAskSupport();
  const subjects = subjectsOf(teacher.subjects);
  const topics = v.topics.filter((x) => subjects.includes(x.subject));
  const asked = new Set(v.requests.filter((r) => OPEN.has(r.status) && r.teacher.id === teacher.id).map((r) => r.topic.id));
  const [topic, setTopic] = useState<number>(() => topics.find((x) => !asked.has(x.id))?.id ?? 0);
  const [note, setNote] = useState('');
  const first = teacher.name.split(' ')[0];
  const join = teacher.sessions.find((s) => s.topic_id === topic && s.seats_left > 0);
  const openCount = askedOpen(v);
  const full = openCount >= v.open_limit;
  return (
    <Modal
      title={`Ask ${first} for help`}
      subtitle={teacher.headline || `${subjects.map((s) => SUBJECT_LABEL[s]).join(' and ')} support`}
      onClose={onClose}
      width={600}
      footer={
        <>
          <Action variant="outline" onClick={onClose}>
            Cancel
          </Action>
          <Action onClick={() => ask.mutate({ teacher_id: teacher.id, topic_id: topic, note: note.trim() }, { onSuccess: onSent })} disabled={!topic || asked.has(topic) || full || ask.isPending}>
            {ask.isPending ? 'Sending…' : join ? 'Take the seat' : 'Send'}
          </Action>
        </>
      }>
      {full && <p className="t-subhead mb-3 rounded-control bg-watch-tint px-3 py-2.5 text-watch">You have {v.open_limit} requests open already. Take one back, or wait until a lesson is over.</p>}
      {topics.length === 0 ? (
        <p className="t-subhead text-ink-2">There are no topics to ask for yet.</p>
      ) : (
        <fieldset>
          <legend className="t-caption mb-2 text-ink-2">What do you need help with?</legend>
          {subjects.map((sub) => {
            const list = topics.filter((x) => x.subject === sub);
            if (list.length === 0) return null;
            return (
              <div key={sub} className="mb-3">
                {subjects.length > 1 && <p className="t-micro mb-1.5 text-ink-3">{SUBJECT_LABEL[sub]}</p>}
                <div className="grid gap-2 sm:grid-cols-2">
                  {list.map((x) => {
                    const on = topic === x.id;
                    const done = asked.has(x.id);
                    return (
                      <label key={x.id} className={`flex cursor-pointer items-start gap-2.5 rounded-control border px-3 py-2.5 transition-colors ${on ? 'border-primary bg-accent-tint' : 'border-line bg-surface hover:border-line-strong'} ${done ? 'cursor-default opacity-55' : ''}`}>
                        <input type="radio" name="topic" value={x.id} checked={on} disabled={done} onChange={() => setTopic(x.id)} className="mt-1 accent-[var(--color-primary)]" />
                        <span className="min-w-0">
                          <span className={`t-subhead block font-semibold ${on ? 'text-accent' : 'text-ink'}`}>{x.name}</span>
                          <span className="t-footnote block text-ink-2">{done ? 'Asked already' : x.description || `${x.minutes} minutes, up to ${x.capacity} students`}</span>
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </fieldset>
      )}
      {topic > 0 && !asked.has(topic) && (
        <p className="t-subhead mb-3 flex items-start gap-2 rounded-control border border-line bg-surface-2 px-3 py-2.5 text-ink">
          {join ? <Check size={17} className="mt-0.5 shrink-0 text-good" aria-hidden="true" /> : <Hourglass size={17} className="mt-0.5 shrink-0 text-ink-3" aria-hidden="true" />}
          {join
            ? `${first} has a session of it planned: ${sittingWhen(join.starts_at, join.ends_at)}. You take a seat at once.`
            : `${first} plans a time inside their hours${teacher.hours.length ? ` (${hoursText(teacher.hours)})` : ''}, and you get a notification.`}
        </p>
      )}
      <label htmlFor="ask-note" className="t-caption text-ink-2">
        What exactly? (optional)
      </label>
      <textarea id="ask-note" value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} rows={3} placeholder="The questions you got wrong, a test and its number, what confuses you…" className={`${TEXTAREA} mt-1.5`} />
      {ask.isError && <p className="t-footnote mt-2 text-bad">{describeError(ask.error)}</p>}
    </Modal>
  );
}
