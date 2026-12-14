import type { CourseResult, ExamRef, MyCourse, PartKey } from '@/api/termExams';

// What the grades page draws from (spec 35 and 40). The API works out every
// grade; the page only adds up what it was sent, for the figures on top: the
// mean of the current courses' grade points (the GPA), and the results'
// average, best, latest and questions right.

type Kind = ExamRef['kind'];

/** Each part and each kind has one hue (styles.css, --grade-*). */
export const PART_COLOR: Record<PartKey, string> = {
  rating: 'var(--grade-rating)',
  monthly: 'var(--grade-monthly)',
  midterm: 'var(--grade-midterm)',
  final: 'var(--grade-final)',
};
export const KIND_COLOR: Record<Kind, string> = { monthly: PART_COLOR.monthly, midterm: PART_COLOR.midterm, final: PART_COLOR.final };

/** The kinds' pictures (public/grades, made with Higgsfield): a calendar, an hourglass, a cap in laurels. */
export const KIND_ART: Record<Kind, string> = { monthly: '/grades/kind-monthly.webp', midterm: '/grades/kind-midterm.webp', final: '/grades/kind-final.webp' };

export const KIND_SHORT: Record<Kind, string> = { monthly: 'Monthly', midterm: 'Mid-term', final: 'Final' };

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "26 Nov" from "2026-11-26". */
export const dayMonth = (iso: string) => `${Number(iso.slice(8, 10))} ${MONTHS[Number(iso.slice(5, 7)) - 1]}`;

/** "86.5%", "80%". */
export const pct = (n: number) => `${Number.isInteger(n) ? n : n.toFixed(1)}%`;

export type Tone = 'good' | 'primary' | 'watch';
export const toneOf = (percent: number): Tone => (percent >= 80 ? 'good' : percent >= 65 ? 'primary' : 'watch');

/** A result with the course it counts in. */
export type Placed = CourseResult & { group: string };

/** A result that was sat and marked (not missed). */
export const wasSat = (r: CourseResult) => r.status === 'checked' || r.status === 'by_hand';

/** Every result of every course, oldest first. */
export function everyResult(courses: MyCourse[]): Placed[] {
  return courses.flatMap((c) => c.results.map((r) => ({ ...r, group: c.group.name }))).sort((a, b) => a.date.localeCompare(b.date));
}

export type Summary = {
  /** Results sat and marked. */
  sat: Placed[];
  missed: number;
  average: number | null;
  best: Placed | null;
  latest: Placed | null;
  /** The latest less the one before it in the same course, in points. */
  change: number | null;
  right: number;
  asked: number;
};

export function summarise(results: Placed[]): Summary {
  const sat = results.filter(wasSat);
  const missed = results.filter((r) => !wasSat(r)).length;
  const average = sat.length ? sat.reduce((t, r) => t + r.percent, 0) / sat.length : null;
  const best = sat.reduce<Placed | null>((b, r) => (!b || r.percent > b.percent ? r : b), null);
  const latest = sat.at(-1) ?? null;
  const before = latest ? sat.slice(0, -1).findLast((r) => r.group === latest.group) : undefined;
  const marked = sat.filter((r) => r.score !== null && r.maximum !== null && r.maximum > 0);
  return {
    sat,
    missed,
    average,
    best,
    latest,
    change: latest && before ? latest.percent - before.percent : null,
    right: marked.reduce((t, r) => t + (r.score ?? 0), 0),
    asked: marked.reduce((t, r) => t + (r.maximum ?? 0), 0),
  };
}

/** The mean of the grade points of the courses one is in now, or null with none graded. */
export function gpaOf(courses: MyCourse[]): { gpa: number; of: number } | null {
  const graded = courses.filter((c) => c.course.current && c.grade);
  if (!graded.length) return null;
  return { gpa: graded.reduce((t, c) => t + c.grade!.points, 0) / graded.length, of: graded.length };
}

/** "3.15", "1.00". */
export const points = (n: number) => n.toFixed(2);

/** A percent's own digits: "86", "70.4". */
export const digitsOf = (n: number) => (Number.isInteger(Math.round(n * 10) / 10) ? 0 : 1);

