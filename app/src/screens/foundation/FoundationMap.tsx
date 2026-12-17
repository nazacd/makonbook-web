import { ArrowLeft, ClipboardCheck, Eye, Lock as LockIcon, Users } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router';

import { describeError } from '@/api/errors';
import { courseStanding, isAbsent, lessonsById, plainText, useFoundationMap, type FoundationMap as Course, type FoundationTest, type FoundationUnit } from '@/api/foundation';
import { Notice } from '@/components/Notice';
import { Skeleton } from '@/components/States';
import { Modal } from '@/components/ui';
import { useTitle } from '@/lib/title';
import type { MapCountry } from '@/screens/roadmap/journey';
import { Journey, MapChip, StopNode, TestNode } from '@/screens/roadmap/JourneyMap';

import { checkState, LockNotice, TestRow, testDetail, testsAfter, unitLock, unitState, type Lock } from './route';

// "/foundation": the Foundation Math course (spec 41) on the roadmaps' map
// (JourneyMap): the route's countries with their walls and gates, the 12
// university stops on the dotted path, and each month's test on the path
// after its last stop. A stop opens its page (`FoundationStop`: its lessons
// and checkpoint); a stop a free account can't enter says so. A lesson is
// done, open or locked: `previous_lesson` until the lesson before is done or
// the class reaches it, `enrolled_only` for a free account past its first
// lessons. Continue goes to the next open lesson. Teachers see the same map
// without progress.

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
  return <CourseJourney course={map.data} />;
}

/** A place on the map: a stop, or a month test after its stop. */
type Item = { unit: FoundationUnit; test: FoundationTest | null };

function CourseJourney({ course }: { course: Course }) {
  const navigate = useNavigate();
  const teacher = course.done_lessons == null;
  const [locked, setLocked] = useState<Lock | null>(null);
  const [test, setTest] = useState<FoundationTest | null>(null);
  const st = courseStanding(course);
  const lessons = lessonsById(course);

  // Each country's stops, and a month test after the stop whose lesson it follows.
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
          { key: u.id, kind: 'stop' as const, item: { unit: u, test: null } },
          ...testsAfter(course, u).map((t) => {
            placed.add(t.id);
            return { key: `test-${t.id}`, kind: 'test' as const, item: { unit: u, test: t } };
          }),
        ]),
      };
    });
    // A test whose lesson isn't on the route goes at the end.
    const last = out[out.length - 1];
    const lastUnit = course.units[course.units.length - 1];
    if (last && lastUnit) for (const t of course.tests) if (!placed.has(t.id)) last.nodes.push({ key: `test-${t.id}`, kind: 'test', item: { unit: lastUnit, test: t } });
    return out;
  }, [course]);

  const currentKey = st.next?.unit.id ?? null;
  const lastDone = [...course.units].reverse().find((u) => unitState(u) === 'done') ?? null;
  const groupLesson = course.group_lesson != null ? [...lessons.values()].find((l) => l.number === course.group_lesson) : undefined;

  const openStop = (u: FoundationUnit) => {
    if (unitLock(u) === 'enrolled_only') setLocked('enrolled_only');
    else void navigate(`/foundation/stops/${u.id}`);
  };

  const chips =
    groupLesson || course.free_lessons != null || teacher ? (
      <>
        {groupLesson && (
          <MapChip icon={<Users size={13} aria-hidden="true" />}>
            Your class is on lesson {groupLesson.number}: {plainText(groupLesson.title)}
          </MapChip>
        )}
        {course.free_lessons != null && <MapChip icon={<LockIcon size={12} aria-hidden="true" />}>Free: first {course.free_lessons} lessons</MapChip>}
        {teacher && <MapChip icon={<Eye size={13} aria-hidden="true" />}>Teacher’s view: every lesson is open</MapChip>}
      </>
    ) : undefined;

  return (
    <>
      <Journey
        title={course.course.title}
        tag={course.group_name}
        back={{ to: teacher ? '/teach/foundation' : '/roadmaps', label: teacher ? 'Back to the curriculum' : 'Back to roadmaps' }}
        progress={teacher ? null : { done: st.done, total: st.total }}
        total={st.total}
        chips={chips}
        countries={countries}
        currentKey={currentKey}
        reachedKey={currentKey ?? lastDone?.id ?? null}
        complete={st.complete}
        goals={!teacher}
        next={
          st.next
            ? {
                university: st.next.unit.stop.university,
                logo: st.next.unit.stop.logo_url,
                country: st.next.country,
                title: plainText(st.next.lesson.title),
                subtitle: `Lesson ${st.next.lesson.number} of ${st.total}, ${st.next.unit.stop.university}`,
                to: `/foundation/lessons/${st.next.lesson.id}`,
              }
            : null
        }
        renderPlace={(p, current) => {
          const { unit: u, test: t } = p.item;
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
          const state = unitState(u);
          const done = u.lessons.filter((l) => l.state === 'done').length;
          const cp = u.checkpoint.progress;
          const status = state === 'done' ? 'Done' : state === 'open' ? (teacher ? `${u.lessons.length} lessons` : `${done} of ${u.lessons.length} lessons done`) : unitLock(u) === 'enrolled_only' ? 'For SATMAKON students' : 'Locked';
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
      {locked && <LockNotice lock={locked} onClose={() => setLocked(null)} />}
      {test && (
        <Modal title={`Month ${test.month}`} subtitle="A test of the month’s lessons: timed, practice only" onClose={() => setTest(null)} width={480}>
          <TestRow kind="month_test" place={test.id} title={`Month ${test.month} test`} detail={testDetail(test)} progress={test.progress} after={lessons.get(test.after_lesson)?.number} />
          {teacher && <p className="t-footnote mt-3 text-ink-2">Students take it once lesson {lessons.get(test.after_lesson)?.number ?? ''} is open. Set its due date in a group’s Foundation tab.</p>}
        </Modal>
      )}
    </>
  );
}
