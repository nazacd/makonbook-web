import { ArrowLeft, ClipboardCheck, Eye, Lock as LockIcon, Users } from 'lucide-react';
import { useMemo, useState, type ReactNode } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';

import { ApiError } from '@/api/client';
import { describeError } from '@/api/errors';
import { courseStanding, isAbsent, lessonsById, plainText, stopTitle, useFoundationGroup, useFoundationMap, type FlowState, type FoundationMap as Course, type FoundationLessonEntry, type FoundationTest, type FoundationUnit, type GroupFoundation, type LockReason } from '@/api/foundation';
import { useMe } from '@/api/queries';
import { Notice } from '@/components/Notice';
import { Skeleton } from '@/components/States';
import { groupTitle } from '@/components/TeacherGroupRow';
import { Modal } from '@/components/ui';
import { parseClassName } from '@/lib/groups';
import { useTitle } from '@/lib/title';
import type { MapCountry } from '@/screens/roadmap/journey';
import { ExtraNode, Journey, MapChip, StopNode, TestNode, type ContinueTo, type NodeState } from '@/screens/roadmap/JourneyMap';

import { flowHere, FlowPanel } from './Flow';
import { checkState, LockNotice, lockWords, TestRow, testDetail, testsAfter, unitLock, unitState, type Lock } from './route';

// "/foundation": the Foundation Math course (spec 41) on the roadmaps' map
// (JourneyMap): the route's countries with their walls and gates, the 12
// university stops on the dotted path, each month's test on the path after
// its last stop, and the group's extra stops (spec 42.5) as small teal
// nodes right after the stop of the lesson they follow. A stop opens its
// page (`FoundationStop`: its lessons and checkpoint); an extra stop opens
// its own (`ExtraStop`). A lesson is done, open or locked: `not_started`
// until the group's teacher starts it (or marks the place before it done),
// `previous_lesson` without a group until the lesson before is done,
// `enrolled_only` for a free account past its first lessons. Continue goes
// to the first open place not done, in the flow's order.
//
// Teachers see the same map without progress, every lesson open. With
// `?group=<id>` (a group's Foundation tab links here) the map shows that
// group: its place lit on the path, its extra stops, and its lesson flow at
// the bottom with Start learning, Confirm done, Add extra stop and Undo.

export function FoundationMap() {
  useTitle('Foundation Math');
  const map = useFoundationMap();
  if (map.isPending) return <Skeleton height={640} radius={20} />;
  if (map.isError)
    return (
      <div className="mx-auto w-full max-w-[900px]">
        <Link to="/roadmaps" className="t-subhead mb-3 inline-flex items-center gap-1.5 font-semibold text-ink-2 hover:text-ink">
          <ArrowLeft size={16} aria-hidden="true" /> Roadmaps
        </Link>
        <Notice tone={isAbsent(map.error) ? 'info' : 'error'} message={isAbsent(map.error) ? 'This course isn’t open yet. It will appear here when it is.' : describeError(map.error)} />
      </div>
    );
  return map.data.done_lessons == null ? <TeacherJourney course={map.data} /> : <CourseJourney course={map.data} group={null} />;
}

/** An extra stop as the map draws it. */
type Extra = { id: string; number: number | null; lesson: number; state: NodeState; groupState: FlowState; lock: LockReason | null };
/** A place on the map: a stop, a month test after its stop, or an extra stop after its lesson's stop. */
type Item = { unit: FoundationUnit; test: FoundationTest | null; extra: Extra | null };

/** The teacher's groups that may be Foundation groups (the API decides: any other answers not_foundation_group). */
function useMaybeFoundationGroups() {
  const groups = useMe().data?.groups ?? [];
  return groups.filter((g) => {
    const n = parseClassName(g.name, g.discipline);
    return n.subject !== 'English' && (n.level == null || n.level === 'foundation');
  });
}

