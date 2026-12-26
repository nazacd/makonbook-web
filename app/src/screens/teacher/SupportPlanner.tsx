import { CalendarClock, CalendarPlus, Check, Clock, DoorOpen, LifeBuoy, Lock, Plus, Smartphone, Trash2, Users, Video } from 'lucide-react';
import { useMemo, useRef, useState } from 'react';

import { useMoveSession, useMoveTimes, type BookingSlot } from '@/api/bookings';
import { ApiError } from '@/api/client';
import { describeError } from '@/api/errors';
import {
  bookingsOf,
  needsTime,
  subjectsOf,
  SUBJECT_LABEL,
  useCancelSession,
  useChangeSession,
  useCloseSession,
  usePlanner,
  usePlanSession,
  useSaveSupportHours,
  useSaveSupportProfile,
  useSetMissed,
  useTurnDown,
  WEEKDAYS,
  WEEKDAYS_SHORT,
  type SupportPlanner as Planner,
  type SupportSession,
  type SupportSessionStudent,
  type SupportTopic,
  type SupportWaiting,
  type SupportWindow,
} from '@/api/support';
import { useHomeworkMarking } from '@/api/homework';
import { EmptyState, ErrorState, Skeleton } from '@/components/States';
import { Clashes, clashesOf, inView, Maybes, ProblemNote, Refused } from '@/components/support/booking';
import { suits, TimeWeek } from '@/components/support/TimeWeek';
import { Face, Field, fitsHours, fromSchool, hoursText, INPUT, schoolWhen, startsIn, Stars, SubjectPills, TEXTAREA, TIME_INPUT, Toggle, weekdayOf } from '@/components/support/parts';
import { DateLeaf, roomText, sittingWhen, untilText } from '@/components/termExams/parts';
import { Action, Card, Modal, PageHeader, Pill, Segmented, SelectMenu } from '@/components/ui';
import { useNow } from '@/lib/clock';
import { addDays, formatDate, relativeDay, schoolDate } from '@/lib/schedule';
import { useTitle } from '@/lib/title';
import { SupportTabs } from '@/screens/teacher/SupportBookings';

// The support teacher's planner (spec 36.4): who is waiting for which topic,
// the sessions planned with their students, the past ones, and their card
// (the weekly hours students see, what they read, the ratings without
// names). The API checks every rule: sessions inside the hours and not over
// another, a student busy elsewhere keeps waiting, missed marks until a week
// after the end.

type Tab = 'lessons' | 'past' | 'card';
const WEEK_MS = 7 * 86_400_000;

export function SupportPlanner() {
  useTitle('Support lessons');
  const q = usePlanner();
  const marking = useHomeworkMarking();
  const [tab, setTab] = useState<Tab>('lessons');
  const [planning, setPlanning] = useState<SupportTopic | 'any' | null>(null);
  const [planned, setPlanned] = useState<{ joined: number; clashed: number } | null>(null);
  if (q.isPending)
    return (
      <div className="mx-auto w-full max-w-[1000px]">
        <PageHeader icon={LifeBuoy} title="Support lessons" />
        <div className="flex flex-col gap-3">
          <Skeleton height={120} radius={16} />
          <Skeleton height={220} radius={16} />
        </div>
      </div>
    );
  if (q.isError)
    return (
      <div className="mx-auto w-full max-w-[1000px]">
        <PageHeader icon={LifeBuoy} title="Support lessons" />
        {q.error instanceof ApiError && q.error.code === 'not_support_teacher' ? (
          <Card>
            <EmptyState icon={LifeBuoy} title="For support teachers" message="The office chooses the support teachers. Ask them if you should be one." />
          </Card>
        ) : (
          <ErrorState title="Couldn’t load your planner" message={describeError(q.error)} onRetry={() => void q.refetch()} retrying={q.isFetching} />
        )}
      </div>
    );
  const p = q.data;
  const waiting = p.waiting.reduce((n, w) => n + w.requests.length, 0);
  return (
    <div className="mx-auto w-full max-w-[1000px]">
      <PageHeader
        icon={LifeBuoy}
        title="Support lessons"
        subtitle={`Students of ${p.profile.office.name} ask you for help with a topic. Plan a time, and the ones waiting join it.`}
        actions={
          p.topics.length > 0 && (
            <Action icon={CalendarPlus} onClick={() => setPlanning('any')}>
              Plan a session
            </Action>
          )
        }
      />
      <SupportTabs at="planner" />
      {marking && (
        <p className="t-subhead mb-4 flex items-start gap-2 text-ink-2">
          <Smartphone size={16} className="mt-0.5 shrink-0" aria-hidden="true" /> You mark students’ homework in the SATMAKON phone app, not here.
        </p>
      )}
      {!p.profile.active && (
        <p role="status" className="t-subhead mb-4 rounded-card border border-watch/30 bg-watch-tint px-4 py-3 text-watch">
          The office has turned your support lessons off for now: students don’t find you. What is planned stays planned.
        </p>
      )}
      {planned && (
        <div role="status" className="rise mb-4 flex items-start gap-3 rounded-card border border-good/30 bg-good-tint px-4 py-3">
          <Check size={18} className="mt-0.5 shrink-0 text-good" aria-hidden="true" />
          <p className="t-subhead min-w-0 flex-1 text-ink">
            Planned.{' '}
            {planned.joined === 0 ? 'Nobody was waiting for it yet: new requests join it.' : `${planned.joined === 1 ? 'One student' : `${planned.joined} students`} joined and ${planned.joined === 1 ? 'was' : 'were'} told.`}
            {planned.clashed > 0 && ` ${planned.clashed === 1 ? 'One student is' : `${planned.clashed} students are`} busy then and ${planned.clashed === 1 ? 'keeps' : 'keep'} waiting.`}
          </p>
          <button type="button" onClick={() => setPlanned(null)} className="t-footnote font-semibold text-ink-2 hover:text-ink">
            OK
          </button>
        </div>
      )}
      <div className="mb-5 overflow-x-auto no-scrollbar">
        <Segmented<Tab>
          label="Show"
          value={tab}
          onChange={setTab}
          options={[
            { value: 'lessons', label: 'Lessons', count: waiting + p.sessions.length },
            { value: 'past', label: 'Past', count: p.history.length },
            { value: 'card', label: 'Your card' },
          ]}
        />
      </div>
      {tab === 'lessons' && <Lessons p={p} onPlan={setPlanning} />}
      {tab === 'past' && <Past p={p} />}
      {tab === 'card' && <YourCard p={p} />}
      {planning && (
        <PlanModal
          p={p}
          topic={planning === 'any' ? undefined : planning}
          onClose={() => setPlanning(null)}
          onPlanned={(r) => {
            setPlanning(null);
            setPlanned(r);
            setTab('lessons');
          }}
        />
      )}
    </div>
  );
}

