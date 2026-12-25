import { api, call, type Schemas } from './client';

// What the API has on branches that aren't final yet (makonbook-api
// claude/weekly-ratings and claude/teacher-homework), typed by hand here and
// nowhere else. Once they are merged: `npm run api:pull -w app`, use the generated schemas
// and typed calls, and delete this file. A server without them sends none of
// it, so every field read from an existing answer is optional.

type Init = { params?: { path?: Record<string, string | number>; query?: Record<string, string | number> }; body?: unknown; /** For bytes in place of JSON. */ bodySerializer?: (b: unknown) => Blob; headers?: Record<string, string>; signal?: AbortSignal };
type Raw = Record<'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE', (path: string, init?: Init) => Parameters<typeof call>[0]>;

/** A call the generated types don't know yet. The body is trusted to be a T. */
export const comingCall = <T>(method: keyof Raw, path: string, init?: Init) => call((api as unknown as Raw)[method](path, init)) as Promise<T>;

// --- Weekly ratings (spec 29) ---

type Scores = Schemas['RatingScores'];
export type Rules = Schemas['RatingRules'] & {
  /** The Monday weekly ratings begin; null while a rating belongs to a lesson. */
  weekly_from?: string | null;
};
/** `open` now; `not_open` yet; `closed`; `no_lessons`: nothing to rate that week. */
export type WeekState = 'open' | 'not_open' | 'closed' | 'no_lessons';
/** Why a group's week isn't counted (nothing is due, nobody is fined); it can still be rated. */
export type NotCounted = 'week_off' | 'days_unknown' | 'worker_down' | 'teachers_unknown' | null;
type Closing = { closes_on: string; closes_at: string; accepts_until: string };

/** GET /v1/teacher/rating/week: all of a teacher's groups. */
export type RatingWeek = Closing & {
  on: boolean;
  weekly_from: string | null;
  week: string;
  until: string;
  this_week: string;
  state: WeekState;
  open_weeks: { week: string; until: string; closes_on: string; closes_at: string; missing: number }[];
  students: number;
  rated: number;
  due: number;
  missing: number;
  groups: { id: number; name: string; office: string; required: boolean; state: WeekState; not_counted?: NotCounted; lessons: string[]; opens_on: string | null; students: number; rated: number; due: number; missing: number }[];
  rules: Rules;
};

/** Scores here are whole, 0 to 5. */
export type WeekRating = Scores & { grade: number; comment: string; teacher_name: string; given_at: string; updated_at: string };
export type Suggestion = { score: number; code: string; reason: string; facts: Record<string, number> };
export type WeekStudent = {
  client_id: number;
  first_name: string;
  last_name: string;
  photo_url?: string | null;
  due: boolean;
  /** Why the rating needn't be given; a value not known here means the same. */
  not_due: 'not_required' | 'not_counted' | 'no_lessons' | 'joined_late' | 'absent' | null;
  rated: boolean;
  grade: number | null;
  rating: WeekRating | null;
  attendance: { date: string; state: 'present' | 'late' | 'absent' | null }[];
  lesson_ratings: { date: string; grade: number; teacher_name: string }[];
  last_week: (Scores & { week: string; grade: number; mine: boolean }) | null;
  suggestions: Record<keyof Scores, Suggestion | null>;
};
/** GET /v1/teacher/groups/{id}/week-ratings: one group's week. */
export type WeekSheet = Closing & {
  group: { id: number; name: string };
  required: boolean;
  teachers: string[];
  week: string;
  until: string;
  state: WeekState;
  not_counted?: NotCounted;
  opens_on: string | null;
  lessons: string[];
  rated: number;
  due: number;
  missing: number;
  rules: Rules;
  students: WeekStudent[];
};
export type WeekInput = Scores & { client_id: number; comment?: string; saved_at?: string };
/** PUT …/week-ratings/{week}: every student answered on their own. */
export type WeekSaved = {
  week: string;
  state: WeekState;
  students: number;
  rated: number;
  due: number;
  missing: number;
  results: { client_id: number; status: 'saved' | 'older' | 'refused'; code: string | null; message: string | null; rating: WeekRating | null }[];
};

/** A week and group of the student's own rating: 0 to 5, one decimal. */
export type StudentWeek = Scores & { week: string; until: string; group_id: number; group_name: string; grade: number; from: 'week' | 'lessons'; comment: string | null; teacher_name: string | null };
/** A rating or a fine that is a week's says which; a lesson's has null. */
export type OfWeek = { week?: string | null; until?: string | null };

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
  import: { on: boolean; why_off: 'off' | 'day_limit' | 'month_limit' | null; max_bytes: number; max_pages: number; per_day: number; left_today: number };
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
