import { CalendarPlus, ChevronLeft, ChevronRight, Clock, DoorOpen, LifeBuoy, Lock, Video } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router';

import { needsTeacher, PAST_PAGE, useBooking, useBookings, useCancelBooking, useOlderBookings, type Booking } from '@/api/bookings';
import { describeError } from '@/api/errors';
import { useMe } from '@/api/queries';
import { EmptyState, ErrorState, Skeleton } from '@/components/States';
import { BookedNote, ProblemNote } from '@/components/support/booking';
import { BookSheet } from '@/components/support/BookSheet';
import { Face, TEXTAREA } from '@/components/support/parts';
import { DateLeaf, roomText, sittingWhen, untilText } from '@/components/termExams/parts';
import { Action, Card, Modal, PageHeader, Pill } from '@/components/ui';
import { useNow } from '@/lib/clock';
import { useTitle } from '@/lib/title';

// "/support-bookings" (spec 36.7): the support lessons a teacher booked for
// their own students. First what needs them (something changed, or the support
// teacher cancelled), then those to come, then the past with who came. A
// notification opens one of them ("/support-bookings/<id>").

/** Between a support teacher's own lessons and the ones they booked for their students. */
export function SupportTabs({ at }: { at: 'planner' | 'bookings' }) {
  const me = useMe().data;
  // Without a group there are no students to book for.
  const both = !!me?.support && me.groups.length > 0;
  const bookings = useBookings(both);
  if (!both || !bookings.data) return null;
  const needs = bookings.data.coming.filter(needsTeacher).length;
  const tab = (to: string, label: string, on: boolean, count = 0) => (
    <Link to={to} aria-current={on ? 'page' : undefined} className={`inline-flex h-10 items-center gap-1.5 border-b-2 px-1 text-[15px] font-semibold ${on ? 'border-primary text-ink' : 'border-transparent text-ink-2 hover:text-ink'}`}>
      {label}
      {count > 0 && <span className="tabular rounded-full bg-watch-tint px-2 text-[12px] font-bold leading-5 text-watch">{count}</span>}
    </Link>
  );
  return (
    <nav aria-label="Support lessons" className="mb-5 flex gap-5 border-b border-line">
      {tab('/support', 'Lessons you give', at === 'planner')}
      {tab('/support-bookings', 'My bookings', at === 'bookings', needs)}
    </nav>
  );
}

