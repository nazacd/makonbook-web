import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';

import { formatDate } from '@/lib/schedule';

import { ApiError, api, call, type Schemas } from './client';
import type { paths } from './schema';

// The teachers' rating (spec 29): teachers rate each lesson on five things;
// a month of ratings gives every student a figure and, with enough of them,
// a place on the school's board. All of it is computed by the API, which
// also tells the rules (`rules`): nothing here repeats them. Some lessons
// must be rated (29.7: the first of each week in the groups the office
// switched on), on their own day; what was due and not given is a fine, which
// the teacher sees here and the office decides in the admin panel.

export type MyRating = Schemas['MyRating'];
export type RatingRules = Schemas['RatingRules'];
export type RatingScores = Schemas['RatingScores'];
export type RatingBoardRow = Schemas['RatingBoardRow'];
export type RatingGroup = Schemas['RatingGroup'];
export type RatingEntry = MyRating['history'][number];
export type RatingSheet = Schemas['RatingSheet'];
export type SheetStudent = RatingSheet['students'][number];
export type TermGrade = Schemas['TermGrade'];
export type MissedRatings = Awaited<ReturnType<typeof fetchMissed>>;
export type MissedRating = MissedRatings['items'][number];
// Weekly ratings. An API that is live already may send none of it: `weeks`, a rule's `weekly_from` and an item's `week` are then missing.
export type StudentWeek = Schemas['WeekGrade'];
export type RatingWeek = Schemas['TeacherRatingWeek'];
export type WeekSheet = Schemas['WeekRatingSheet'];
export type WeekStudent = WeekSheet['students'][number];
export type WeekState = Schemas['WeekState'];
export type NotCounted = Schemas['WeekNotCounted'];
export type Suggestion = NonNullable<Schemas['RatingSuggestion']>;
export type WeekSaved = Schemas['WeekRatingsSaved'];
type WeekBody = NonNullable<paths['/v1/teacher/groups/{id}/week-ratings/{week}']['put']['requestBody']>['content']['application/json'];
export type WeekInput = WeekBody['ratings'][number];

export type Criterion = keyof RatingScores;
/** The five things, in the order they are shown, with what each is about. */
export const CRITERIA: { key: Criterion; label: string; short: string; about: string }[] = [
  { key: 'homework', label: 'Homework', short: 'HW', about: 'Done, on time and with care' },
  { key: 'progress', label: 'Progress', short: 'PR', about: 'Getting better from lesson to lesson' },
  { key: 'activity', label: 'Activity', short: 'AC', about: 'Taking part in the lesson' },
  { key: 'attendance', label: 'Attendance', short: 'AT', about: 'There, and on time' },
  { key: 'behavior', label: 'Behavior', short: 'BE', about: 'Focus and respect in class' },
];

/** 8.5, 9, 7.25: a figure without trailing zeros. */
export const points = (n: number) => String(Math.round(n * 100) / 100);
/** "December 2026" from "2026-12". */
export const monthName = (month: string) => new Date(`${month}-01T00:00:00Z`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' });

const day = (date: string) => formatDate(date).slice(5);
/** "4 to 10 Jan", "28 Dec to 3 Jan". */
export const weekSpan = (week: string, until: string) => `${week.slice(0, 7) === until.slice(0, 7) ? day(week).split(' ')[0] : day(week)} to ${day(until)}`;

export function useMyRating(month: string | null, enabled = true) {
  return useQuery({
    queryKey: ['rating', 'mine', month],
    enabled,
    placeholderData: (prev) => prev,
    queryFn: (): Promise<MyRating> => call(api.GET('/v1/me/rating', { params: { query: month ? { month } : {} } })),
  });
}

export function useRatingBoard(month: string | null, enabled = true) {
  return useQuery({
    queryKey: ['rating', 'board', month],
    enabled,
    placeholderData: (prev) => prev,
    queryFn: () => call(api.GET('/v1/teacher/rating/board', { params: { query: month ? { month } : {} } })),
  });
}

const fetchMissed = (month: string | null) => call(api.GET('/v1/teacher/rating/missed', { params: { query: month ? { month } : {} } }));

/** The teacher's own fines for ratings that were due and not given (spec 29.8). */
export function useMissedRatings(month: string | null, enabled = true) {
  return useQuery({ queryKey: ['rating', 'missed', month], enabled, placeholderData: (prev) => prev, queryFn: (): Promise<MissedRatings> => fetchMissed(month) });
}

/** "5,000 UZS". */
export const uzs = (n: number) => `${n.toLocaleString('en-US')} UZS`;

const sheetKey = (group: number, date: string | null) => ['rating', 'sheet', group, date] as const;

/** A group's lesson to rate; without a date, today's. */
export function useRatingSheet(group: number | null, date: string | null) {
  return useQuery({
    queryKey: sheetKey(group ?? 0, date),
    enabled: group != null,
    queryFn: () => call(api.GET('/v1/teacher/groups/{id}/ratings', { params: { path: { id: group! }, query: date ? { date } : {} } })),
  });
}

export type RatingInput = RatingScores & { client_id: number; comment: string };

/** Saves a lesson's ratings; the answer is the sheet as it is now. */
export function useSaveRatings(group: number, date: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (ratings: RatingInput[]) => call(api.PUT('/v1/teacher/groups/{id}/ratings/{date}', { params: { path: { id: group, date } }, body: { ratings } })),
    onSuccess: (sheet) => {
      queryClient.setQueryData(sheetKey(group, date), sheet);
      // Today's sheet without a date is the day strip's frame: what is still due comes from it.
      void queryClient.invalidateQueries({ queryKey: sheetKey(group, null), exact: true });
      void queryClient.invalidateQueries({ queryKey: ['rating', 'board'] });
    },
  });
}

