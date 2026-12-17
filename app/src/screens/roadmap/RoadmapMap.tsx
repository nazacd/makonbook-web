import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router';

import { describeError } from '@/api/errors';
import { useRoadmap, type Roadmap, type RoadmapUnit } from '@/api/roadmaps';
import { Notice } from '@/components/Notice';
import { LockedModal } from '@/components/shell/LockedModal';
import { Skeleton } from '@/components/States';
import { useTitle } from '@/lib/title';

import type { MapCountry } from './journey';
import { Journey, StopNode } from './JourneyMap';
import { OldFoundationGate } from './OldFoundation';

// "/roadmaps/:id": the journey (JourneyMap). Each country's stops are the
// course's units, a university each. Free accounts see the countries after
// the first behind a closed gate. The old Foundation Math roadmap leads to
// the new course while that is on (courses.ts).

export function RoadmapMap() {
  const { id = '' } = useParams();
  return (
    <OldFoundationGate id={id}>
      <MapPage id={id} />
    </OldFoundationGate>
  );
}

function MapPage({ id }: { id: string }) {
  const roadmap = useRoadmap(id);
  useTitle(roadmap.data?.title ?? 'Roadmap');
  if (roadmap.isPending) return <Skeleton height={640} radius={20} />;
  if (roadmap.isError) return <Notice tone="error" message={describeError(roadmap.error)} />;
  return <RoadmapJourney r={roadmap.data} />;
}

function RoadmapJourney({ r }: { r: Roadmap }) {
  const navigate = useNavigate();
  const [locked, setLocked] = useState(false);
  const countries = useMemo<MapCountry<RoadmapUnit>[]>(() => {
    const units = new Map(r.units.map((u) => [u.id, u]));
    return r.countries.map((c) => {
      const list = c.units.map((id) => units.get(id)).filter((u): u is RoadmapUnit => !!u);
      return { name: c.name, code: c.code, locked: list[0]?.lock === 'enrolled_only', nodes: list.map((u) => ({ key: u.id, kind: 'stop' as const, item: u })) };
    });
  }, [r]);
  const lastDone = [...r.units].reverse().find((u) => u.status === 'done') ?? null;
  const currentKey = r.current?.unit_id ?? null;
  const currentCountry = Math.max(0, r.countries.findIndex((c) => currentKey != null && c.units.includes(currentKey)));

  const open = (u: RoadmapUnit) => {
    if (u.lock === 'enrolled_only') setLocked(true);
    else if (u.status !== 'locked') void navigate(`/roadmaps/${r.id}/units/${u.id}`);
  };

  return (
    <>
      <Journey
        title={r.title}
        tag={r.group_name}
        back={{ to: '/roadmaps', label: 'Back to roadmaps' }}
        progress={{ done: r.lessons_done, total: r.lessons_total }}
        total={r.lessons_total}
        countries={countries}
        currentKey={currentKey}
        reachedKey={currentKey ?? lastDone?.id ?? null}
        complete={!r.current && r.lessons_done === r.lessons_total}
        next={r.current ? { university: r.current.university, logo: r.current.logo_url, country: currentCountry, title: r.current.unit_title, subtitle: r.current.university, to: `/roadmaps/${r.id}/lessons/${r.current.lesson_id}` } : null}
        renderPlace={(p, current) => {
          const u = p.item;
          const state = u.status === 'done' ? 'done' : u.status === 'open' ? 'open' : 'locked';
          const lessonsDone = u.lessons.filter((l) => l.status === 'done').length;
          return (
            <StopNode
              x={p.x}
              y={p.y}
              number={p.index + 1}
              title={u.title}
              university={u.stop.university}
              logo={u.stop.logo_url}
              state={state}
              country={p.country}
              current={current}
              label={`Stop ${p.index + 1}: ${u.title}, ${u.stop.university}. ${state === 'done' ? 'Done' : state === 'open' ? `${lessonsDone} of ${u.lessons.length} lessons done` : u.lock === 'enrolled_only' ? 'For SATMAKON students' : 'Locked'}`}
              onOpen={() => open(u)}
            />
          );
        }}
      />
      {locked && (
        <LockedModal
          title="The rest of the journey is locked"
          message="Free accounts travel through the first country. Enrol at SATMAKON to continue the journey, with every lesson, level check and homework."
          onClose={() => setLocked(false)}
        />
      )}
    </>
  );
}
