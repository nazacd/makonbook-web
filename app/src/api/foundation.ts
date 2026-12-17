import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';

import { api, ApiError, call } from './client';
import type { components } from './schema';

// The Foundation Math course (makonbook-api docs/platform-spec.md, section
// 41): 36 lessons in 12 units, each unit a university stop, written as steps
// of blocks with worked examples, "your turn" exercises and mistake boxes.
// Phase 2: the map, the lesson reader and the teacher's view. Phase 3 (spec
// 41.6–41.13): answers typed in the line syntax and marked on the server
// (the browser never marks), "your turn" checks, practice attempts (own pace
// or tests), progress and lesson order, and for teachers the group's lesson,
// its progress table, due dates and each student's work (read only).
// The API filters on the server: a student gets no teacher notes and no
// answers but those of worked examples (and, in an attempt, of exercises
// that are final); "your turn" hints and solutions come one item at a time
// from the reveal endpoint. While the server's
// FOUNDATION_V2 is off (or nothing is imported) every call answers 404, and
// the app shows nothing of the course.

type Schemas = components['schemas'];

export type FoundationMap = Schemas['FoundationMap'];
export type FoundationUnit = Schemas['FoundationUnit'];
export type FoundationLessonEntry = Schemas['FoundationLessonEntry'];
export type CheckProgress = Schemas['FoundationCheckProgress'];
/**
 * A month test on the map. The API sends a checkpoint's fields with it (its
 * TestView embeds CheckView: the time limit and the student's progress), but
 * the OpenAPI file doesn't declare them yet, so they are optional here.
 */
export type FoundationTest = Schemas['FoundationTest'];
export type FoundationCountry = Schemas['FoundationCountry'];
export type FoundationStop = Schemas['FoundationStop'];
export type LessonDetail = Schemas['FoundationLessonDetail'];
export type LessonPlan = Schemas['FoundationLessonPlan'];
export type LessonContent = Schemas['FoundationLessonContent'];
export type Block = Schemas['FoundationBlock'];
export type ExampleLine = Extract<Block, { type: 'example' }>['lines'][number];
export type FoundationItem = Schemas['FoundationItem'];
export type FoundationSet = Schemas['FoundationSet'];
export type Help = Schemas['FoundationHelp'];
export type SolutionLine = Help['solution'][number];
export type Reveal = Schemas['FoundationReveal'];
export type TeacherNotes = Schemas['FoundationTeacherNotes'];
export type Macros = Schemas['FoundationMacros'];
export type InputKind = Schemas['FoundationInputKind'];
export type AnswerForm = Schemas['FoundationForm'];
export type InputPart = Schemas['FoundationInput']['parts'][number];
export type Reading = Schemas['FoundationReading'];
export type MarkPart = Schemas['FoundationMarkPart'];
export type MarkResult = Schemas['FoundationResult'];
export type TryResult = Schemas['FoundationTryResult'];
export type PracticeKind = Schemas['FoundationKind'];
export type Attempt = Schemas['FoundationAttempt'];
export type AttemptItem = Attempt['items'][number];
export type ItemState = Schemas['FoundationItemState'];
export type AttemptBrief = Schemas['FoundationAttemptBrief'];
export type LessonProgress = Schemas['FoundationLessonProgress'];
export type PracticeStatus = Schemas['FoundationPracticeStatus'];
export type Position = Schemas['FoundationPosition'];
export type GroupFoundation = Schemas['FoundationGroup'];
export type DueDate = Schemas['FoundationDueDate'];
export type DueKind = DueDate['kind'];
export type StudentWork = Schemas['FoundationStudentWork'];

/** The course's id in the API (the old roadmap is `math-foundation`). */
export const FOUNDATION_ID = 'math-foundation-v2';
/** The old Foundation Math roadmap, which the course replaces while it is on (spec 41.5). */
export const OLD_FOUNDATION_ID = 'math-foundation';

const key = ['foundation'] as const;

/**
 * The course is not there for this person: the server has it off, nothing
 * is imported, or (no phone yet) it isn't open to them. The app then shows
 * no entry and no error.
 */
export function isAbsent(error: unknown): boolean {
  return error instanceof ApiError && (error.status === 404 || error.code === 'phone_required');
}

/** The course as a route: months, stops, lessons, checkpoints and month tests. */
export function useFoundationMap(enabled = true) {
  return useQuery({
    queryKey: key,
    enabled,
    staleTime: 5 * 60_000,
    retry: false,
    queryFn: () => call(api.GET('/v1/me/foundation')),
  });
}

/** The map fetched afresh (after onboarding, whose choice may make the course the student's: `yours`). */
export function fetchFoundationMap(qc: QueryClient) {
  return qc.fetchQuery({ queryKey: key, staleTime: 0, retry: false, queryFn: () => call(api.GET('/v1/me/foundation')) });
}

