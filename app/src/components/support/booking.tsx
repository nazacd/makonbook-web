import { CalendarX2, Check, TriangleAlert } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';

import { ApiError, type Schemas } from '@/api/client';
import type { Booking, BookingProblem, BookingSlot, BookingStudent } from '@/api/bookings';
import { describeError } from '@/api/errors';
import { sittingWhen } from '@/components/termExams/parts';
import { schoolClock } from '@/lib/schedule';

type Person = Schemas['SupportPerson'];
type BusyTime = Schemas['SupportBusy'];
type Clash = { student: Person; busy: BusyTime | null };

// Pieces of booking a support lesson (spec 36) that the teacher's sheet, My
// bookings and the support teacher's planner share.

/** For a note that comes while the page is scrolled elsewhere: just into sight. */
export const inView = (el: HTMLElement | null) => el?.scrollIntoView({ block: 'nearest' });

const clock = (iso: string) => schoolClock(Date.parse(iso));

/** "has English B then, 14:00 to 15:30", or "may have …" for an extra lesson of their group. */
const busyText = (b: BusyTime) => `${b.sure === false ? 'may have' : 'has'} ${b.kind === 'support' ? `another support lesson${b.name ? ` (${b.name})` : ''}` : b.name || 'a lesson'} then, ${clock(b.starts_at)} to ${clock(b.ends_at)}`;

/** What the listed people have over a slot; `maybe`: what they only may have. */
export function clashesOf(slot: BookingSlot, students: BookingStudent[], ids: ReadonlySet<number>, maybe = false): Clash[] {
  return students // everybody, when nobody is chosen
    .filter((s) => slot[maybe ? 'maybe' : 'busy'].includes(s.id) && (ids.size === 0 || ids.has(s.id)))
    .map((s) => ({ student: s, busy: s.busy.find((b) => b.sure !== maybe && Date.parse(b.starts_at) < Date.parse(slot.ends_at) && Date.parse(b.ends_at) > Date.parse(slot.starts_at)) ?? null }));
}

/** Who can't then, by name and lesson, each with a way on. */
export function Clashes({ list, action }: { list: Clash[]; action?: (p: Person) => ReactNode }) {
  return (
    <ul className="flex flex-col gap-2 rounded-control border border-watch/30 bg-watch-tint px-3 py-2.5">
      {list.map((c) => (
        <li key={c.student.id} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
          <span className="t-subhead min-w-0 text-ink">
            <b className="font-semibold">{c.student.name}</b> {c.busy ? busyText(c.busy) : 'has another lesson then'}.
          </span>
          {action?.(c.student)}
        </li>
      ))}
    </ul>
  );
}

/** Who may have a lesson then: said, never in the way. */
export function Maybes({ slot, students, ids }: { slot: BookingSlot; students: BookingStudent[]; ids: ReadonlySet<number> }) {
  const list = clashesOf(slot, students, ids, true);
  if (list.length === 0) return null;
  return (
    <div className="mt-3 rounded-control border border-watch/30 bg-watch-tint px-3 py-2.5" role="status" ref={inView}>
      {list.map((c) => (
        <p key={c.student.id} className="t-subhead text-ink">
          <b className="font-semibold">{c.student.name}</b> {c.busy ? busyText(c.busy) : 'may have a lesson then'}.
        </p>
      ))}
      <p className="t-footnote mt-1 text-ink-2">It’s an extra lesson of the group. You can still choose this time.</p>
    </div>
  );
}

/** Why it wasn't booked, with the nearest free times to take instead. */
export function Refused({ error, onTake }: { error: unknown; onTake: (s: BookingSlot) => void }) {
  const code = error instanceof ApiError ? error.code : '';
  const d = error instanceof ApiError ? error.detail : undefined;
  const nearest = d?.nearest ?? [];
  const text = code === 'support_full' && d?.places != null ? (d.places === 0 ? 'That lesson is full now.' : `Only ${d.places} ${d.places === 1 ? 'place is' : 'places are'} left in that lesson.`) : describeError(error);
  return (
    <div role="alert" className="flex flex-col gap-2.5">
      <p className="t-subhead text-bad">{text}</p>
      {!!d?.clashes?.length && <Clashes list={d.clashes} />}
      {nearest.length > 0 && (
        <div>
          <p className="t-footnote mb-1.5 text-ink-2">The nearest free times:</p>
          <div className="flex flex-wrap gap-1.5">
            {nearest.map((s) => (
              <button key={s.starts_at} type="button" onClick={() => onTake(s)} className="tabular h-9 rounded-full border border-good/35 bg-good-tint px-3 text-[13px] font-semibold text-good hover:border-good">
                {sittingWhen(s.starts_at, s.ends_at)}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

/** Something changed after the booking: it stands until somebody moves or cancels it. */
export function ProblemNote({ problem, children }: { problem: BookingProblem; children?: ReactNode }) {
  return (
    <div className="mt-3 rounded-control border border-watch/30 bg-watch-tint px-3 py-2.5">
      <p className="t-subhead flex items-start gap-2 text-ink">
        <TriangleAlert size={16} className="mt-0.5 shrink-0 text-watch" aria-hidden="true" />
        <span>{problem.message} {problem.sure ? 'The lesson stands until it is moved or cancelled.' : 'The lesson stands. Ask them, and move it if they do.'}</span>
      </p>
      {children}
    </div>
  );
}

/** After booking, moving or cancelling: what stands now and who is told. */
export function BookedNote({ b, what, onClose, link = false }: { b: Booking; what: 'booked' | 'changed' | 'cancelled'; onClose: () => void; link?: boolean }) {
  const n = b.students.filter((s) => s.status === 'booked').length;
  const first = b.support_teacher.name.split(' ')[0];
  // A changed note tells nobody; a moved lesson does.
  const told = what === 'changed' ? 'Whoever it concerns is told.' : n === 1 ? `${b.students.find((s) => s.status === 'booked')!.name.split(' ')[0]} and ${first} are told.` : n > 1 ? `Your ${n} students and ${first} are told.` : `Your students and ${first} are told.`;
  return (
    <div role="status" className="rise mb-4 flex items-start gap-3 rounded-card border border-good/30 bg-good-tint px-4 py-3">
      {what === 'cancelled' ? <CalendarX2 size={18} className="mt-0.5 shrink-0 text-good" aria-hidden="true" /> : <Check size={18} className="mt-0.5 shrink-0 text-good" aria-hidden="true" />}
      <p className="t-subhead min-w-0 flex-1 text-ink">
        {what === 'booked' ? 'Booked' : what === 'changed' ? 'Changed' : 'Cancelled'}: {b.topic.name}, {sittingWhen(b.starts_at, b.ends_at)} with {b.support_teacher.name}. {told}{' '}
        {link && (
          <Link to="/support-bookings" className="font-semibold text-accent hover:underline">
            My bookings
          </Link>
        )}
      </p>
      <button type="button" onClick={onClose} className="t-footnote font-semibold text-ink-2 hover:text-ink">
        OK
      </button>
    </div>
  );
}