function TeacherJourney({ course }: { course: Course }) {
  const [params, setParams] = useSearchParams();
  const groups = useMaybeFoundationGroups();
  const gid = Number(params.get('group')) || 0;
  const g = useFoundationGroup(gid, gid > 0);
  const choose = (id: number) => setParams(id ? { group: String(id) } : {}, { replace: true });
  const picker =
    groups.length > 0 ? (
      <label className="inline-flex max-w-full items-center gap-1.5 rounded-full bg-white/12 py-0.5 pl-2.5 pr-1 text-[12px] font-semibold text-white/90 backdrop-blur">
        <Users size={13} aria-hidden="true" />
        <span className="sr-only">Show a group on the map</span>
        <select value={gid || ''} onChange={(e) => choose(Number(e.target.value))} className="min-w-0 max-w-[230px] truncate rounded-full bg-transparent py-0.5 pr-1 text-[12px] font-semibold text-white outline-none [&>option]:text-[#10131a]">
          <option value="">No group: every lesson</option>
          {groups.map((x) => (
            <option key={x.id} value={x.id}>
              {groupTitle(x)}
            </option>
          ))}
        </select>
      </label>
    ) : null;
  const problem = gid > 0 && g.isError ? (g.error instanceof ApiError && (g.error.code === 'not_foundation_group' || g.error.code === 'not_course_group') ? 'This group studies another course.' : describeError(g.error)) : null;
  return <CourseJourney course={course} group={gid > 0 && g.isSuccess ? { id: gid, data: g.data } : null} picker={picker} problem={problem} />;
}

/** A lesson's state for a teacher looking at a group: done in the group's flow, else open (a teacher opens everything). */
const flowNode = (s: FlowState | undefined): NodeState => (s === 'done' ? 'done' : 'open');