// Lessons: waiting, then planned ----------------------------------------------

function Lessons({ p, onPlan }: { p: Planner; onPlan: (t: SupportTopic) => void }) {
  const now = useNow();
  const toMove = p.sessions.filter(needsTime);
  const planned = p.sessions.filter((s) => !needsTime(s));
  return (
    <div className="flex flex-col gap-7">
      {toMove.length > 0 && (
        <section aria-labelledby="to-move">
          <h2 id="to-move" className="t-headline mb-2.5 text-ink">
            Needs another time
          </h2>
          <ul className="flex flex-col gap-3">
            {toMove.map((s) => (
              <li key={s.id}>
                <PlannedSession s={s} now={now} />
              </li>
            ))}
          </ul>
        </section>
      )}
      <section aria-labelledby="waiting">
        <h2 id="waiting" className="t-headline mb-2.5 text-ink">
          Waiting for a time
        </h2>
        {p.waiting.length === 0 ? (
          <Card>
            <p className="t-subhead text-ink-2">Nobody is waiting. When a student asks you for a topic, it shows here and you get a notification.</p>
          </Card>
        ) : (
          <ul className="flex flex-col gap-3">
            {p.waiting.map((w) => (
              <li key={w.topic.id}>
                <WaitingTopic w={w} now={now} onPlan={() => onPlan(w.topic)} />
              </li>
            ))}
          </ul>
        )}
      </section>
      <section aria-labelledby="planned">
        <h2 id="planned" className="t-headline mb-2.5 text-ink">
          Planned
        </h2>
        {planned.length === 0 ? (
          <Card>
            <p className="t-subhead text-ink-2">{toMove.length > 0 ? 'No other sessions planned.' : 'No sessions planned.'} Plan one for a topic students are waiting for, or one they can join.</p>
          </Card>
        ) : (
          <ul className="flex flex-col gap-3">
            {planned.map((s) => (
              <li key={s.id}>
                <PlannedSession s={s} now={now} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function WaitingTopic({ w, now, onPlan }: { w: SupportWaiting; now: number; onPlan: () => void }) {
  const [turning, setTurning] = useState<{ id: string; name: string } | null>(null);
  return (
    <Card>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="t-headline text-ink">{w.topic.name}</p>
          <p className="t-footnote mt-0.5 text-ink-2">
            {SUBJECT_LABEL[w.topic.subject]}, {w.requests.length === 1 ? 'one student' : `${w.requests.length} students`} waiting, usually {w.topic.minutes} minutes for up to {w.topic.capacity}
          </p>
        </div>
        <Action icon={CalendarPlus} onClick={onPlan}>
          Plan a time
        </Action>
      </div>
      <ul className="mt-3 flex flex-col divide-y divide-line border-t border-line">
        {w.requests.map((r) => (
          <li key={r.id} className="flex items-start gap-3 py-2.5">
            <Face id={r.student.id} name={r.student.name} size={34} kind="student" />
            <div className="min-w-0 flex-1">
              <p className="t-subhead font-semibold text-ink">{r.student.name}</p>
              {r.note && <p className="t-footnote text-ink-2">{r.note}</p>}
              <p className="t-caption mt-0.5 text-ink-3">Asked {relativeDay(Date.parse(r.created_at), now)}</p>
            </div>
            <button type="button" onClick={() => setTurning({ id: r.id, name: r.student.name })} className="t-footnote shrink-0 font-semibold text-ink-2 hover:text-bad">
              Turn down
            </button>
          </li>
        ))}
      </ul>
      {turning && <ReasonModal title={`Turn down ${turning.name.split(' ')[0]}’s request?`} subtitle={`${w.topic.name}. They are told, with your reason.`} action="Turn down" id={turning.id} kind="request" onClose={() => setTurning(null)} />}
    </Card>
  );
}

function sessionPill(s: SupportSession, now: number) {
  if (now >= Date.parse(s.ends_at)) return <Pill tone="watch">Over, to close</Pill>;
  if (now >= Date.parse(s.starts_at)) return <Pill tone="primary">On now</Pill>;
  return <Pill tone="info">{untilText(s.starts_at, now)}</Pill>;
}

function PlannedSession({ s, now }: { s: SupportSession; now: number }) {
  const started = now >= Date.parse(s.starts_at);
  const [changing, setChanging] = useState(false);
  const [moving, setMoving] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const bookings = bookingsOf(s);
  // What surely changed before what only may be.
  const problem = (bookings.find((b) => b.problem?.sure) ?? bookings.find((b) => b.problem))?.problem;
  // Who came how, said per student only when it differs.
  const mixed = bookings.length > 0 && new Set(s.students.filter((x) => x.status !== 'cancelled').map((x) => bookerOf(x)?.id ?? 0)).size > 1;
  const teachers = [...new Set(bookings.map((b) => b.teacher.name))].join(' and ');
  const canMove = !started && 'bookings' in s;
  const [removing, setRemoving] = useState<SupportSessionStudent | null>(null);
  const close = useCloseSession();
  const booked = s.students.filter((x) => x.status !== 'cancelled');
  return (
    <Card className="flex gap-4">
      <DateLeaf iso={s.starts_at} />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
          <p className="t-headline text-ink">{s.topic.name}</p>
          {sessionPill(s, now)}
        </div>
        <ul className="t-subhead mt-2 flex flex-wrap gap-x-5 gap-y-1.5 text-ink">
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
                Online
              </a>
            </li>
          )}
          <li className="inline-flex items-center gap-1.5">
            <Users size={15} className="text-ink-3" aria-hidden="true" />
            {s.taken} of {s.capacity} seats{s.open ? '' : ', closed to new requests'}
          </li>
        </ul>
        {problem && !started && (
          <ProblemNote problem={problem}>
            <Action className="mt-2.5" variant={problem.sure ? 'primary' : 'outline'} icon={CalendarClock} onClick={() => setMoving(true)}>
              Move it
            </Action>
          </ProblemNote>
        )}
        {s.note && <p className="t-footnote mt-2 border-l-2 border-line-strong pl-2.5 text-ink-2">{s.note}</p>}
        <BookingNotes list={bookings} />
        {booked.length > 0 ? (
          <ul className="mt-3 flex flex-col divide-y divide-line rounded-control border border-line">
            {booked.map((st) => (
              <li key={st.request_id} className="flex flex-wrap items-center gap-x-3 gap-y-1.5 px-3 py-2">
                <Face id={st.student.id} name={st.student.name} size={30} kind="student" />
                <span className="min-w-0 flex-1">
                  <span className="t-subhead block font-semibold text-ink">{st.student.name}</span>
                  {mixed && <span className="t-footnote block text-ink-3">{bookerOf(st) ? `Booked by ${bookerOf(st)!.name}` : 'Asked for it'}</span>}
                  {st.note && <span className="t-footnote block text-ink-2">{st.note}</span>}
                </span>
                {started ? (
                  <MissedToggle st={st} />
                ) : (
                  <button type="button" onClick={() => setRemoving(st)} className="t-footnote font-semibold text-ink-2 hover:text-bad">
                    Take out
                  </button>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p className="t-footnote mt-3 text-ink-3">{s.open ? 'Nobody yet: students asking for this topic join it.' : 'Nobody in it.'}</p>
        )}
        <div className="mt-3 flex flex-wrap items-center gap-2.5">
          {started ? (
            <>
              <Action onClick={() => close.mutate(s.id)} disabled={close.isPending}>
                {close.isPending ? 'Closing…' : 'Close the session'}
              </Action>
              <span className="t-footnote text-ink-3">Mark who didn’t come: everyone else had the lesson. A session nobody closes closes itself a day after it ends.</span>
            </>
          ) : (
            <>
              {canMove && !problem && (
                <Action variant="outline" icon={CalendarClock} onClick={() => setMoving(true)}>
                  Move
                </Action>
              )}
              <Action variant="outline" onClick={() => setChanging(true)}>
                {canMove ? 'Room and note' : 'Change'}
              </Action>
              <button type="button" onClick={() => setCancelling(true)} className="t-footnote px-2 font-semibold text-bad hover:underline">
                Cancel the session
              </button>
            </>
          )}
        </div>
        {close.isError && <p className="t-footnote mt-2 text-bad">{describeError(close.error)}</p>}
      </div>
      {moving && <MoveModal s={s} onClose={() => setMoving(false)} />}
      {changing && <ChangeModal s={s} onClose={() => setChanging(false)} />}
      {cancelling && (
        <ReasonModal
          title="Cancel this session?"
          subtitle={`${s.topic.name}, ${sittingWhen(s.starts_at, s.ends_at)}. ${bookings.length ? `Everybody is told, and ${teachers} can choose another time.${booked.some((x) => !bookerOf(x)) ? ' Those who asked you themselves wait for a new time.' : ''}` : booked.length ? 'Its students are told and wait for a new time.' : ''}`}
          needed={bookings.length > 0}
          action="Cancel the session"
          id={s.id}
          kind="session"
          onClose={() => setCancelling(false)}
        />
      )}
      {removing && (
        <ReasonModal
          title={`Take ${removing.student.name.split(' ')[0]} out?`}
          subtitle={`${s.topic.name}, ${sittingWhen(s.starts_at, s.ends_at)}. ${bookerOf(removing) ? `They and ${bookerOf(removing)!.name} are told, with your reason.` : 'Their request is closed and they are told, with your reason.'}`}
          needed={!!bookerOf(removing)}
          action="Take out"
          id={removing.request_id}
          kind="request"
          onClose={() => setRemoving(null)}
        />
      )}
    </Card>
  );
}

const bookerOf = (st: SupportSessionStudent) => st.booked_by ?? null;

/** What each teacher who booked wrote; students never see it. */
function BookingNotes({ list }: { list: ReturnType<typeof bookingsOf> }) {
  if (list.length === 0) return null;
  return (
    <ul className="mt-2.5 flex flex-col gap-1.5">
      {list.map((b) => (
        <li key={b.id} className="t-subhead text-ink">
          <b className="font-semibold">Booked by {b.teacher.name}</b>
          {b.note && (
            <span className="mt-0.5 flex items-start gap-1.5 text-ink-2">
              <Lock size={14} className="mt-[3px] shrink-0 text-ink-3" aria-hidden="true" />
              <span>For you only: {b.note}</span>
            </span>
          )}
        </li>
      ))}
    </ul>
  );
}

/** Another time for the whole lesson, in one step: everybody in it moves and is told. */
function MoveModal({ s, onClose }: { s: SupportSession; onClose: () => void }) {
  const now = useNow();
  const times = useMoveTimes(s.id);
  const move = useMoveSession(s.id);
  const sending = useRef(false);
  const [picked, setPicked] = useState<BookingSlot | null | undefined>(undefined);
  const slots = [...(times.data?.slots ?? [])].filter((x) => x.starts_at !== s.starts_at).sort((a, b) => a.starts_at.localeCompare(b.starts_at));
  const nobody: ReadonlySet<number> = new Set();
  const slot = picked === undefined ? slots.find((x) => suits(x, nobody)) : picked;
  const clashes = slot ? clashesOf(slot, times.data?.students ?? [], nobody) : [];
  const choose = (x: BookingSlot) => {
    setPicked(x);
    move.reset();
  };
  const send = () => {
    if (!slot || sending.current) return;
    sending.current = true;
    move.mutate(slot.starts_at, {
      onSuccess: onClose,
      onError: (e) => {
        if (e instanceof ApiError && e.code === 'support_slot_taken') setPicked(null);
      },
      onSettled: () => (sending.current = false),
    });
  };
  return (
    <Modal
      title="Move the lesson"
      subtitle={`${s.topic.name}, now ${sittingWhen(s.starts_at, s.ends_at)}. Everybody in it is told.`}
      onClose={onClose}
      width={620}
      footer={
        <>
          <p className="t-footnote min-w-0 flex-1 basis-40 self-center text-ink-2" aria-live="polite">
            {slot ? sittingWhen(slot.starts_at, slot.ends_at) : 'Choose a time.'}
          </p>
          <Action onClick={send} disabled={!slot || clashes.length > 0 || move.isPending}>
            {move.isPending ? 'Moving…' : 'Move it'}
          </Action>
        </>
      }>
      {times.isPending ? (
        <Skeleton height={260} radius={12} />
      ) : times.isError ? (
        <ErrorState title="Couldn’t load the free times" message={describeError(times.error)} onRetry={() => void times.refetch()} retrying={times.isFetching} />
      ) : slots.length === 0 ? (
        <p className="t-subhead text-ink-2">You have no free time in your hours in the next two weeks. Add hours under Your card, or cancel the lesson.</p>
      ) : (
        <TimeWeek slots={slots} chosen={nobody} value={slot?.starts_at ?? null} now={now} onChange={(at) => choose(slots.find((x) => x.starts_at === at)!)} />
      )}
      {clashes.length > 0 && (
        <div className="mt-3" role="status" ref={inView}>
          <Clashes list={clashes} />
        </div>
      )}
      {slot && clashes.length === 0 && <Maybes slot={slot} students={times.data?.students ?? []} ids={nobody} />}
      {move.isError && (
        <div className="mt-3" ref={inView}>
          <Refused error={move.error} onTake={choose} />
        </div>
      )}
    </Modal>
  );
}

function MissedToggle({ st }: { st: SupportSessionStudent }) {
  const set = useSetMissed();
  const missed = st.status === 'missed';
  return (
    <button
      type="button"
      role="switch"
      aria-checked={missed}
      aria-label={`${st.student.name} didn’t come`}
      disabled={set.isPending}
      onClick={() => set.mutate({ id: st.request_id, missed: !missed })}
      title={set.isError ? describeError(set.error) : undefined}
      className={`inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-[12.5px] font-semibold transition-colors ${missed ? 'border-bad/30 bg-bad-tint text-bad' : 'border-line bg-surface-2 text-ink-2 hover:text-ink'} disabled:opacity-60`}>
      {missed ? 'Didn’t come' : 'Came'}
    </button>
  );
}

function ReasonModal({ title, subtitle, action, id, kind, needed = false, onClose }: { title: string; subtitle: string; action: string; id: string; kind: 'session' | 'request'; /** Without a reason it can't go: a teacher booked it. */ needed?: boolean; onClose: () => void }) {
  const cancelSession = useCancelSession();
  const turnDown = useTurnDown();
  const m = kind === 'session' ? cancelSession : turnDown;
  const [reason, setReason] = useState('');
  return (
    <Modal
      title={title}
      subtitle={subtitle}
      onClose={onClose}
      width={480}
      footer={
        <>
          <Action variant="outline" onClick={onClose}>
            Back
          </Action>
          <Action onClick={() => m.mutate({ id, reason: reason.trim() }, { onSuccess: onClose })} disabled={m.isPending || (needed && reason.trim() === '')}>
            {m.isPending ? 'Saving…' : action}
          </Action>
        </>
      }>
      <label htmlFor="why" className="t-caption text-ink-2">
        Why (they read it)
      </label>
      <textarea id="why" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} rows={2} className={`${TEXTAREA} mt-1.5`} />
      {m.isError && <p className="t-footnote mt-2 text-bad">{describeError(m.error)}</p>}
    </Modal>
  );
}

function ChangeModal({ s, onClose }: { s: SupportSession; onClose: () => void }) {
  const change = useChangeSession();
  const [capacity, setCapacity] = useState(s.capacity);
  const [room, setRoom] = useState(s.room);
  const [link, setLink] = useState(s.meeting_link);
  const [note, setNote] = useState(s.note);
  const [open, setOpen] = useState(s.open);
  const tooFew = capacity < s.taken;
  return (
    <Modal
      title="Change the session"
      subtitle={`${s.topic.name}, ${sittingWhen(s.starts_at, s.ends_at)}. Its students are told when the room, the link or the note changes.`}
      onClose={onClose}
      footer={
        <>
          <Action variant="outline" onClick={onClose}>
            Back
          </Action>
          <Action onClick={() => change.mutate({ id: s.id, capacity, room: room.trim(), meeting_link: link.trim(), note: note.trim(), open }, { onSuccess: onClose })} disabled={tooFew || capacity < 1 || change.isPending}>
            {change.isPending ? 'Saving…' : 'Save'}
          </Action>
        </>
      }>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Seats" htmlFor="c-seats" hint={tooFew ? `${s.taken} students are in it already.` : undefined}>
          <input id="c-seats" type="number" min={Math.max(1, s.taken)} max={50} value={capacity} aria-invalid={tooFew} onChange={(e) => setCapacity(Math.round(Number(e.target.value) || 0))} className={INPUT} />
        </Field>
        <Field label="Room" htmlFor="c-room">
          <input id="c-room" value={room} maxLength={80} onChange={(e) => setRoom(e.target.value)} className={INPUT} />
        </Field>
        <Field label="Online lesson link" htmlFor="c-link">
          <input id="c-link" type="url" value={link} maxLength={500} placeholder="https://" onChange={(e) => setLink(e.target.value)} className={INPUT} />
        </Field>
        <div className="flex items-end">
          <Toggle on={open} onChange={setOpen} label="New requests join it">
            New requests join it
          </Toggle>
        </div>
      </div>
      <div className="mt-3">
        <Field label="A note for the students" htmlFor="c-note">
          <textarea id="c-note" value={note} maxLength={1000} rows={2} onChange={(e) => setNote(e.target.value)} placeholder="Bring your last mock test" className={TEXTAREA} />
        </Field>
      </div>
      {change.isError && <p className="t-footnote mt-2 text-bad">{describeError(change.error)}</p>}
    </Modal>
  );
}

// Planning a session ------------------------------------------------------------

function PlanModal({ p, topic: given, onClose, onPlanned }: { p: Planner; topic?: SupportTopic; onClose: () => void; onPlanned: (r: { joined: number; clashed: number }) => void }) {
  const now = useNow();
  const plan = usePlanSession();
  const today = schoolDate(now);
  const waitingOf = new Map(p.waiting.map((w) => [w.topic.id, w.requests.length]));
  const topics = [...p.topics].sort((a, b) => (waitingOf.get(b.id) ?? 0) - (waitingOf.get(a.id) ?? 0) || a.name.localeCompare(b.name));
  const [topicId, setTopicId] = useState(String(given?.id ?? topics[0]?.id ?? ''));
  const topic = p.topics.find((x) => String(x.id) === topicId);
  const [minutes, setMinutes] = useState(topic?.minutes ?? 60);
  const [capacity, setCapacity] = useState(topic?.capacity ?? 6);
  // The days with hours in the next two weeks, from today.
  const days = useMemo(() => Array.from({ length: 15 }, (_, i) => addDays(today, i)).filter((d) => p.hours.some((w) => w.weekday === weekdayOf(d))), [today, p.hours]);
  /** Whether [start, start + minutes) is over another of their planned sessions. */
  const busy = (d: string, t: string, m: number) => {
    const a = Date.parse(fromSchool(d, t));
    return p.sessions.some((s) => Date.parse(s.starts_at) < a + m * 60_000 && Date.parse(s.ends_at) > a);
  };
  const free = (d: string, m: number) => startsIn(p.hours, d, m).filter((t) => Date.parse(fromSchool(d, t)) > now && !busy(d, t, m));
  // The first day with a free start, not a full one.
  const [date, setDate] = useState(() => days.find((d) => free(d, minutes).length > 0) ?? days[0] ?? today);
  const slots = free(date, minutes);
  const [time, setTime] = useState(slots[0] ?? '');
  const [room, setRoom] = useState('');
  const [link, setLink] = useState('');
  const [note, setNote] = useState('');
  const [open, setOpen] = useState(true);
  const pickTopic = (id: string) => {
    setTopicId(id);
    const t = p.topics.find((x) => String(x.id) === id);
    if (t) {
      setMinutes(t.minutes);
      setCapacity(t.capacity);
    }
  };
  const fits = time !== '' && fitsHours(p.hours, date, time, minutes);
  const past = time !== '' && Date.parse(fromSchool(date, time)) <= now;
  const clash = time !== '' && busy(date, time, minutes);
  const dayHours = p.hours.filter((w) => w.weekday === weekdayOf(date));
  const waiting = waitingOf.get(Number(topicId)) ?? 0;
  const submit = () =>
    plan.mutate(
      { topic_id: Number(topicId), starts_at: fromSchool(date, time), minutes, capacity, room: room.trim(), meeting_link: link.trim(), note: note.trim(), open },
      { onSuccess: (r) => onPlanned({ joined: r.joined, clashed: r.clashed }) },
    );
  if (p.hours.length === 0)
    return (
      <Modal title="Plan a session" onClose={onClose} width={480} footer={<Action onClick={onClose}>OK</Action>}>
        <p className="t-subhead text-ink-2">Sessions are planned inside your weekly hours, and you have none yet. Add them under Your card.</p>
      </Modal>
    );
  return (
    <Modal
      title="Plan a session"
      subtitle="Inside your weekly hours. The students waiting for its topic join it, oldest request first."
      onClose={onClose}
      width={640}
      footer={
        <>
          <Action variant="outline" onClick={onClose}>
            Cancel
          </Action>
          <Action onClick={submit} disabled={!topic || !time || !fits || past || clash || minutes < 15 || capacity < 1 || plan.isPending}>
            {plan.isPending ? 'Planning…' : waiting > 0 ? `Plan it, ${Math.min(waiting, capacity)} ${Math.min(waiting, capacity) === 1 ? 'student joins' : 'students join'}` : 'Plan it'}
          </Action>
        </>
      }>
      <div className="flex flex-col gap-4">
        <Field label="Topic">
          <SelectMenu
            label={topic ? topic.name : 'Choose a topic'}
            name="Topic"
            value={topicId}
            active
            onChange={pickTopic}
            options={topics.map((x) => ({ value: String(x.id), label: x.name, hint: `${SUBJECT_LABEL[x.subject]}${waitingOf.get(x.id) ? `, ${waitingOf.get(x.id)} waiting` : ''}` }))}
          />
        </Field>
        <div>
          <p className="t-caption mb-1.5 text-ink-2">Day</p>
          <div className="flex flex-wrap gap-1.5">
            {days.map((d) => (
              <button
                key={d}
                type="button"
                aria-pressed={d === date}
                onClick={() => {
                  setDate(d);
                  setTime(free(d, minutes)[0] ?? '');
                }}
                className={`h-9 rounded-full border px-3 text-[13px] font-semibold ${d === date ? 'border-primary bg-primary text-on-primary' : 'border-line bg-surface-2 text-ink hover:border-line-strong'}`}>
                {d === today ? 'Today' : d === addDays(today, 1) ? 'Tomorrow' : formatDate(d)}
              </button>
            ))}
            <input
              type="date"
              value={date}
              min={today}
              max={addDays(today, 60)}
              aria-label="Another day"
              onChange={(e) => {
                if (!e.target.value) return;
                setDate(e.target.value);
                setTime(free(e.target.value, minutes)[0] ?? '');
              }}
              className="h-9 rounded-full border border-line bg-surface-2 px-3 text-[13px] text-ink"
            />
          </div>
          <p className="t-footnote mt-1.5 text-ink-3">{dayHours.length ? `Your hours on ${WEEKDAYS[weekdayOf(date) - 1]}: ${hoursText(dayHours).replace(/^\S+ /, '')}` : `You have no hours on ${WEEKDAYS[weekdayOf(date) - 1]}s.`}</p>
        </div>
        <div>
          <p className="t-caption mb-1.5 text-ink-2">Starts at</p>
          {slots.length === 0 && dayHours.length > 0 && <p className="t-footnote mb-1.5 text-ink-3">No free time left that day for {minutes} minutes.</p>}
          <div className="flex flex-wrap gap-1.5">
            {slots.map((t) => (
              <button key={t} type="button" aria-pressed={t === time} onClick={() => setTime(t)} className={`tabular h-9 rounded-full border px-3 text-[13px] font-semibold ${t === time ? 'border-primary bg-primary text-on-primary' : 'border-line bg-surface-2 text-ink hover:border-line-strong'}`}>
                {t}
              </button>
            ))}
            <input type="time" step={300} value={time} aria-label="Another time" onChange={(e) => setTime(e.target.value)} className="h-9 rounded-full border border-line bg-surface-2 px-3 text-[13px] text-ink" />
          </div>
          {time && (past || !fits || clash) && (
            <p className="t-footnote mt-1.5 text-bad">{past ? 'That time has passed.' : !fits ? 'That doesn’t fit inside your hours: change the time or the length, or add hours under Your card.' : 'You have another session then.'}</p>
          )}
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Minutes" htmlFor="p-min">
            <input id="p-min" type="number" min={15} max={180} step={5} value={minutes} onChange={(e) => setMinutes(Math.round(Number(e.target.value) || 0))} className={INPUT} />
          </Field>
          <Field label="Seats" htmlFor="p-seats">
            <input id="p-seats" type="number" min={1} max={50} value={capacity} onChange={(e) => setCapacity(Math.round(Number(e.target.value) || 0))} className={INPUT} />
          </Field>
          <Field label="Room" htmlFor="p-room">
            <input id="p-room" value={room} maxLength={80} placeholder={p.profile.room || 'Room 4'} onChange={(e) => setRoom(e.target.value)} className={INPUT} />
          </Field>
          <Field label="Online lesson link" htmlFor="p-link">
            <input id="p-link" type="url" value={link} maxLength={500} placeholder={p.profile.meeting_link || 'https://'} onChange={(e) => setLink(e.target.value)} className={INPUT} />
          </Field>
        </div>
        <Field label="A note for the students (optional)" htmlFor="p-note">
          <textarea id="p-note" value={note} maxLength={1000} rows={2} onChange={(e) => setNote(e.target.value)} placeholder="Bring your last mock test" className={TEXTAREA} />
        </Field>
        <Toggle on={open} onChange={setOpen} label="Students who ask later join it too">
          Students who ask later join it too
        </Toggle>
        {plan.isError && <p className="t-footnote text-bad">{describeError(plan.error)}</p>}
      </div>
    </Modal>
  );
}

// The past ----------------------------------------------------------------------

const STUDENT_PAST: Record<string, { label: string; tone: 'good' | 'bad' | 'neutral' }> = {
  done: { label: 'Had it', tone: 'good' },
  missed: { label: 'Didn’t come', tone: 'bad' },
  cancelled: { label: 'Cancelled', tone: 'neutral' },
  booked: { label: 'Booked', tone: 'neutral' },
};

function Past({ p }: { p: Planner }) {
  const now = useNow();
  if (p.history.length === 0)
    return (
      <Card>
        <EmptyState icon={LifeBuoy} title="Nothing yet" message="The sessions you held or cancelled in the last 60 days show here." />
      </Card>
    );
  return (
    <ul className="flex flex-col gap-3">
      {p.history.map((s) => {
        const markable = s.status === 'done' && now < Date.parse(s.ends_at) + WEEK_MS;
        return (
          <li key={s.id}>
            <Card className="flex gap-4">
              <DateLeaf iso={s.starts_at} tone="muted" />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                  <p className="t-headline text-ink">{s.topic.name}</p>
                  {s.status === 'cancelled' ? <Pill>Cancelled</Pill> : <Pill tone="good">Held</Pill>}
                </div>
                <p className="t-footnote mt-0.5 text-ink-2">
                  {sittingWhen(s.starts_at, s.ends_at)}
                  {s.room ? `, ${roomText(s.room)}` : ''}
                </p>
                {s.status === 'cancelled' && s.cancel_reason && <p className="t-footnote mt-1.5 text-ink-3">Why: {s.cancel_reason}</p>}
                <BookingNotes list={bookingsOf(s)} />
                {s.students.length > 0 && (
                  <ul className="mt-2.5 flex flex-col gap-1.5">
                    {s.students.map((st) => (
                      <li key={st.request_id} className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                        <Face id={st.student.id} name={st.student.name} size={26} kind="student" />
                        <span className="t-subhead min-w-0 flex-1 text-ink">{st.student.name}</span>
                        {markable && st.status !== 'cancelled' ? <MissedToggle st={st} /> : <Pill tone={STUDENT_PAST[st.status]?.tone}>{STUDENT_PAST[st.status]?.label ?? st.status}</Pill>}
                      </li>
                    ))}
                  </ul>
                )}
                {markable && <p className="t-caption mt-2 text-ink-3">You can mark who didn’t come until {schoolWhen(new Date(Date.parse(s.ends_at) + WEEK_MS).toISOString())}.</p>}
              </div>
            </Card>
          </li>
        );
      })}
    </ul>
  );
}

// Your card: hours, what students read, ratings -----------------------------------

function YourCard({ p }: { p: Planner }) {
  return (
    <div className="grid items-start gap-4 lg:grid-cols-2">
      <div className="flex flex-col gap-4">
        <Card>
          <h2 className="t-headline text-ink">Weekly hours</h2>
          <p className="t-footnote mt-0.5 text-ink-2">School time. Students see them on your card, and you plan sessions inside them.</p>
          <HoursEditor key={JSON.stringify(p.hours)} hours={p.hours} />
        </Card>
        <Reviews p={p} />
      </div>
      <ProfileForm key={JSON.stringify(p.profile)} p={p} />
    </div>
  );
}

const DAY_OPTIONS = WEEKDAYS.map((d, i) => ({ value: String(i + 1), label: d }));

function HoursEditor({ hours }: { hours: SupportWindow[] }) {
  const save = useSaveSupportHours();
  const [rows, setRows] = useState<SupportWindow[]>(() => [...hours].sort((a, b) => a.weekday - b.weekday || a.starts.localeCompare(b.starts)));
  const set = (i: number, w: Partial<SupportWindow>) => setRows(rows.map((r, j) => (j === i ? { ...r, ...w } : r)));
  const changed = JSON.stringify(rows) !== JSON.stringify([...hours].sort((a, b) => a.weekday - b.weekday || a.starts.localeCompare(b.starts)));
  const bad = rows.some((r) => !r.starts || !r.ends || r.ends <= r.starts);
  return (
    <div className="mt-3 flex flex-col gap-2.5 @container">
      {rows.length === 0 && <p className="t-subhead text-ink-3">No hours yet.</p>}
      {/* A row a window: the day, from, to and remove in one line where the card
          is wide enough, else the day and remove above the two times. */}
      <div className="flex flex-col gap-2.5 @[440px]:grid @[440px]:grid-cols-[auto_auto_auto_auto_1fr] @[440px]:items-center @[440px]:gap-x-2">
        {rows.map((r, i) => (
          <div key={i} className="grid grid-cols-[1fr_auto] items-center gap-2 @[440px]:contents">
            <div>
              <SelectMenu label={WEEKDAYS_SHORT[r.weekday - 1]!} name="Day" value={String(r.weekday)} options={DAY_OPTIONS} onChange={(v) => set(i, { weekday: Number(v) })} />
            </div>
            <div className="col-span-2 flex items-center gap-2 @[440px]:contents">
              <input type="time" step={300} value={r.starts} aria-label="From" onChange={(e) => set(i, { starts: e.target.value })} className={TIME_INPUT} />
              <span className="t-footnote text-ink-3">to</span>
              <input type="time" step={300} value={r.ends} aria-label="To" aria-invalid={!!r.ends && r.ends <= r.starts} onChange={(e) => set(i, { ends: e.target.value })} className={TIME_INPUT} />
            </div>
            <button
              type="button"
              aria-label="Remove this window"
              onClick={() => setRows(rows.filter((_, j) => j !== i))}
              className="col-start-2 row-start-1 flex size-10 items-center justify-center justify-self-start rounded-control text-ink-3 hover:bg-surface-2 hover:text-bad @[440px]:col-start-auto @[440px]:row-start-auto">
              <Trash2 size={17} aria-hidden="true" />
            </button>
          </div>
        ))}
      </div>
      <div className="mt-1 flex flex-wrap items-center gap-2.5">
        <Action variant="outline" icon={Plus} disabled={rows.length >= 21} onClick={() => setRows([...rows, { weekday: rows.at(-1)?.weekday ?? 1, starts: '15:00', ends: '18:00' }])}>
          Add a window
        </Action>
        <Action onClick={() => save.mutate(rows)} disabled={!changed || bad || save.isPending}>
          {save.isPending ? 'Saving…' : 'Save the hours'}
        </Action>
      </div>
      {save.isError && <p className="t-footnote text-bad">{describeError(save.error)}</p>}
    </div>
  );
}

function ProfileForm({ p }: { p: Planner }) {
  const save = useSaveSupportProfile();
  const [headline, setHeadline] = useState(p.profile.headline);
  const [bio, setBio] = useState(p.profile.bio);
  const [languages, setLanguages] = useState(p.profile.languages);
  const [room, setRoom] = useState(p.profile.room);
  const [link, setLink] = useState(p.profile.meeting_link);
  const [saved, setSaved] = useState(false);
  return (
    <Card>
      <div className="flex items-start gap-3">
        <Face id={p.profile.id} name={p.profile.name} photo={p.profile.photo_url} size={52} />
        <div className="min-w-0">
          <h2 className="t-headline text-ink">{p.profile.name}</h2>
          <p className="t-footnote text-ink-2">Support teacher of {p.profile.office.name}</p>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            <SubjectPills subjects={subjectsOf(p.profile.subjects)} />
          </div>
        </div>
      </div>
      <form
        className="mt-4 flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          setSaved(false);
          save.mutate({ headline: headline.trim(), bio: bio.trim(), languages: languages.trim(), room: room.trim(), meeting_link: link.trim() }, { onSuccess: () => setSaved(true) });
        }}>
        <Field label="Headline" htmlFor="pf-head">
          <input id="pf-head" value={headline} maxLength={120} onChange={(e) => setHeadline(e.target.value)} placeholder="Algebra and word problems, step by step" className={INPUT} />
        </Field>
        <Field label="About you" htmlFor="pf-bio">
          <textarea id="pf-bio" value={bio} maxLength={2000} rows={4} onChange={(e) => setBio(e.target.value)} placeholder="How you help, what students bring" className={TEXTAREA} />
        </Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Languages" htmlFor="pf-lang">
            <input id="pf-lang" value={languages} maxLength={120} onChange={(e) => setLanguages(e.target.value)} placeholder="Uzbek, Russian, English" className={INPUT} />
          </Field>
          <Field label="Your room" htmlFor="pf-room">
            <input id="pf-room" value={room} maxLength={80} onChange={(e) => setRoom(e.target.value)} placeholder="Room 4" className={INPUT} />
          </Field>
        </div>
        <Field label="Online lesson link" htmlFor="pf-link" hint="Used for sessions planned without a link of their own.">
          <input id="pf-link" type="url" value={link} maxLength={500} onChange={(e) => setLink(e.target.value)} placeholder="https://meet.google.com/…" className={INPUT} />
        </Field>
        <p className="t-footnote text-ink-3">The office sets your branch, your subjects and how long before a session students can still join or cancel ({p.profile.notice_hours === 1 ? 'one hour' : `${p.profile.notice_hours} hours`}).</p>
        {save.isError && <p className="t-footnote text-bad">{describeError(save.error)}</p>}
        <div className="flex items-center gap-3">
          <Action type="submit" disabled={save.isPending}>
            {save.isPending ? 'Saving…' : 'Save'}
          </Action>
          {saved && <span className="t-footnote text-good">Saved.</span>}
        </div>
      </form>
    </Card>
  );
}

function Reviews({ p }: { p: Planner }) {
  const r = p.reviews;
  return (
    <Card>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="t-headline text-ink">Ratings</h2>
        {r.count > 0 && (
          <span className="inline-flex items-center gap-2">
            <Stars value={r.average} />
            <span className="t-subhead tabular font-semibold text-ink">{r.average.toFixed(1)}</span>
            <span className="t-footnote text-ink-3">from {r.count}</span>
          </span>
        )}
      </div>
      <p className="t-footnote mt-0.5 text-ink-2">Students rate a lesson they had. You read them without names.</p>
      {r.recent.length === 0 ? (
        <p className="t-subhead mt-3 text-ink-3">No ratings yet.</p>
      ) : (
        <ul className="mt-3 flex flex-col divide-y divide-line">
          {r.recent.map((x, i) => (
            <li key={i} className="py-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Stars value={x.rating} size={13} />
                <span className="t-caption text-ink-3">
                  {x.topic}, {formatDate(schoolDate(Date.parse(x.at)))}
                </span>
              </div>
              {x.feedback && <p className="t-footnote mt-1 text-ink">{x.feedback}</p>}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