/** Takes one student's rating back. */
export function useRemoveRating(group: number, date: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (client_id: number) => call(api.DELETE('/v1/teacher/groups/{id}/ratings/{date}/{client_id}', { params: { path: { id: group, date, client_id } } })),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['rating'] }),
  });
}

// Weekly ratings: from a Monday the office sets, a teacher rates each student
// once a week, 0 to 5, until Sunday night; any lesson rated in the week counts
// too. Before that Monday, and on a server without it, the lesson's sheet is
// all there is.

const weekKey = (week: string | null) => ['rating', 'week', week] as const;
const weekSheetKey = (group: number, week: string) => ['rating', 'week-sheet', group, week] as const;

/** The teacher's week with all their groups; `on: false` while ratings go by lesson (also from a server without weeks). */
export function useRatingWeek(week: string | null) {
  return useQuery({
    queryKey: weekKey(week),
    placeholderData: (prev) => prev,
    // The switch comes at a midnight, and other teachers rate the same groups.
    refetchInterval: 5 * 60_000,
    queryFn: async (): Promise<RatingWeek | { on: false }> => {
      try {
        return await call(api.GET('/v1/teacher/rating/week', { params: { query: week ? { week } : {} } }));
      } catch (e) {
        if (e instanceof ApiError && e.status === 404) return { on: false };
        throw e;
      }
    },
  });
}

export function useWeekSheet(group: number, week: string) {
  return useQuery({
    queryKey: weekSheetKey(group, week),
    queryFn: () => call(api.GET('/v1/teacher/groups/{id}/week-ratings', { params: { path: { id: group }, query: { week } } })),
  });
}

export const saveWeek = (group: number, week: string, ratings: WeekInput[]) =>
  call(api.PUT('/v1/teacher/groups/{id}/week-ratings/{week}', { params: { path: { id: group, week } }, body: { sent_at: new Date().toISOString(), ratings } }));

/** Puts a save's answer on the group's sheet, and has the week counted again. */
export function useWeekAnswer() {
  const queryClient = useQueryClient();
  return useCallback(
    (group: number, week: string, a: WeekSaved) => {
      // Taken back after this one was made: there is no rating now, and what counts instead only the sheet knows.
      if (a.results.some((r) => r.status === 'older' && !r.rating)) void queryClient.invalidateQueries({ queryKey: weekSheetKey(group, week) });
      const kept = new Map(a.results.filter((r) => r.rating).map((r) => [r.client_id, r.rating!]));
      queryClient.setQueryData<WeekSheet>(weekSheetKey(group, week), (d) =>
        d && {
          ...d,
          state: a.state,
          rated: a.rated,
          due: a.due,
          missing: a.missing,
          students: d.students.map((s) => (kept.has(s.client_id) ? { ...s, rated: true, rating: kept.get(s.client_id)!, grade: kept.get(s.client_id)!.grade } : s)),
        },
      );
      void queryClient.invalidateQueries({ queryKey: ['rating', 'week'] });
      void queryClient.invalidateQueries({ queryKey: ['rating', 'board'] });
    },
    [queryClient],
  );
}

/** Takes one student's weekly rating back. */
export function useRemoveWeek(group: number, week: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (client_id: number) => call(api.DELETE('/v1/teacher/groups/{id}/week-ratings/{week}/{client_id}', { params: { path: { id: group, week, client_id } } })),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['rating'] }),
  });
}
