import { ArrowLeft, ArrowRight, CheckCircle2, History, Lock } from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';

import { ApiError } from '@/api/client';
import { describeError } from '@/api/errors';
import { lessonOnMap, lessonsById, plainText, useFoundationLesson, useFoundationMap, type FoundationMap, type LessonDetail, type LockReason } from '@/api/foundation';
import { Blocks, LessonProvider } from '@/components/lesson/Blocks';
import { Rich, MathProvider } from '@/components/lesson/Math';
import { Goals, Intro, LessonHead, Section, Summary, Vocabulary } from '@/components/lesson/Parts';
import { Notice } from '@/components/Notice';
import { Skeleton } from '@/components/States';
import { usePerson } from '@/lib/practice/hooks';
import { useTitle } from '@/lib/title';

import { LessonPractice } from './LessonPractice';

// "/foundation/lessons/:lessonId": a Foundation lesson for a student, one
// step at a time (spec 41.5). A sticky bar of the parts: Start (goals, why
// it matters, words), each step ("your turn" exercises are checked here),
// the summary, and practice (LessonPractice: warm-up, class work, the level
// check, homework; each opens in FoundationRun). The part open is in the
// address (?step=2), and the last one is kept in this browser per lesson, so
// coming back offers to go on there.

type Part = 'start' | 'summary' | 'practice' | `${number}`;

const stepKey = (person: string, lessonId: string) => `mb.foundation.step.${person}.${lessonId}`;

function readSaved(k: string): string | null {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
}

export function FoundationLesson() {
  const { lessonId = '' } = useParams();
  const lesson = useFoundationLesson(lessonId);
  const map = useFoundationMap();
  // Back goes to the lesson's stop, as a roadmap lesson goes back to its unit.
  const stop = lessonOnMap(map.data, lessonId);
  useTitle(lesson.data?.lesson.title ?? 'Lesson');
  return (
    <div className="mx-auto w-full max-w-[860px]">
      <Link to={stop ? `/foundation/stops/${stop.unit.id}` : '/foundation'} className="t-subhead mb-3 inline-flex items-center gap-1.5 font-semibold text-ink-2 hover:text-ink">
        <ArrowLeft size={16} aria-hidden="true" /> {stop ? plainText(stop.unit.title) : (map.data?.course.title ?? 'Foundation Math')}
      </Link>
      {lesson.isPending ? (
        <div className="flex flex-col gap-3">
          <Skeleton height={150} radius={16} />
          <Skeleton height={44} radius={12} />
          <Skeleton height={420} radius={16} />
        </div>
      ) : lesson.isError ? (
        <LessonError err={lesson.error} lock={stop?.entry.lock ?? null} />
      ) : (
        <MathProvider macros={lesson.data.macros}>
          <LessonProvider value={{ d: lesson.data, lessonId, teacher: false }}>
            <Reader key={lessonId} d={lesson.data} map={map.data} />
          </LessonProvider>
        </MathProvider>
      )}
    </div>
  );
}

function LessonError({ err, lock: mapLock }: { err: unknown; lock: LockReason | null }) {
  const code = err instanceof ApiError ? err.code : null;
  // The 403 says why in fields.lock (spec 42.3); the map is the fallback.
  const sent = err instanceof ApiError ? err.fields?.lock : undefined;
  const lock = sent === 'not_started' || sent === 'previous_lesson' || sent === 'enrolled_only' ? sent : mapLock;
  const status = err instanceof ApiError ? err.status : 0;
  const text =
    code === 'enrolled_only'
      ? 'This lesson opens for SATMAKON students. Free accounts read the first lessons of the course.'
      : code === 'lesson_locked'
        ? lock === 'not_started'
          ? 'Your teacher has not started this lesson yet. It opens when your class begins it.'
          : lock === 'previous_lesson'
            ? 'This lesson is locked. Finish the lesson before to open it.'
            : 'This lesson isn’t open yet. Your teacher opens it for your class, or finish the lesson before.'
        : status === 404
        ? 'This lesson isn’t here. It may have moved in the course.'
        : describeError(err);
  return (
    <div className="flex flex-col gap-3">
      <Notice tone={code === 'enrolled_only' || code === 'lesson_locked' || status === 404 ? 'info' : 'error'} message={text} />
      <Link to="/foundation" className="t-subhead font-bold text-accent hover:underline">
        Back to the course
      </Link>
    </div>
  );
}

