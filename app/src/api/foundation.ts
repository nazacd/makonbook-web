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
// the app shows nothing of the course. Spec 42: one model for every course,
// on the generic paths (`/v1/me/courses/{course}`…; the course is
// FOUNDATION_ID), and the lesson flow the teacher drives (Start learning,
// Confirm done, Add extra stop, Undo) with extra stops the app builds.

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
export type FlowState = Schemas['FoundationFlowState'];
export type Flow = Schemas['FoundationFlow'];
export type FlowPlace = Schemas['FoundationPlace'];
export type FlowAction = Schemas['FoundationFlowAction'];
export type FlowMark = Schemas['FoundationFlowMark'];
export type ExtraStop = Schemas['FoundationExtraStop'];
export type StudentExtraStop = Schemas['FoundationStudentExtraStop'];
export type ExtraStopEntry = Schemas['FoundationExtraStopEntry'];
export type ExtraStopProgress = Schemas['FoundationExtraStopProgress'];
export type LevelCheckProgress = Schemas['FoundationLevelCheckProgress'];
export type LessonChange = Schemas['FoundationLessonChange'];
export type Snapshot = Schemas['FoundationSnapshot'];
/** The homework rule's counts. `done` is newer than the rest: an API that is live already doesn't send it. */
export type HomeworkProgress = Omit<Schemas['FoundationHomeworkProgress'], 'done'> & { done?: number };
/** A lesson's mistakes. `mako_next_at` is newer than the rest, like `done`. */
export type Homework = Omit<Schemas['FoundationHomework'], 'progress' | 'mako_next_at'> & { progress: HomeworkProgress; mako_next_at?: string | null };
export type Mistake = Schemas['FoundationMistake'];
export type MistakeSolution = Schemas['FoundationMistakeSolution'];
export type Worked = MistakeSolution['worked'][number];
export type Explained = Schemas['FoundationExplained'];
export type SimilarProblem = Schemas['FoundationSimilarProblem'];
export type LockReason = NonNullable<Schemas['FoundationLock']>;

/** The course's id in the API (the old roadmap is `math-foundation`). */
export const FOUNDATION_ID = 'math-foundation-v2';
/** The old Foundation Math roadmap, which the course replaces while it is on (spec 41.5). */
export const OLD_FOUNDATION_ID = 'math-foundation';

/** The course on the API's generic paths (spec 42.1); the Foundation aliases mean the same course. */
const C = { course: FOUNDATION_ID };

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
    queryFn: () => call(api.GET('/v1/me/courses/{course}', { params: { path: C } })),
  });
}

/** The map fetched afresh (after onboarding, whose choice may make the course the student's: `yours`). */
export function fetchFoundationMap(qc: QueryClient) {
  return qc.fetchQuery({ queryKey: key, staleTime: 0, retry: false, queryFn: () => call(api.GET('/v1/me/courses/{course}', { params: { path: C } })) });
}

/** A lesson as a student reads it. */
export function useFoundationLesson(lessonId: string) {
  return useQuery({
    queryKey: [...key, 'lesson', lessonId],
    retry: false,
    staleTime: 5 * 60_000,
    queryFn: () => call(api.GET('/v1/me/courses/{course}/lessons/{lessonId}', { params: { path: { ...C, lessonId } } })),
  });
}

