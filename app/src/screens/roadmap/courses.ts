import { courseStanding, FOUNDATION_ID, OLD_FOUNDATION_ID, plainText, useFoundationMap, type FoundationMap } from '@/api/foundation';
import { useRoadmaps, type RoadmapSummary } from '@/api/roadmaps';

// The student's courses as Roadmaps and the dashboard show them: their
// roadmaps, and the new Foundation Math course (spec 41) in the place of the
// old `math-foundation` roadmap for whoever has it (their group's course or
// their onboarding choice: the course's `yours`). While the course is live
// the API leaves the old roadmap out of the list; while it answers 404 (the
// server has it off) the old roadmap shows as before.

export type Course = { kind: 'roadmap'; id: string; r: RoadmapSummary } | { kind: 'foundation'; id: string; group: string | null; map: FoundationMap };

/** What a course's card and the dashboard's widget show. */
export type CourseSummary = {
  id: string;
  to: string;
  title: string;
  subject: 'math' | 'english';
  group: string | null;
  /** "Free: first 2 stops", "Free: first 3 lessons", or null. */
  free: string | null;
  done: number;
  total: number;
  stopsDone: number;
  stops: number;
  /** The current stop and where Continue goes; null when there's nothing to open. */
  current: { unit: string; university: string; to: string } | null;
};

export function useCourses(enabled = true) {
  const list = useRoadmaps(enabled);
  const map = useFoundationMap(enabled);
  const isPending = list.isPending || (enabled && map.isPending);
  let data: Course[] | undefined;
  if (!isPending && list.data) {
    const old = list.data.find((r) => r.id === OLD_FOUNDATION_ID);
    const on = map.isSuccess;
    // `old` too: an API from before `yours` still lists the old roadmap.
    const foundation: Course[] = on && (map.data.yours || old) ? [{ kind: 'foundation', id: FOUNDATION_ID, group: map.data.group_name ?? old?.group_name ?? null, map: map.data }] : [];
    data = [...foundation, ...list.data.filter((r) => !(on && r.id === OLD_FOUNDATION_ID)).map((r): Course => ({ kind: 'roadmap', id: r.id, r }))];
  }
  return { isPending, isError: list.isError, error: list.error, data };
}

/**
 * Whether `/roadmaps/{id}` is the old Foundation roadmap while the new course
 * is on (its pages then lead to the new course): null while asking.
 */
export function useOldFoundation(id: string): boolean | null {
  const old = id === OLD_FOUNDATION_ID;
  const map = useFoundationMap(old);
  if (!old) return false;
  if (map.isPending) return null;
  return map.isSuccess;
}

export function summarize(c: Course): CourseSummary {
  if (c.kind === 'roadmap') {
    const r = c.r;
    return {
      id: r.id,
      to: `/roadmaps/${r.id}`,
      title: r.title,
      subject: r.subject,
      group: r.group_name,
      free: r.free_units != null ? `Free: first ${r.free_units} stops` : null,
      done: r.lessons_done,
      total: r.lessons_total,
      stopsDone: r.units_done,
      stops: r.units_total,
      current: r.current ? { unit: r.current.unit_title, university: r.current.university, to: `/roadmaps/${r.id}/lessons/${r.current.lesson_id}` } : null,
    };
  }
  const m = c.map;
  const st = courseStanding(m);
  return {
    id: c.id,
    to: '/foundation',
    title: m.course.title,
    subject: 'math',
    group: c.group,
    free: m.free_lessons != null ? `Free: first ${m.free_lessons} lessons` : null,
    done: st.done,
    total: st.total,
    stopsDone: m.units.filter((u) => u.lessons.length > 0 && u.lessons.every((l) => l.state === 'done')).length,
    stops: m.units.length,
    current: st.next ? { unit: plainText(st.next.unit.title), university: st.next.unit.stop.university, to: `/foundation/lessons/${st.next.lesson.id}` } : null,
  };
}