export function SupportBookings() {
  useTitle('Support lessons');
  const { id } = useParams();
  const q = useBookings();
  const now = useNow();
  const [booking, setBooking] = useState(false);
  const [done, setDone] = useState<{ b: Booking; what: 'booked' | 'changed' | 'cancelled' } | null>(null);
  const v = q.data;
  // The past in pages; the first comes with the rest.
  const [turned, setTurned] = useState(0);
  const pages = Math.max(1, Math.ceil((v?.past_total ?? 0) / PAST_PAGE));
  const page = Math.min(turned, pages - 1);
  const older = useOlderBookings(page);
  const past = page > 0 ? (older.data?.past ?? []) : (v?.past ?? []);
  const listed = !!v && [...v.coming, ...past].some((b) => b.id === id);
  const single = useBooking(id ?? '', !!id && !!v && !listed);
  const canBook = !!v && v.why_not !== 'no_support_teacher' && v.why_not !== 'support_off';
  const needs = v?.coming.filter(needsTeacher) ?? [];
  const coming = v?.coming.filter((b) => !needsTeacher(b)) ?? [];
  const list = (items: Booking[]) => (
    <ul className="flex flex-col gap-3">
      {items.map((b) => (
        <li key={b.id}>
          <BookingCard b={b} now={now} open={b.id === id} onDone={(x, what) => setDone({ b: x, what })} />
        </li>
      ))}
    </ul>
  );
  return (
    <div className="mx-auto w-full max-w-[1000px]">
      <PageHeader
        icon={LifeBuoy}
        title="Support lessons"
        subtitle={v?.support_teacher ? `Extra help for your students with ${v.support_teacher.name}${v.support_teacher.room ? `, ${roomText(v.support_teacher.room)}` : ''}.` : v ? 'Extra help for your students with your support teacher.' : undefined}
        actions={
          canBook && (
            <Action icon={CalendarPlus} onClick={() => setBooking(true)}>
              Book support
            </Action>
          )
        }
      />
      <SupportTabs at="bookings" />
      {q.isPending ? (
        <div className="flex flex-col gap-3">
          <Skeleton height={140} radius={16} />
          <Skeleton height={140} radius={16} />
        </div>
      ) : q.isError ? (
        <ErrorState title="Couldn’t load your bookings" message={describeError(q.error)} onRetry={() => void q.refetch()} retrying={q.isFetching} />
      ) : !v ? (
        <Card>
          <EmptyState icon={LifeBuoy} title="For support teachers" message="The office chooses the support teachers. Ask them if you should be one." />
        </Card>
      ) : (
        <div className="flex flex-col gap-7">
          {done && (
            <div className="-mb-7">
              <BookedNote b={done.b} what={done.what} onClose={() => setDone(null)} />
            </div>
          )}
          {!canBook && <p className="t-subhead rounded-card border border-line bg-surface px-4 py-3 text-ink-2">{v.message}</p>}
          {id && !listed && single.data && (
            <section aria-label="The booking you opened">{list([single.data])}</section>
          )}
          {id && !listed && single.isError && <p className="t-subhead rounded-card border border-line bg-surface px-4 py-3 text-ink-2">That booking isn’t here any more.</p>}
          {needs.length > 0 && (
            <section aria-labelledby="bk-needs">
              <h2 id="bk-needs" className="t-headline mb-2.5 text-ink">
                Needs another time
              </h2>
              {list(needs)}
            </section>
          )}
          <section aria-labelledby="bk-coming">
            <h2 id="bk-coming" className="t-headline mb-2.5 text-ink">
              Coming
            </h2>
            {coming.length > 0 ? (
              list(coming)
            ) : (
              <Card>
                <p className="t-subhead text-ink-2">{canBook ? 'Nothing booked. Choose the students who need extra help, a free time and a topic: they are told at once.' : 'Nothing booked.'}</p>
              </Card>
            )}
          </section>
          {v.past_total > 0 && (
            <section aria-labelledby="bk-past">
              <h2 id="bk-past" className="t-headline mb-2.5 text-ink">
                Before
              </h2>
              {page > 0 && older.isPending ? <Skeleton height={140} radius={16} /> : page > 0 && older.isError ? <ErrorState title="Couldn’t load these" message={describeError(older.error)} onRetry={() => void older.refetch()} retrying={older.isFetching} /> : list(past)}
              {pages > 1 && (
                <div className="mt-3 flex items-center justify-center gap-3">
                  <button type="button" aria-label="Newer lessons" disabled={page === 0} onClick={() => setTurned(page - 1)} className="flex size-9 items-center justify-center rounded-chip border border-line text-ink-2 disabled:opacity-35">
                    <ChevronLeft size={17} aria-hidden="true" />
                  </button>
                  <span className="t-footnote tabular text-ink-2">
                    {page + 1} of {pages}
                  </span>
                  <button type="button" aria-label="Older lessons" disabled={page >= pages - 1} onClick={() => setTurned(page + 1)} className="flex size-9 items-center justify-center rounded-chip border border-line text-ink-2 disabled:opacity-35">
                    <ChevronRight size={17} aria-hidden="true" />
                  </button>
                </div>
              )}
            </section>
          )}
        </div>
      )}
      {booking && (
        <BookSheet
          onClose={() => setBooking(false)}
          onDone={(b) => {
            setBooking(false);
            setDone({ b, what: 'booked' });
          }}
        />
      )}
    </div>
  );
}

const CAME: Record<string, { label: string; tone: 'good' | 'bad' | 'neutral' }> = {
  done: { label: 'Came', tone: 'good' },
  missed: { label: 'Didn’t come', tone: 'bad' },
  booked: { label: 'Not marked yet', tone: 'neutral' },
};