/** A lesson as a teacher reads it: the teacher's notes, every hint, solution and answer. */
export function useTeacherFoundationLesson(lessonId: string) {
  return useQuery({
    queryKey: [...key, 'teacher', lessonId],
    retry: false,
    staleTime: 5 * 60_000,
    queryFn: () => call(api.GET('/v1/teacher/courses/{course}/lessons/{lessonId}', { params: { path: { ...C, lessonId } } })),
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
    queryFn: () => call(api.GET('/v1/me/courses/{course}/lessons/{lessonId}/items/{itemId}/reveal', { params: { path: { ...C, lessonId, itemId } } })),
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
  return call(api.POST('/v1/me/courses/{course}/preview', { params: { path: C }, body: { kind, text }, signal }));
}

/** Checks a "your turn" exercise: any number of tries, nothing counts. */
export function checkTry(lessonId: string, itemId: string, parts: string[]): Promise<TryResult> {
  return call(api.POST('/v1/me/courses/{course}/lessons/{lessonId}/items/{itemId}/check', { params: { path: { ...C, lessonId, itemId } }, body: { parts } }));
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
    queryFn: () => call(api.GET('/v1/me/courses/{course}/attempts/{attemptId}', { params: { path: { ...C, attemptId: id } } })),
  });
}

/** Starts a practice (or returns the open one): a lesson's part, a checkpoint (the unit) or a month test. */
export function useStartAttempt() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ kind, place }: { kind: PracticeKind; place: string }) => call(api.POST('/v1/me/courses/{course}/attempts', { params: { path: C }, body: { kind, place } })),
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
  const path = { params: { path: { ...C, attemptId: id } } };
  return {
    check: (itemId: string, parts: string[]) => call(api.POST('/v1/me/courses/{course}/attempts/{attemptId}/items/{itemId}/check', { params: { path: { ...C, attemptId: id, itemId } }, body: { parts } })).then(put),
    self: (itemId: string, right: boolean) => call(api.POST('/v1/me/courses/{course}/attempts/{attemptId}/items/{itemId}/self', { params: { path: { ...C, attemptId: id, itemId } }, body: { right } })).then(put),
    /** A test's answers as they go: nothing is marked. Not put in the cache, so typing isn't overwritten. */
    save: (answers: Record<string, string[]>, seconds: Record<string, number>) => call(api.PUT('/v1/me/courses/{course}/attempts/{attemptId}/answers', { ...path, body: { answers, seconds } })),
    submit: (answers: Record<string, string[]>, seconds: Record<string, number>) => call(api.POST('/v1/me/courses/{course}/attempts/{attemptId}/submit', { ...path, body: { answers, seconds } })).then(put),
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
    queryFn: () => call(api.GET('/v1/teacher/courses/{course}/today', { params: { path: C } })),
  });
}

/** A group's place in the course, its students × lessons, and its due dates (409 not_foundation_group for other groups). */
export function useFoundationGroup(groupId: number, enabled = true) {
  return useQuery({
    queryKey: [...teacherKey, 'group', groupId],
    enabled,
    retry: false,
    queryFn: () => call(api.GET('/v1/teacher/groups/{groupId}/courses/{course}', { params: { path: { ...C, groupId } } })),
  });
}

/**
 * What setting the group's lesson would do (a dry run, spec 42.3): the
 * lessons that become done as taught outside the app, those that reopen, how
 * far the group moves, whether a reason and a manager's review are needed,
 * and the expected end before and after. Read afresh for each lesson picked.
 */
export function useLessonPreview(groupId: number, lesson: string | null) {
  return useQuery({
    queryKey: ['foundation-teacher', 'lesson-preview', groupId, lesson],
    enabled: !!lesson,
    retry: false,
    staleTime: 0,
    gcTime: 0,
    queryFn: () => call(api.POST('/v1/teacher/groups/{groupId}/courses/{course}/flow/lesson/preview', { params: { path: { ...C, groupId } }, body: { lesson: lesson! } })),
  });
}

const flowKey = (groupId: number) => [...teacherKey, 'flow', groupId] as const;

/** The group's lesson flow (spec 42.3): its places in order with their state, what each action applies to now, the log. */
export function useGroupFlow(groupId: number, enabled = true) {
  return useQuery({
    queryKey: flowKey(groupId),
    enabled,
    retry: false,
    queryFn: () => call(api.GET('/v1/teacher/groups/{groupId}/courses/{course}/flow', { params: { path: { ...C, groupId } } })),
  });
}

