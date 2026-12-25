import { api, call, type Schemas } from './client';

// What the API has on two branches that weren't pushed when this was written
// (makonbook-api claude/weekly-ratings and claude/store-requirements), typed
// by hand here and nowhere else.
// Once they are merged: `npm run api:pull -w app`, use the generated schemas
// and typed calls, and delete this file. A server without them sends none of
// it, so every field read from an existing answer is optional.

type Init = { params?: { path?: Record<string, string | number>; query?: Record<string, string | number> }; body?: unknown };
type Raw = Record<'GET' | 'POST' | 'PUT' | 'DELETE', (path: string, init?: Init) => Parameters<typeof call>[0]>;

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
  groups: { id: number; name: string; office: string; required: boolean; state: WeekState; lessons: string[]; opens_on: string | null; students: number; rated: number; due: number; missing: number }[];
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
  not_due: 'not_required' | 'no_lessons' | 'joined_late' | 'absent' | null;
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

// --- Permission for the AI, chat rules, reports ---

/** In the profile. */
export type Consent = {
  /** Whether their text may go to the AI: null until they were asked. */
  ai_permission?: { allowed: boolean | null; answered_at: string | null };
  /** The highest version of the chat rules they accepted. */
  chat_rules?: { version: number | null; accepted_at: string | null };
  /** Names a person at the school has to look at first. */
  names_waiting?: { username: string | null; first_name: string | null; last_name: string | null };
};
/** In GET /v1/app/config. */
export type Config = { privacy_url?: string; contact_email?: string };
/** PUT /v1/auth/username: `waiting` when a person looks at the name first. */
export type UsernameSet = { username: string; waiting?: boolean };

/** One thing Mako wrote: a message, the explanation of a homework mistake, a hint, or a question he made. */
export type MakoAnswer = { message_id: number } | { thread_id: string } | { question_id: string; hint: number } | { remix_id: string };
export type ReportReason = 'wrong' | 'unclear' | 'offensive' | 'other';