function BookingCard({ b, now, open, onDone }: { b: Booking; now: number; open: boolean; onDone: (b: Booking, what: 'changed' | 'cancelled') => void }) {
  const [changing, setChanging] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const first = b.support_teacher.name.split(' ')[0];
  const over = b.status === 'held';
  const on = b.status === 'booked' && now >= Date.parse(b.starts_at) && now < Date.parse(b.ends_at);
  const gone = b.status === 'cancelled';
  const who = { student: 'Nobody is left in it: your students can’t come', support_teacher: `${first} cancelled it`, teacher: 'You cancelled it', office: 'The office cancelled it' }[b.cancelled_by ?? 'office'];
  // Opened from a notification: shown at once, with a ring.
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (open) box.current?.scrollIntoView({ block: 'center' });
  }, [open]);
  return (
    <div ref={box} className={open ? 'rounded-card ring-2 ring-primary' : ''}>
      <Card className="flex gap-4">
        <DateLeaf iso={b.starts_at} tone={over || gone ? 'muted' : 'primary'} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
            <p className="t-headline text-ink">{b.topic.name}</p>
            {gone ? <Pill>Cancelled</Pill> : over ? <Pill tone="good">Held</Pill> : on ? <Pill tone="primary">On now</Pill> : <Pill tone="info">{untilText(b.starts_at, now)}</Pill>}
          </div>
          <ul className="t-subhead mt-1.5 flex flex-wrap gap-x-5 gap-y-1 text-ink">
            <li className="inline-flex items-center gap-1.5">
              <Clock size={15} className="text-ink-3" aria-hidden="true" />
              {sittingWhen(b.starts_at, b.ends_at)}
            </li>
            {b.room && (
              <li className="inline-flex items-center gap-1.5">
                <DoorOpen size={15} className="text-ink-3" aria-hidden="true" />
                {roomText(b.room)}
              </li>
            )}
            {b.meeting_link && (
              <li className="inline-flex items-center gap-1.5">
                <Video size={15} className="text-ink-3" aria-hidden="true" />
                <a href={b.meeting_link} target="_blank" rel="noreferrer" className="font-semibold text-accent hover:underline">
                  Online
                </a>
              </li>
            )}
            <li className="inline-flex items-center gap-1.5">
              <LifeBuoy size={15} className="text-ink-3" aria-hidden="true" />
              {b.support_teacher.name}
            </li>
          </ul>
          {gone && (
            <p className="t-subhead mt-2.5 text-ink-2">
              {who}
              {b.cancel_reason ? `: ${b.cancel_reason}` : '.'}
            </p>
          )}
          {b.problem && b.status === 'booked' && <ProblemNote problem={b.problem} />}
          <ul className="mt-3 flex flex-col divide-y divide-line rounded-control border border-line">
            {b.students.map((s) => {
              const out = s.status === 'cancelled' && !gone;
              return (
                <li key={s.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2">
                  <Face id={s.id} name={s.name} size={28} kind="student" />
                  <span className="min-w-0 flex-1">
                    <span className={`t-subhead block font-semibold ${out ? 'text-ink-2' : 'text-ink'}`}>{s.name}</span>
                    {out && s.cancel_reason && <span className="t-footnote block text-ink-2">{s.cancel_reason}</span>}
                  </span>
                  {out ? <Pill>{s.cancelled_by !== 'student' ? 'Taken out' : over ? 'Couldn’t come' : 'Can’t come'}</Pill> : over && <Pill tone={CAME[s.status]?.tone}>{CAME[s.status]?.label ?? s.status}</Pill>}
                </li>
              );
            })}
          </ul>
          {b.others > 0 && <p className="t-footnote mt-2 text-ink-3">{b.others === 1 ? 'One more student is' : `${b.others} more students are`} in this lesson.</p>}
          {b.session_note && (
            <p className="t-footnote mt-2 text-ink-2">
              {first} wrote to the students: {b.session_note}
            </p>
          )}
          {b.note && (
            <p className="t-footnote mt-2 flex items-start gap-1.5 text-ink-3">
              <Lock size={13} className="mt-0.5 shrink-0" aria-hidden="true" />
              <span>
                For {first} only: {b.note}
              </span>
            </p>
          )}
          {(b.can_change || b.can_cancel) && (
            <div className="mt-3 flex flex-wrap items-center gap-2.5">
              {b.can_change && (
                <Action variant={needsTeacher(b) ? 'primary' : 'outline'} onClick={() => setChanging(true)}>
                  {gone ? 'Choose another time' : b.problem?.sure ? 'Move it' : 'Change'}
                </Action>
              )}
              {b.can_cancel && (
                <button type="button" onClick={() => setCancelling(true)} className="t-footnote px-2 font-semibold text-bad hover:underline">
                  Cancel it
                </button>
              )}
            </div>
          )}
        </div>
      </Card>
      {changing && (
        <BookSheet
          booking={b}
          onClose={() => setChanging(false)}
          onDone={(x) => {
            setChanging(false);
            onDone(x, 'changed');
          }}
        />
      )}
      {cancelling && (
        <CancelBooking
          b={b}
          onClose={() => setCancelling(false)}
          onDone={(x) => {
            setCancelling(false);
            onDone(x, 'cancelled');
          }}
        />
      )}
    </div>
  );
}

function CancelBooking({ b, onClose, onDone }: { b: Booking; onClose: () => void; onDone: (b: Booking) => void }) {
  const cancel = useCancelBooking();
  const [reason, setReason] = useState('');
  const sending = useRef(false);
  const first = b.support_teacher.name.split(' ')[0];
  const send = () => {
    if (sending.current) return;
    sending.current = true;
    cancel.mutate({ id: b.id, reason: reason.trim() }, { onSuccess: onDone, onSettled: () => (sending.current = false) });
  };
  return (
    <Modal
      title="Cancel this booking?"
      subtitle={`${b.topic.name}, ${sittingWhen(b.starts_at, b.ends_at)}.${b.others > 0 ? ' The other students’ lesson goes on.' : ''}`}
      onClose={onClose}
      width={480}
      footer={
        <>
          <Action variant="outline" onClick={onClose}>
            Keep it
          </Action>
          <Action onClick={send} disabled={reason.trim() === '' || cancel.isPending}>
            {cancel.isPending ? 'Cancelling…' : 'Cancel the booking'}
          </Action>
        </>
      }>
      <label htmlFor="bk-cancel" className="t-caption text-ink-2">
        Why (your students and {first} read it)
      </label>
      <textarea id="bk-cancel" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} rows={2} className={`${TEXTAREA} mt-1.5`} />
      {cancel.isError && <p className="t-footnote mt-2 text-bad">{describeError(cancel.error)}</p>}
    </Modal>
  );
}