export type FlowStep = { action: 'start'; place: string } | { action: 'done'; place: string } | { action: 'extra_stop'; after: string } | { action: 'undo'; id: number } | { action: 'set'; lesson: string; reason?: string };

/** The flow's 409s: another teacher (or a second tap) changed it first; the flow is read again. */
export const FLOW_CONFLICTS = new Set(['place_not_ready', 'place_not_learning', 'extra_stop_not_here', 'nothing_to_undo', 'flow_changed']);

/**
 * The teacher's four actions. Each names the place the teacher saw (or the
 * action to undo), so a double tap or another teacher's action in between is
 * refused. The answer is the flow after it; the group's page, Today and the
 * maps are read again (extra stops, lesson states, students' locks).
 */
export function useFlowStep(groupId: number) {
  const qc = useQueryClient();
  const refresh = () => {
    void qc.invalidateQueries({ queryKey: teacherKey });
    void qc.invalidateQueries({ queryKey: key });
  };
  return useMutation({
    mutationFn: async (step: FlowStep): Promise<{ flow: Flow; extraStop: ExtraStop | null; change?: LessonChange }> => {
      const path = { params: { path: { ...C, groupId } } };
      switch (step.action) {
        case 'start':
          return { flow: await call(api.POST('/v1/teacher/groups/{groupId}/courses/{course}/flow/start', { ...path, body: { place: step.place } })), extraStop: null };
        case 'done':
          return { flow: await call(api.POST('/v1/teacher/groups/{groupId}/courses/{course}/flow/done', { ...path, body: { place: step.place } })), extraStop: null };
        case 'extra_stop': {
          const r = await call(api.POST('/v1/teacher/groups/{groupId}/courses/{course}/flow/extra-stops', { ...path, body: { after: step.after } }));
          return { flow: r.flow, extraStop: r.extra_stop };
        }
        case 'undo':
          return { flow: await call(api.POST('/v1/teacher/groups/{groupId}/courses/{course}/flow/undo', { ...path, body: { action: step.id } })), extraStop: null };
        case 'set': {
          const r = await call(api.POST('/v1/teacher/groups/{groupId}/courses/{course}/flow/lesson', { ...path, body: { lesson: step.lesson, ...(step.reason ? { reason: step.reason } : {}) } }));
          return { flow: r.flow!, extraStop: null, change: r };
        }
      }
    },
    onSuccess: ({ flow }) => {
      qc.setQueryData(flowKey(groupId), flow);
      qc.setQueryData<GroupFoundation>([...teacherKey, 'group', groupId], (g) => (g ? { ...g, flow } : g));
      refresh();
    },
    onError: (e) => {
      if (e instanceof ApiError && e.code && FLOW_CONFLICTS.has(e.code)) refresh();
    },
  });
}

/** A student's attempts and answers, read only. */
export function useFoundationStudent(groupId: number, clientId: number) {
  return useQuery({
    queryKey: [...teacherKey, 'student', groupId, clientId],
    retry: false,
    queryFn: () => call(api.GET('/v1/teacher/groups/{groupId}/courses/{course}/students/{clientId}', { params: { path: { ...C, groupId, clientId } } })),
  });
}

/** Sets (or moves) a due date for a lesson's core homework, a checkpoint or a month test. */
export function useSetDue(groupId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { kind: DueKind; place: string; due_at: string }) => call(api.POST('/v1/teacher/groups/{groupId}/courses/{course}/due-dates', { params: { path: { ...C, groupId } }, body })),
    onSuccess: () => void qc.invalidateQueries({ queryKey: [...teacherKey, 'group', groupId] }),
  });
}

export function useDeleteDue(groupId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (dueId: string) => call(api.DELETE('/v1/teacher/groups/{groupId}/courses/{course}/due-dates/{dueId}', { params: { path: { ...C, groupId, dueId } } })),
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
  stop_review: 'Review',
  stop_fresh: 'Fresh set',
  stop_level_check: 'New level check',
  homework_similar: 'Similar problem',
};