/** A lesson the student's group was taught before the app (spec 42.3: its lesson was set past it). */
const OUTSIDE = 'Your class did this lesson before the app. You owe nothing here, and it counts as done. You can still read it and practise.';

function Reader({ d, map }: { d: LessonDetail; map: FoundationMap | undefined }) {
  const outside = !!lessonOnMap(map, d.lesson.id)?.entry.taught_outside;
  const steps = d.lesson.steps;
  const parts: Part[] = ['start', ...steps.map((_, i) => `${i + 1}` as Part), 'summary', 'practice'];
  const [params, setParams] = useSearchParams();
  const asked = params.get('step') as Part | null;
  const part: Part = asked && parts.includes(asked) ? asked : 'start';
  const person = usePerson();
  const storage = stepKey(person, d.lesson.id);
  // Where this student was last time (read once, before this visit writes it).
  const [saved] = useState(() => {
    const s = readSaved(storage) as Part | null;
    return s && s !== 'start' && parts.includes(s) ? s : null;
  });
  const [offer, setOffer] = useState(true);
  const top = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (part === 'start') return;
    try {
      localStorage.setItem(storage, part);
    } catch {
      // Not kept.
    }
  }, [part, storage]);

  // The part open stays in view in the bar.
  useLayoutEffect(() => {
    bar.current?.querySelector<HTMLElement>('[aria-current="step"]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [part]);

  const go = (p: Part) => {
    setOffer(false);
    setParams(p === 'start' ? {} : { step: p }, { replace: false });
    const el = top.current;
    if (el && el.getBoundingClientRect().top < 0) el.scrollIntoView({ block: 'start' });
  };
  const at = parts.indexOf(part);
  const label = (p: Part) => (p === 'start' ? 'Start' : p === 'summary' ? 'Summary' : p === 'practice' ? 'Practice' : `Step ${p}`);

  return (
    <div ref={top} className="scroll-mt-24 md:scroll-mt-4">
      <nav ref={bar} aria-label="Parts of the lesson" className="sticky top-[74px] z-10 -mx-1 mb-3 md:top-2">
        <ol className="no-scrollbar flex gap-1 overflow-x-auto rounded-full border border-line bg-surface/95 p-1 backdrop-blur">
          {parts.map((p, i) => {
            const on = p === part;
            const title = p !== 'start' && p !== 'summary' && p !== 'practice' ? steps[Number(p) - 1]?.title : undefined;
            return (
              <li key={p} className="shrink-0">
                <button
                  type="button"
                  onClick={() => go(p)}
                  aria-current={on ? 'step' : undefined}
                  title={title ? title.replace(/\\\(|\\\)/g, '') : undefined}
                  className={`flex h-9 items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 text-[13.5px] font-bold transition-colors ${on ? 'bg-primary text-on-primary' : i < at ? 'text-ink hover:bg-surface-2' : 'text-ink-2 hover:bg-surface-2'}`}>
                  {label(p)}
                </button>
              </li>
            );
          })}
        </ol>
      </nav>

      {part === 'start' && (
        <div className="flex flex-col gap-3.5">
          <LessonHead d={d} map={map}>
            {outside ? (
              <p className="t-subhead mt-4 flex items-start gap-2 rounded-control bg-info-tint px-3.5 py-2.5 text-ink">
                <History size={17} className="mt-0.5 shrink-0 text-info" aria-hidden="true" /> {OUTSIDE}
              </p>
            ) : (
              d.state === 'done' && (
                <p className="t-subhead mt-4 flex items-center gap-2 rounded-control bg-good-tint px-3.5 py-2.5 text-ink">
                  <CheckCircle2 size={17} className="shrink-0 text-good" aria-hidden="true" /> You have done this lesson.
                </p>
              )
            )}
            {saved && offer && (
              <div className="mt-4 flex flex-wrap items-center gap-3 rounded-control bg-accent-tint px-3.5 py-2.5">
                <History size={17} className="shrink-0 text-accent" aria-hidden="true" />
                <p className="t-subhead min-w-0 flex-1 text-ink">You stopped at {label(saved)} last time.</p>
                <button type="button" onClick={() => go(saved)} className="lift inline-flex h-9 items-center gap-1.5 rounded-full bg-primary px-3.5 text-[13.5px] font-bold text-on-primary hover:bg-primary-hover">
                  Go on there <ArrowRight size={15} aria-hidden="true" />
                </button>
                <button type="button" onClick={() => setOffer(false)} className="t-subhead font-bold text-ink-2 hover:text-ink">
                  Start again
                </button>
              </div>
            )}
          </LessonHead>
          <Goals d={d} />
          <Intro d={d} map={map} linkTo={(id) => `/foundation/lessons/${id}`} />
          <Vocabulary d={d} />
        </div>
      )}

      {part !== 'start' && part !== 'summary' && part !== 'practice' && (
        <Section eyebrow={`Step ${part} of ${steps.length}`} title={<Rich text={steps[Number(part) - 1]?.title ?? ''} />}>
          <Blocks blocks={d.content.steps[Number(part) - 1]?.blocks ?? []} />
        </Section>
      )}

      {part === 'summary' && (
        <div className="flex flex-col gap-3.5">
          <Summary d={d} />
        </div>
      )}

      {part === 'practice' && <LessonPractice d={d} outside={outside} />}

      <Footer prev={at > 0 ? parts[at - 1]! : null} next={at < parts.length - 1 ? parts[at + 1]! : null} label={label} go={go} nextLesson={part === 'summary' || part === 'practice' ? <NextLesson d={d} map={map} /> : null} />
    </div>
  );
}

function Footer({ prev, next, label, go, nextLesson }: { prev: Part | null; next: Part | null; label: (p: Part) => string; go: (p: Part) => void; nextLesson: ReactNode }) {
  return (
    <div className="mt-4 flex flex-col gap-3">
      {nextLesson}
      <div className="flex items-center justify-between gap-3">
        {prev ? (
          <button type="button" onClick={() => go(prev)} className="inline-flex h-10 items-center gap-1.5 rounded-full border border-line-strong bg-surface px-4 text-[14px] font-bold text-ink hover:bg-surface-2">
            <ArrowLeft size={16} aria-hidden="true" /> {label(prev)}
          </button>
        ) : (
          <span />
        )}
        {next && (
          <button type="button" onClick={() => go(next)} className="lift inline-flex h-10 items-center gap-1.5 rounded-full bg-primary px-4 text-[14px] font-bold text-on-primary hover:bg-primary-hover">
            {prev ? label(next) : `Start ${label(next).toLowerCase()}`} <ArrowRight size={16} aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  );
}

function NextLesson({ d, map }: { d: LessonDetail; map: FoundationMap | undefined }) {
  if (!d.next) return null;
  const entry = lessonsById(map).get(d.next);
  const locked = entry?.state === 'locked';
  const body = (
    <>
      <span className="flex size-10 shrink-0 items-center justify-center rounded-[12px] bg-accent-tint text-primary">{locked ? <Lock size={18} aria-hidden="true" /> : <ArrowRight size={19} aria-hidden="true" />}</span>
      <span className="min-w-0 flex-1">
        <span className="t-micro block text-ink-3">Next lesson{entry ? `, lesson ${entry.number}` : ''}</span>
        <span className="t-headline block truncate text-ink">{entry?.title ?? 'The next lesson'}</span>
        {locked && <span className="t-footnote block text-ink-2">{entry?.lock === 'enrolled_only' ? 'Opens for SATMAKON students' : entry?.lock === 'not_started' ? 'Your teacher has not started this lesson yet' : 'Opens when this lesson is done'}</span>}
      </span>
    </>
  );
  return locked ? (
    <div className="flex items-center gap-3 rounded-card border border-line bg-surface p-3.5 opacity-80">{body}</div>
  ) : (
    <Link to={`/foundation/lessons/${d.next}`} className="flex items-center gap-3 rounded-card border border-line bg-surface p-3.5 transition-colors hover:bg-surface-2">
      {body}
    </Link>
  );
}
