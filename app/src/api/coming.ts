import { api, call, type Schemas } from './client';

// What the API has on a branch that isn't final yet (makonbook-api
// claude/weekly-ratings), typed by hand here and nowhere else.
// Once it is merged: `npm run api:pull -w app`, use the generated schemas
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