/** A practice that is a test, handed in whole (the rest are checked one by one). */
export const isTestKind = (k: PracticeKind) => k === 'level_check' || k === 'stop_level_check' || k === 'checkpoint' || k === 'month_test';
/** An extra stop's practice: its `place` is the stop's id. */
export const isStopKind = (k: PracticeKind): k is 'stop_review' | 'stop_fresh' | 'stop_level_check' => k === 'stop_review' || k === 'stop_fresh' || k === 'stop_level_check';

// --- Homework mistakes (spec 43) ------------------------------------------
// A core homework exercise that ended wrong after its two tries is a mistake
// to revise: its solution opened, gone over with Mako (`mako_required`: an
// enrolled student), then three similar problems right (or none left). The
// rule and every count are the server's.

/** The homework rule's counts, or null from an API that doesn't have it yet. */
export const homeworkOf = (p: { homework?: HomeworkProgress } | null | undefined): HomeworkProgress | null => p?.homework ?? null;
/** Mistakes still to finish. An API without `done` says only how many are revised and how many have their similar problems done, which may be different mistakes: the larger rest then. */
export const mistakesLeft = (h: HomeworkProgress) => Math.max(0, h.mistakes - (h.done ?? Math.min(h.revised, h.similar_done)));
export const mistakesPath = (lessonId: string, itemId?: string) => `/foundation/lessons/${lessonId}/mistakes${itemId ? `?mistake=${itemId}` : ''}`;
/** A similar problem's place is `<lesson>/<the mistake's exercise>`. */
export function similarPlace(place: string): { lesson: string; item: string } {
  const at = place.indexOf('/');
  return at < 0 ? { lesson: place, item: '' } : { lesson: place.slice(0, at), item: place.slice(at + 1) };
}

const homeworkKey = (lessonId: string) => [...key, 'homework', lessonId] as const;

/** A lesson's homework mistakes, each with its three steps, and the exercises with their answers. */
export function useHomework(lessonId: string, enabled = true) {
  return useQuery({
    queryKey: homeworkKey(lessonId),
    enabled,
    retry: false,
    queryFn: (): Promise<Homework> => call(api.GET('/v1/me/courses/{course}/lessons/{lessonId}/homework', { params: { path: { ...C, lessonId } } })),
  });
}

/**
 * The three steps' calls. Each answers the mistake as it now stands, which
 * replaces the copy here at once; the lesson's counts (and the map's) are
 * read again after it.
 */
function putMistake<T extends { mistake: Mistake }>(qc: QueryClient, lessonId: string, r: T): T {
  qc.setQueryData<Homework>(homeworkKey(lessonId), (h) => (h ? { ...h, mistakes: h.mistakes.map((m) => (m.item === r.mistake.item ? r.mistake : m)) } : h));
  void qc.invalidateQueries({ queryKey: key });
  return r;
}

const mistakePath = (lessonId: string, itemId: string) => ({ params: { path: { ...C, lessonId, itemId } } });

/**
 * A mistake's solution. Asked for only by `refetch` (a press), since opening
 * it is the student's step one; then kept while the app is open.
 */
export function useMistakeSolution(lessonId: string, itemId: string) {
  const qc = useQueryClient();
  return useQuery({
    queryKey: ['foundation-mistake', lessonId, itemId, 'solution'],
    enabled: false,
    retry: false,
    staleTime: Infinity,
    queryFn: () => call(api.POST('/v1/me/courses/{course}/lessons/{lessonId}/homework/mistakes/{itemId}/solution', mistakePath(lessonId, itemId))).then((r) => putMistake(qc, lessonId, r)),
  });
}