/** A lesson as a student reads it. */
export function useFoundationLesson(lessonId: string) {
  return useQuery({
    queryKey: [...key, 'lesson', lessonId],
    retry: false,
    staleTime: 5 * 60_000,
    queryFn: () => call(api.GET('/v1/me/foundation/lessons/{lessonId}', { params: { path: { lessonId } } })),
  });
}

/** A lesson as a teacher reads it: the teacher's notes, every hint, solution and answer. */
export function useTeacherFoundationLesson(lessonId: string) {
  return useQuery({
    queryKey: [...key, 'teacher', lessonId],
    retry: false,
    staleTime: 5 * 60_000,
    queryFn: () => call(api.GET('/v1/teacher/foundation/lessons/{lessonId}', { params: { path: { lessonId } } })),
  });
}

/**
 * A "your turn" exercise's hint, solution and answer, asked for once when the
 * student first opens the hint or the solution (enabled), then kept.
 */
export function useReveal(lessonId: string, itemId: string, enabled: boolean) {
  return useQuery({
    queryKey: [...key, 'reveal', lessonId, itemId],
    enabled,
    retry: false,
    staleTime: Infinity,
    queryFn: () => call(api.GET('/v1/me/foundation/lessons/{lessonId}/items/{itemId}/reveal', { params: { path: { lessonId, itemId } } })),
  });
}

/** Where a lesson stands on the map: its unit, its number of the course's, and the total. */
export function lessonOnMap(map: FoundationMap | undefined, lessonId: string) {
  if (!map) return null;
  const total = map.units.reduce((n, u) => n + u.lessons.length, 0);
  for (const [i, u] of map.units.entries()) {
    const entry = u.lessons.find((l) => l.id === lessonId);
    if (entry) {
      const country = map.countries.find((c) => c.units.includes(u.id)) ?? null;
      return { unit: u, entry, total, unitIndex: i, country, countryIndex: country ? map.countries.indexOf(country) : 0 };
    }
  }
  return null;
}

/**
 * Where a student stands in the course: lessons done of the total, the next
 * lesson to open (the first open one not done) with its unit, and whether
 * every lesson is done. A teacher (no progress) has no next lesson.
 */
export function courseStanding(map: FoundationMap) {
  const lessons = map.units.flatMap((u, unitIndex) => u.lessons.map((l) => ({ lesson: l, unit: u, unitIndex })));
  const total = lessons.length;
  const done = map.done_lessons ?? lessons.filter((x) => x.lesson.state === 'done').length;
  const next = map.done_lessons == null ? null : (lessons.find((x) => x.lesson.state === 'open') ?? null);
  const country = next ? Math.max(0, map.countries.findIndex((c) => c.units.includes(next.unit.id))) : 0;
  return { total, done, next: next ? { ...next, country } : null, complete: map.done_lessons != null && total > 0 && done >= total };
}

/** Every lesson of the map by id (number and title), for links between lessons. */
export function lessonsById(map: FoundationMap | undefined): Map<string, FoundationLessonEntry> {
  return new Map((map?.units ?? []).flatMap((u) => u.lessons.map((l) => [l.id, l] as const)));
}

/** "Students can factor …" becomes "You can factor …". */
export const asGoal = (objective: string) => objective.replace(/^Students can /, 'You can ');

/** Plain words from text with maths, for titles outside the reader (which alone loads KaTeX). */
export const plainText = (src: string) => src.replace(/\\\(|\\\)|\\\[|\\\]|\*\*/g, '').replace(/\s+/g, ' ').trim();

// --- Answers and practice (Phase 3) ---------------------------------------

/** The marker is down: nothing typed is lost, nothing is used up; try again in a minute. */
export const isMarkerDown = (e: unknown) => e instanceof ApiError && e.code === 'marker_unavailable';

/**
 * How the server reads a typed answer (the live preview under a field).
 * Debounced by the caller; a 429 or 503 is thrown like any error and the
 * field just shows no preview.
 */
export function previewAnswer(kind: InputKind, text: string, signal?: AbortSignal): Promise<Reading> {
  return call(api.POST('/v1/me/foundation/preview', { body: { kind, text }, signal }));
}

/** Checks a "your turn" exercise: any number of tries, nothing counts. */
export function checkTry(lessonId: string, itemId: string, parts: string[]): Promise<TryResult> {
  return call(api.POST('/v1/me/foundation/lessons/{lessonId}/items/{itemId}/check', { params: { path: { lessonId, itemId } }, body: { parts } }));
}

const attemptKey = (id: string) => ['foundation-attempt', id] as const;

/** A finished attempt changes the map, the lesson's progress and the XP. */
function afterFinish(qc: QueryClient, a: Attempt) {
  if (!a.finished_at) return;
  void qc.invalidateQueries({ queryKey: key });
  void qc.invalidateQueries({ queryKey: ['gamification'] });
}