function CourseJourney({ course, group, picker, problem }: { course: Course; group: { id: number; data: GroupFoundation } | null; picker?: ReactNode; problem?: string | null }) {
  const navigate = useNavigate();
  const teacher = course.done_lessons == null;
  const [locked, setLocked] = useState<{ lock: Lock; what: 'lesson' | 'extra stop' } | null>(null);
  const [test, setTest] = useState<FoundationTest | null>(null);
  const [manage, setManage] = useState(false);
  const st = courseStanding(course);
  const lessons = lessonsById(course);
  const g = group?.data ?? null;
  const groupStates = useMemo(() => new Map((g?.lessons ?? []).map((l) => [l.id, l.group_state])), [g]);

  // Each lesson's extra stops: the student's from the map, a teacher's from the group's page.
  const extrasOf = useMemo(() => {
    const out = new Map<string, Extra[]>();
    if (g) {
      for (const x of g.extra_stops) {
        if (x.removed_at) continue;
        const list = out.get(x.lesson_id) ?? [];
        list.push({ id: x.id, number: x.number, lesson: x.lesson, state: flowNode(x.state), groupState: x.state, lock: null });
        out.set(x.lesson_id, list);
      }
    } else
      for (const u of course.units)
        for (const l of u.lessons)
          out.set(
            l.id,
            (l.extra_stops ?? []).map((x) => ({ id: x.id, number: x.number, lesson: l.number, state: x.state, groupState: x.group_state, lock: x.lock })),
          );
    return out;
  }, [course, g]);

  // Each country's stops, the extra stops after a stop's lessons, and a month test after the stop whose lesson it follows.
  const countries = useMemo<MapCountry<Item>[]>(() => {
    const units = new Map(course.units.map((u) => [u.id, u]));
    const placed = new Set<string>();
    const out: MapCountry<Item>[] = course.countries.map((c) => {
      const list = c.units.map((id) => units.get(id)).filter((u): u is FoundationUnit => !!u);
      return {
        name: c.name,
        code: c.code,
        locked: list[0]?.lessons[0]?.lock === 'enrolled_only',
        nodes: list.flatMap((u) => [
          { key: u.id, kind: 'stop' as const, item: { unit: u, test: null, extra: null } },
          ...u.lessons.flatMap((l) => (extrasOf.get(l.id) ?? []).map((x) => ({ key: `extra-${x.id}`, kind: 'extra' as const, item: { unit: u, test: null, extra: x } }))),
          ...testsAfter(course, u).map((t) => {
            placed.add(t.id);
            return { key: `test-${t.id}`, kind: 'test' as const, item: { unit: u, test: t, extra: null } };
          }),
        ]),
      };
    });
    // A test whose lesson isn't on the route goes at the end.
    const last = out[out.length - 1];
    const lastUnit = course.units[course.units.length - 1];
    if (last && lastUnit) for (const t of course.tests) if (!placed.has(t.id)) last.nodes.push({ key: `test-${t.id}`, kind: 'test', item: { unit: lastUnit, test: t, extra: null } });
    return out;
  }, [course, extrasOf]);

  // The flow's order: each lesson, then its extra stops.
  const sequence = course.units.flatMap((unit) => unit.lessons.flatMap((lesson) => [{ lesson, unit, extra: null as Extra | null }, ...(extrasOf.get(lesson.id) ?? []).map((extra) => ({ lesson, unit, extra }))]));
  const countryOf = (u: FoundationUnit) => Math.max(0, course.countries.findIndex((c) => c.units.includes(u.id)));

  // A student goes on with the first open place they haven't done.
  const next = teacher ? null : (sequence.find((x) => (x.extra ? x.extra.state === 'open' : x.lesson.state === 'open')) ?? null);
  // A teacher with a group: the group's place.
  const here = g ? flowHere(g.flow) : null;
  const herePlace = here?.place ?? null;
  const hereKey = herePlace ? (herePlace.kind === 'extra_stop' ? `extra-${herePlace.id}` : (course.units.find((u) => u.lessons.some((l) => l.id === herePlace.lesson_id))?.id ?? null)) : null;

  const currentKey = teacher ? hereKey : next ? (next.extra ? `extra-${next.extra.id}` : next.unit.id) : null;
  const lastDone = [...course.units].reverse().find((u) => (g ? u.lessons.every((l) => groupStates.get(l.id) === 'done') : unitState(u) === 'done')) ?? null;

  // Where the student's class is: the place it is learning (a lesson or an extra stop), else the furthest lesson started.
  const classLearning = teacher ? undefined : sequence.find((x) => (x.extra ? x.extra.groupState === 'learning' : x.lesson.group_state === 'learning'));
  const groupLesson = course.group_lesson != null ? [...lessons.values()].find((l) => l.number === course.group_lesson) : undefined;

  const openStop = (u: FoundationUnit) => {
    const lock = unitLock(u);
    if (lock === 'enrolled_only') setLocked({ lock, what: 'lesson' });
    else void navigate(`/foundation/stops/${u.id}`);
  };
  const openExtra = (x: Extra) => {
    if (teacher) {
      if (group) void navigate(`/groups/${group.id}/foundation/extra-stops/${x.id}`);
    } else if (x.state === 'locked') setLocked({ lock: x.lock ?? 'not_started', what: 'extra stop' });
    else void navigate(`/foundation/extra-stops/${x.id}`);
  };

  const classChip = classLearning ? (
    <MapChip icon={<Users size={13} aria-hidden="true" />}>{classLearning.extra ? `Your class is on ${stopTitle(classLearning.extra.number, classLearning.extra.lesson).toLowerCase()}` : `Your class is on lesson ${classLearning.lesson.number}: ${plainText(classLearning.lesson.title)}`}</MapChip>
  ) : groupLesson ? (
    <MapChip icon={<Users size={13} aria-hidden="true" />}>
      Your class is on lesson {groupLesson.number}: {plainText(groupLesson.title)}
    </MapChip>
  ) : null;

  const chips = (
    <>
      {classChip}
      {course.free_lessons != null && <MapChip icon={<LockIcon size={12} aria-hidden="true" />}>Free: first {course.free_lessons} lessons</MapChip>}
      {teacher && picker}
      {teacher && !g && <MapChip icon={<Eye size={13} aria-hidden="true" />}>Teacher’s view: every lesson is open</MapChip>}
    </>
  );

  const continueTo: ContinueTo | null = next
    ? next.extra
      ? {
          university: next.unit.stop.university,
          logo: next.unit.stop.logo_url,
          country: countryOf(next.unit),
          title: stopTitle(next.extra.number, next.extra.lesson),
          subtitle: `Revision of lesson ${next.lesson.number}: ${plainText(next.lesson.title)}`,
          to: `/foundation/extra-stops/${next.extra.id}`,
        }
      : {
          university: next.unit.stop.university,
          logo: next.unit.stop.logo_url,
          country: countryOf(next.unit),
          title: plainText(next.lesson.title),
          subtitle: `Lesson ${next.lesson.number} of ${st.total}, ${next.unit.stop.university}`,
          to: `/foundation/lessons/${next.lesson.id}`,
        }
    : null;

  const footer =
    teacher && group ? (
      <div className="flex w-full max-w-[460px] items-center gap-3 rounded-[18px] border border-white/10 bg-[#0b1426]/90 p-2.5 pl-3.5 shadow-2xl backdrop-blur">
        <div className="min-w-0 flex-1">
          <p className="truncate text-[12px] text-white/65">{here?.finished ? 'Every lesson is done' : herePlace?.state === 'learning' ? 'Learning now' : 'Next to start'}</p>
          <p className="truncate text-[14.5px] font-bold text-white">{herePlace ? plainText(herePlace.title) : 'No lessons yet'}</p>
        </div>
        <button type="button" onClick={() => setManage(true)} className="lift flex h-10 shrink-0 items-center gap-1.5 rounded-full bg-[#f6c343] px-4 text-[14px] font-bold text-[#1a1300] hover:bg-[#ffd25e]">
          Lesson flow
        </button>
      </div>
    ) : problem ? (
      <div className="w-full max-w-[460px] rounded-[18px] border border-white/10 bg-[#0b1426]/90 px-4 py-3 text-[13.5px] text-white/85 shadow-2xl backdrop-blur" role="status">
        {problem}
      </div>
    ) : undefined;

  return (
    <>
      <Journey
        title={course.course.title}
        tag={g ? g.group.name : course.group_name}
        back={{ to: teacher ? (group ? `/groups/${group.id}?tab=foundation` : '/teach/foundation') : '/roadmaps', label: teacher ? (group ? 'Back to the group' : 'Back to the curriculum') : 'Back to roadmaps' }}
        progress={teacher ? null : { done: st.done, total: st.total }}
        total={st.total}
        chips={chips}
        countries={countries}
        currentKey={currentKey}
        reachedKey={currentKey ?? lastDone?.id ?? null}
        complete={g ? !!here?.finished : st.complete}
        goals={!teacher}
        next={continueTo}
        footer={footer}
        renderPlace={(p, current) => {
          const { unit: u, test: t, extra: x } = p.item;
          if (x) {
            const title = `Extra stop${x.number != null ? ` ${x.number}` : ''}`;
            const detail = teacher ? `After lesson ${x.lesson}, ${x.groupState === 'learning' ? 'learning' : x.groupState === 'done' ? 'done' : 'not started'}` : x.state === 'done' ? 'Done' : x.state === 'locked' ? lockWords(x.lock) : x.groupState === 'learning' ? 'Your class is here' : `After lesson ${x.lesson}`;
            return <ExtraNode x={p.x} y={p.y} title={title} detail={detail} state={x.state} current={current} label={`${stopTitle(x.number, x.lesson)}: a revision stop. ${detail}`} onOpen={() => openExtra(x)} />;
          }
          if (t) {
            const state = checkState(t.progress);
            const after = lessons.get(t.after_lesson)?.number;
            const opens = after ? `Opens with lesson ${after}` : 'Locked';
            const detail = t.progress == null ? `${t.questions} questions` : t.progress.best != null ? `Best ${t.progress.best}%` : state === 'locked' ? opens : `${t.questions} questions, ${t.time_limit_minutes} min`;
            return (
              <TestNode
                x={p.x}
                y={p.y}
                title={`Month ${t.month} test`}
                detail={detail}
                state={state}
                label={`Month ${t.month} test, ${t.questions} questions. ${state === 'done' ? `Passed, best ${t.progress?.best ?? 0}%` : state === 'locked' ? opens : 'Open'}`}
                onOpen={() => setTest(t)}
              />
            );
          }
          const state: NodeState = g ? (u.lessons.every((l) => groupStates.get(l.id) === 'done') ? 'done' : 'open') : unitState(u);
          const done = u.lessons.filter((l) => l.state === 'done').length;
          const cp = u.checkpoint.progress;
          const lock = unitLock(u);
          const status = g ? groupWords(u.lessons, groupStates) : state === 'done' ? 'Done' : state === 'open' ? (teacher ? `${u.lessons.length} lessons` : `${done} of ${u.lessons.length} lessons done`) : lockWords(lock);
          const checkpoint = cp?.passed ? '. Checkpoint passed' : cp?.best != null ? `. Checkpoint best ${cp.best}%` : '';
          return (
            <StopNode
              x={p.x}
              y={p.y}
              number={u.number}
              title={plainText(u.title)}
              university={u.stop.university}
              logo={u.stop.logo_url}
              state={state}
              country={p.country}
              current={current}
              label={`Stop ${u.number}: ${plainText(u.title)}, ${u.stop.university}. ${status}${checkpoint}`}
              badge={
                cp && (cp.passed || cp.best != null) ? (
                  <span className={`absolute -bottom-0.5 -right-0.5 flex size-6 items-center justify-center rounded-full border-2 border-[#0d1b33] ${cp.passed ? 'bg-[#22c55e] text-white' : 'bg-[#f6c343] text-[#1a1300]'}`} aria-hidden="true">
                    <ClipboardCheck size={12} strokeWidth={2.5} />
                  </span>
                ) : undefined
              }
              onOpen={() => openStop(u)}
            />
          );
        }}
      />
      {locked && <LockNotice lock={locked.lock} what={locked.what} onClose={() => setLocked(null)} />}
      {test && (
        <Modal title={`Month ${test.month}`} subtitle="A test of the month’s lessons: timed, practice only" onClose={() => setTest(null)} width={480}>
          <TestRow kind="month_test" place={test.id} title={`Month ${test.month} test`} detail={testDetail(test)} progress={test.progress} after={lessons.get(test.after_lesson)?.number} />
          {teacher && <p className="t-footnote mt-3 text-ink-2">Students take it once lesson {lessons.get(test.after_lesson)?.number ?? ''} is open. Set its due date in a group’s Foundation tab.</p>}
        </Modal>
      )}
      {manage && group && (
        <Modal title="Lesson flow" subtitle={group.data.group.name} onClose={() => setManage(false)} width={520}>
          <FlowPanel groupId={group.id} flow={group.data.flow} />
          <Link to={`/groups/${group.id}?tab=foundation`} className="t-footnote mt-3 inline-flex font-bold text-accent hover:underline">
            The group’s progress, extra stops and what happened
          </Link>
        </Modal>
      )}
    </>
  );
}

/** A stop's lessons in a group's flow, in words. */
function groupWords(list: FoundationLessonEntry[], states: Map<string, FlowState>): string {
  const done = list.filter((l) => states.get(l.id) === 'done').length;
  const learning = list.find((l) => states.get(l.id) === 'learning');
  if (done === list.length) return 'The group has done every lesson';
  if (learning) return `The group is learning lesson ${learning.number}`;
  return `The group has done ${done} of ${list.length} lessons`;
}
