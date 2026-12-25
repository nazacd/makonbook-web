import { api, call } from './client';

// What the API has on branches that aren't final yet (makonbook-api
// claude/teacher-homework, claude/support-booking and claude/parent-app),
// typed by hand here and nowhere else. Once they are merged:
// `npm run api:pull -w app`, use the generated schemas
// and typed calls, and delete this file. A server without them sends none of
// it, so every field read from an existing answer is optional.

type Init = { params?: { path?: Record<string, string | number>; query?: Record<string, string | number> }; body?: unknown; /** For bytes in place of JSON. */ bodySerializer?: (b: unknown) => Blob; headers?: Record<string, string>; signal?: AbortSignal };
type Raw = Record<'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE', (path: string, init?: Init) => Parameters<typeof call>[0]>;

/** A call the generated types don't know yet. The body is trusted to be a T. */
export const comingCall = <T>(method: keyof Raw, path: string, init?: Init) => call((api as unknown as Raw)[method](path, init)) as Promise<T>;

// --- Teachers' own homework: imported sets, giving them, the reminder (spec 45) ---

export type Img = { url: string; width: number; height: number };
type Subject = 'math' | 'english';
export type LessonHomework = 'given' | 'course' | 'paper' | 'skipped' | 'none' | 'not_asked';

/** A group on the teacher's homework page. */
export type HomeworkGroup = {
  id: number;
  name: string;
  subject: Subject | null;
  /** Its last lesson is over and nothing was given or said. */
  needs: boolean;
  lesson: { day: string; starts_at: string; ends_at: string; homework: LessonHomework } | null;
  next_lesson_at: string | null;
  give: { due_at: string; why: 'next_lesson' | 'no_lesson' };
  last_given: { assignment_id: string; set_id: string | null; title: string; questions: number; given_at: string; due_at: string } | null;
  /** When it had the set asked about (`set_id`). */
  had_set_at: string | null;
};
export type HomeworkHome = {
  import: { on: boolean; why_off: 'off' | 'ai_not_allowed' | 'day_limit' | 'month_limit' | null; max_bytes: number; max_pages: number; per_day: number; left_today: number };
  groups: HomeworkGroup[];
  sets: HomeworkSet[];
};

/** A PDF's questions, kept for the teacher. `check`: some wait for a look; `ready`: can be given. */
export type HomeworkSet = {
  id: string;
  title: string;
  subject: Subject;
  state: 'reading' | 'failed' | 'check' | 'ready';
  questions: number;
  to_check: number;
  left_out: number;
  pictures: number;
  /** Something to know, e.g. fewer questions than the PDF seems to have. */
  note?: string | null;
  progress: { step: string; percent: number; text: string } | null;
  problem: { code: string; message: string; what_to_do: string; can_retry: boolean } | null;
  created_at: string;
  updated_at: string;
  archived: boolean;
  given: { times: number; last_at: string | null; groups: { id: number; name: string; times: number; last_at: string }[] };
  file: { name: string; pages: number | null };
};
export type AnswerKind = 'choice' | 'number' | 'expression' | 'list' | 'equation' | 'text';
export type SetQuestion = {
  id: string;
  number: number;
  state: 'to_check' | 'ok' | 'left_out';
  type: 'mcq' | 'grid_in';
  answer_kind: AnswerKind;
  passage: string | null;
  stem: string;
  choices: Record<string, string> | null;
  figures: { key: string; alt: string; kind?: string }[];
  correct: string | null;
  accepted: string[] | null;
  /** The answer as it is shown, from whichever of the two. */
  answer: string | null;
  explanation: string | null;
  domain: string | null;
  skill: string | null;
  difficulty: 'easy' | 'medium' | 'hard' | null;
  why: { code: string; text: string }[];
  suggestions: { answer: string; from: string[] }[];
  page: number | null;
  /** The question as printed. */
  cut: Img | null;
  edited: boolean;
};
export type Images = Record<string, Img>;
export type SetQuestions = { set: HomeworkSet; questions: SetQuestion[]; images: Images };
/** `marked_again`: finished work that changed with the answer. */
export type SetCheck = { left: number; done: number; state: HomeworkSet['state']; question: SetQuestion | null; images: Images; checked?: SetQuestion; marked_again?: number };
export type SetChanged = { question: SetQuestion; images: Images; set: HomeworkSet; marked_again?: number };
export type QuestionPatch = Partial<Pick<SetQuestion, 'type' | 'passage' | 'stem' | 'choices' | 'correct' | 'accepted' | 'explanation' | 'difficulty'>> & { left_out?: boolean; figures?: { key: string; alt: string }[] };
export type Crop = { key: string | null; page: number; x0: number; y0: number; x1: number; y1: number };
/** What students get: no answers. */
export type SetPreview = { title: string; subject: Subject; questions: { id: string; position: number; type: 'mcq' | 'grid_in'; answer_kind: AnswerKind; passage?: string | null; stem: string; choices?: Record<string, string> | null }[]; images: Images };
export type UploadState = { key: string; part_size: number; parts: number; have: number[]; set: HomeworkSet | null };
export type GiveInput = {
  key: string;
  set_id?: string;
  assignment_id?: string;
  question_ids?: string[];
  title?: string;
  instructions?: string;
  groups: { id: number; opens_at: string | null; due_at: string | null }[];
};
export type GiveResult = { group_id: number; group_name: string; status: 'given' | 'refused'; assignment_id: string | null; due_at: string | null; had_before_at: string | null; code: string | null; message: string | null };

/** In an assessment's question. */
export type OwnQuestion = { answer_kind?: AnswerKind; /** From a teacher's own set. */ own?: boolean };
/** In a teacher's assignment: the set it was made from. */
export type FromSet = { set_id?: string | null };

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