/** One of the student's attempts. */
export function useAttempt(id: string) {
  return useQuery({
    queryKey: attemptKey(id),
    retry: false,
    queryFn: () => call(api.GET('/v1/me/foundation/attempts/{attemptId}', { params: { path: { attemptId: id } } })),
  });
}

/** Starts a practice (or returns the open one): a lesson's part, a checkpoint (the unit) or a month test. */
export function useStartAttempt() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ kind, place }: { kind: PracticeKind; place: string }) => call(api.POST('/v1/me/foundation/attempts', { body: { kind, place } })),
    onSuccess: (a) => {
      qc.setQueryData(attemptKey(a.id), a);
      // The lesson's practice now says "in progress".
      void qc.invalidateQueries({ queryKey: key });
    },
  });
}

/** Every call on an attempt answers the whole attempt: it replaces the copy here. */
export function useAttemptCalls(id: string) {
  const qc = useQueryClient();
  const put = (a: Attempt) => {
    qc.setQueryData(attemptKey(id), a);
    afterFinish(qc, a);
    return a;
  };
  const path = { params: { path: { attemptId: id } } };
  return {
    check: (itemId: string, parts: string[]) => call(api.POST('/v1/me/foundation/attempts/{attemptId}/items/{itemId}/check', { params: { path: { attemptId: id, itemId } }, body: { parts } })).then(put),
    self: (itemId: string, right: boolean) => call(api.POST('/v1/me/foundation/attempts/{attemptId}/items/{itemId}/self', { params: { path: { attemptId: id, itemId } }, body: { right } })).then(put),
    /** A test's answers as they go: nothing is marked. Not put in the cache, so typing isn't overwritten. */
    save: (answers: Record<string, string[]>, seconds: Record<string, number>) => call(api.PUT('/v1/me/foundation/attempts/{attemptId}/answers', { ...path, body: { answers, seconds } })),
    submit: (answers: Record<string, string[]>, seconds: Record<string, number>) => call(api.POST('/v1/me/foundation/attempts/{attemptId}/submit', { ...path, body: { answers, seconds } })).then(put),
  };
}

// --- Teachers ---------------------------------------------------------------

const teacherKey = ['foundation-teacher'] as const;

/** The teacher's Foundation groups with a lesson today, with their lesson ("Today: lesson 7"). */
export function useFoundationToday(enabled = true) {
  return useQuery({
    queryKey: [...teacherKey, 'today'],
    enabled,
    retry: false,
    staleTime: 60_000,
    queryFn: () => call(api.GET('/v1/teacher/foundation/today')),
  });
}

/** A group's place in the course, its students × lessons, and its due dates (409 not_foundation_group for other groups). */
export function useFoundationGroup(groupId: number, enabled = true) {
  return useQuery({
    queryKey: [...teacherKey, 'group', groupId],
    enabled,
    retry: false,
    queryFn: () => call(api.GET('/v1/teacher/groups/{groupId}/foundation', { params: { path: { groupId } } })),
  });
}

/** "Today is lesson N": the group's new anchor. */
export function useSetPosition(groupId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (lesson: number) => call(api.PUT('/v1/teacher/groups/{groupId}/foundation/position', { params: { path: { groupId } }, body: { lesson } })),
    onSuccess: () => void qc.invalidateQueries({ queryKey: teacherKey }),
  });
}

/** A student's attempts and answers, read only. */
export function useFoundationStudent(groupId: number, clientId: number) {
  return useQuery({
    queryKey: [...teacherKey, 'student', groupId, clientId],
    retry: false,
    queryFn: () => call(api.GET('/v1/teacher/groups/{groupId}/foundation/students/{clientId}', { params: { path: { groupId, clientId } } })),
  });
}

/** Sets (or moves) a due date for a lesson's core homework, a checkpoint or a month test. */
export function useSetDue(groupId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { kind: DueKind; place: string; due_at: string }) => call(api.POST('/v1/teacher/groups/{groupId}/foundation/due-dates', { params: { path: { groupId } }, body })),
    onSuccess: () => void qc.invalidateQueries({ queryKey: [...teacherKey, 'group', groupId] }),
  });
}

export function useDeleteDue(groupId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (dueId: string) => call(api.DELETE('/v1/teacher/groups/{groupId}/foundation/due-dates/{dueId}', { params: { path: { groupId, dueId } } })),
    onSuccess: () => void qc.invalidateQueries({ queryKey: [...teacherKey, 'group', groupId] }),
  });
}

/** What a practice is called, for titles and lists. */
export const KIND_NAME: Record<PracticeKind, string> = {
  warm_up: 'Warm-up',
  classwork: 'Class work',
  homework_core: 'Homework',
  homework_extra: 'Extra homework',
  level_check: 'Level check',
  extra_practice: 'More practice',
  checkpoint: 'Stop checkpoint',
  month_test: 'Month test',
};
