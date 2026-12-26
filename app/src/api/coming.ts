import { api, call } from './client';

// What the API has on branches that aren't final yet (makonbook-api
// claude/support-booking and claude/parent-app), typed by hand here and nowhere else. Once they are merged:
// `npm run api:pull -w app`, use the generated schemas
// and typed calls, and delete this file. A server without them sends none of
// it, so every field read from an existing answer is optional.

type Init = { params?: { path?: Record<string, string | number>; query?: Record<string, string | number> }; body?: unknown; headers?: Record<string, string>; signal?: AbortSignal };
type Raw = Record<'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE', (path: string, init?: Init) => Parameters<typeof call>[0]>;

/** A call the generated types don't know yet. The body is trusted to be a T. */
export const comingCall = <T>(method: keyof Raw, path: string, init?: Init) => call((api as unknown as Raw)[method](path, init)) as Promise<T>;

type Subject = 'math' | 'english';

// --- A teacher books a support lesson for their students (spec 36) ---

export type Person = { id: number; name: string };
/** What a student has at a time. */
export type BusyTime = { kind: 'lesson' | 'support'; name: string; starts_at: string; ends_at: string };
/** A free time of the support teacher. `busy`: every listed student who can't then. */
export type BookingSlot = { starts_at: string; ends_at: string; suits: boolean; busy: number[] };
/** A teacher's own words are a topic too, with an id, that the list of topics leaves out. */
export type BookingTopic = { id: number; subject: Subject; name: string };
type FullTopic = BookingTopic & { description: string; minutes: number; capacity: number };
export type BookingStudent = Person & { photo_url: string | null; chosen: boolean; busy: BusyTime[] };
export type WhyNoBooking = 'no_support_teacher' | 'support_off' | 'no_hours' | 'no_free_time';
/** A planned lesson of the support teacher with places left. */
export type JoinLesson = BookingSlot & { session_id: string; topic: BookingTopic; room: string; /** Left. */ places: number; taken: number; same_topic: boolean };
export type BookingOptions = {
  support_teacher: (Person & { photo_url: string | null; headline: string; subjects: Subject[]; languages: string; room: string; online: boolean; notice_hours: number }) | null;
  why_not: WhyNoBooking | null;
  message: string | null;
  /** Null when they give both: own words then need one. */
  subject: Subject | null;
  topics: FullTopic[];
  /** The three this teacher booked last, own words too. */
  recent: FullTopic[];
  topic: number | null;
  minutes: number;
  until: string;
  students: BookingStudent[];
  slots: BookingSlot[];
  join: JoinLesson[];
};
/** Something changed after the booking; the lesson stands until somebody moves or cancels it. */
export type BookingProblem = { code: 'lesson' | 'support_lesson' | 'homework_check' | 'hours' | 'support_off' | 'detached'; message: string; students: Person[] };
export type CancelledBy = 'student' | 'support_teacher' | 'teacher' | 'office';
export type Booking = {
  id: string;
  status: 'booked' | 'held' | 'cancelled';
  session_id: string;
  starts_at: string;
  ends_at: string;
  topic: BookingTopic;
  support_teacher: Person;
  room: string;
  meeting_link: string;
  /** Only the support teacher reads it. */
  note: string;
  /** The support teacher's, for the students. */
  session_note: string;
  only_mine: boolean;
  students: (Person & { status: 'booked' | 'done' | 'missed' | 'cancelled'; cancelled_by: CancelledBy | null; cancel_reason: string })[];
  /** Other people's students in the same lesson. */
  others: number;
  can_change: boolean;
  can_cancel: boolean;
  problem: BookingProblem | null;
  cancelled_by: CancelledBy | null;
  cancel_reason: string;
  created_at: string;
};
export type Bookings = { support_teacher: BookingOptions['support_teacher']; why_not: WhyNoBooking | null; message: string | null; coming: Booking[]; past: Booking[] };
export type NewBooking = { key: string; student_ids: number[]; starts_at?: string; session_id?: string; topic_id?: number; topic_text?: string; subject?: Subject; note: string; only_mine: boolean };
export type BookingChange = Partial<Omit<NewBooking, 'key' | 'only_mine'>> & { reason?: string };
/** Moving a whole lesson: the support teacher's free times and who can't. */
export type MoveTimes = { minutes: number; until: string; students: BookingStudent[]; slots: BookingSlot[] };

/** In a student's request and a support teacher's lesson. */
export type BookedBy = { booked_by?: Person | null };
export type RequestBooking = BookedBy & { cancelled_by_who?: CancelledBy | null };
/** In a support teacher's card, for a student of a teacher they are attached to. */
export type YoursCard = { yours?: boolean; yours_with?: Person[] };
/** In a support teacher's lesson. */
export type SessionBookings = { bookings?: { id: string; teacher: Person; note: string; problem: BookingProblem | null }[] };

// --- What parents see of a teacher (spec, the parents' app) ---

/** In a HolliHop teacher's own profile. */
export type ParentCard = { parent_card?: { phone: string | null; telegram_username: string | null; photo_url: string | null } | null };