/**
 * Mako goes over a mistake: up to a minute, asked by `refetch` (a press). A
 * query and not a mutation, so that one request is out at a time whatever is
 * pressed, and a student who leaves the page and comes back still finds him
 * thinking, or his words. Asked again, the kept explanation comes back and
 * costs nothing.
 */
export function useMakoExplains(lessonId: string, itemId: string) {
  const qc = useQueryClient();
  return useQuery({
    queryKey: ['foundation-mistake', lessonId, itemId, 'mako'],
    enabled: false,
    retry: false,
    staleTime: Infinity,
    gcTime: 60 * 60_000,
    queryFn: () => call(api.POST('/v1/me/courses/{course}/lessons/{lessonId}/homework/mistakes/{itemId}/mako', mistakePath(lessonId, itemId))).then(
        (r) => putMistake(qc, lessonId, r),
        (e: unknown) => {
          if (e instanceof ApiError && e.code === 'tutor_limit' && e.detail?.next_at) qc.setQueryData(makoLimitKey, e.detail.next_at);
          throw e;
        },
      ),
  });
}

const makoLimitKey = ['foundation-mistake', 'mako-again'] as const;

/**
 * When Mako can be asked again, once the student's questions for the day are
 * used up; null before that and when the time has come. The lesson's
 * homework says it when the page loads; else his own refusal did, which is
 * kept for every mistake while the app is open.
 */
export function useMakoLimit(now: number, homework: Homework | undefined): string | null {
  const refused = useQuery<string | null>({ queryKey: makoLimitKey, enabled: false, staleTime: Infinity, gcTime: Infinity, queryFn: () => null }).data;
  return [homework?.mako_next_at, refused].find((at) => !!at && Date.parse(at) > now) ?? null;
}

/** The next similar problem of a mistake (or the open one); no attempt when none is left. */
export function useNextSimilar(lessonId: string, itemId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => call(api.POST('/v1/me/courses/{course}/lessons/{lessonId}/homework/mistakes/{itemId}/similar', mistakePath(lessonId, itemId))),
    onSuccess: (r) => {
      if (r.attempt) qc.setQueryData(attemptKey(r.attempt.id), r.attempt);
      putMistake(qc, lessonId, r);
    },
    onError: (e) => {
      // Finished already, on another device: read it again.
      if (e instanceof ApiError && e.code === 'similar_done') void qc.invalidateQueries({ queryKey: key });
    },
  });
}

// --- Extra stops (spec 42.5) ----------------------------------------------

/** Every extra stop on a student's map, with the lesson it follows. */
export function extraStopsOf(map: FoundationMap | undefined): { stop: ExtraStopEntry; lesson: FoundationLessonEntry; unit: FoundationUnit }[] {
  return (map?.units ?? []).flatMap((unit) => unit.lessons.flatMap((lesson) => (lesson.extra_stops ?? []).map((stop) => ({ stop, lesson, unit }))));
}

/** "Extra stop 1 after lesson 5". */
export const stopTitle = (number: number | null, lesson: number) => (number != null ? `Extra stop ${number} after lesson ${lesson}` : `Extra stop after lesson ${lesson}`);

/** A student's extra stop: its lesson, its three parts' sizes, whether it is open, the student's progress. */
export function useStudentExtraStop(stopId: string) {
  return useQuery({
    queryKey: [...key, 'extra-stop', stopId],
    retry: false,
    queryFn: () => call(api.GET('/v1/me/courses/{course}/extra-stops/{stopId}', { params: { path: { ...C, stopId } } })),
  });
}

/** An extra stop as its group's teachers see it: every exercise with its answer, and how often the group missed each review exercise. */
export function useTeacherExtraStop(groupId: number, stopId: string) {
  return useQuery({
    queryKey: ['foundation-teacher', 'extra-stop', groupId, stopId],
    retry: false,
    queryFn: () => call(api.GET('/v1/teacher/groups/{groupId}/courses/{course}/extra-stops/{stopId}', { params: { path: { ...C, groupId, stopId } } })),
  });
}
