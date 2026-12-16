import { useQuery } from '@tanstack/react-query';

import { api, ApiError, call } from './client';
import type { components } from './schema';

// The Foundation Math course (makonbook-api docs/platform-spec.md, section
// 41): 36 lessons in 12 units, each unit a university stop, written as steps
// of blocks with worked examples, "your turn" exercises and mistake boxes.
// Phase 2 is read only: the map, the lesson reader and the teacher's view.
// The API filters on the server: a student gets no teacher notes and no
// answers but those of worked examples; "your turn" hints and solutions come
// one item at a time from the reveal endpoint. While the server's
// FOUNDATION_V2 is off (or nothing is imported) every call answers 404, and
// the app shows nothing of the course.

type Schemas = components['schemas'];

export type FoundationMap = Schemas['FoundationMap'];
export type FoundationUnit = Schemas['FoundationUnit'];
export type FoundationLessonEntry = Schemas['FoundationLessonEntry'];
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

/** The course's id in the API (the old roadmap is `math-foundation`). */
export const FOUNDATION_ID = 'math-foundation-v2';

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

/** Every lesson of the map by id (number and title), for links between lessons. */
export function lessonsById(map: FoundationMap | undefined): Map<string, FoundationLessonEntry> {
  return new Map((map?.units ?? []).flatMap((u) => u.lessons.map((l) => [l.id, l] as const)));
}

/** "Students can factor …" becomes "You can factor …". */
export const asGoal = (objective: string) => objective.replace(/^Students can /, 'You can ');

/** Plain words from text with maths, for titles outside the reader (which alone loads KaTeX). */
export const plainText = (src: string) => src.replace(/\\\(|\\\)|\\\[|\\\]|\*\*/g, '').replace(/\s+/g, ' ').trim();
