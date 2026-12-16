import { ArrowLeft, ArrowRight, BookOpenCheck, ClipboardCheck, Dumbbell, Flame, History, Lock, NotebookPen, Plus } from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';

import { ApiError } from '@/api/client';
import { describeError } from '@/api/errors';
import { lessonsById, useFoundationLesson, useFoundationMap, type FoundationMap, type LessonDetail } from '@/api/foundation';
import { Blocks, LessonProvider } from '@/components/lesson/Blocks';
import { Rich, MathProvider } from '@/components/lesson/Math';
import { Goals, Intro, LessonHead, Section, Summary, Vocabulary } from '@/components/lesson/Parts';
import { Notice } from '@/components/Notice';
import { Skeleton } from '@/components/States';
import { Pill } from '@/components/ui';
import { usePerson } from '@/lib/practice/hooks';
import { useTitle } from '@/lib/title';

// "/foundation/lessons/:lessonId": a Foundation lesson for a student, one
// step at a time (spec 41.5). A sticky bar of the parts: Start (goals, why
// it matters, words), each step, the summary, and practice (Phase 3 makes
// practice work; its exercises are not shown before then, so the level check
// stays unseen). The part open is in the address (?step=2), and the last one
// is kept in this browser per lesson, so coming back offers to go on there.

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
  useTitle(lesson.data?.lesson.title ?? 'Lesson');
  return (
    <div className="mx-auto w-full max-w-[860px]">
      <Link to="/foundation" className="t-subhead mb-3 inline-flex items-center gap-1.5 font-semibold text-ink-2 hover:text-ink">
        <ArrowLeft size={16} aria-hidden="true" /> {map.data?.course.title ?? 'Foundation Math'}
      </Link>
      {lesson.isPending ? (
        <div className="flex flex-col gap-3">
          <Skeleton height={150} radius={16} />
          <Skeleton height={44} radius={12} />
          <Skeleton height={420} radius={16} />
        </div>
      ) : lesson.isError ? (
        <LessonError err={lesson.error} />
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

function LessonError({ err }: { err: unknown }) {
  const code = err instanceof ApiError ? err.code : null;
  const status = err instanceof ApiError ? err.status : 0;
  const text =
    code === 'enrolled_only'
      ? 'This lesson opens for SATMAKON students. Free accounts read the first lessons of the course.'
      : status === 404
        ? 'This lesson isn’t here. It may have moved in the course.'
        : describeError(err);
  return (
    <div className="flex flex-col gap-3">
      <Notice tone={code === 'enrolled_only' || status === 404 ? 'info' : 'error'} message={text} />
      <Link to="/foundation" className="t-subhead font-bold text-accent hover:underline">
        Back to the course
      </Link>
    </div>
  );
}

function Reader({ d, map }: { d: LessonDetail; map: FoundationMap | undefined }) {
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

      {part === 'practice' && <Practice d={d} />}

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
        {locked && <span className="t-footnote block text-ink-2">Opens for SATMAKON students</span>}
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

/** Practice, shown as what is coming: how many exercises each part has, never the exercises themselves. */
function Practice({ d }: { d: LessonDetail }) {
  const p = d.lesson.practice;
  const pass = Math.round(p.level_check.pass * 100);
  const rows = [
    { icon: Flame, title: 'Warm-up', detail: `${p.warm_up.length} questions from earlier lessons`, n: p.warm_up.length },
    { icon: Dumbbell, title: 'Class work', detail: `${p.classwork.length} exercises, from easy to hard`, n: p.classwork.length },
    { icon: ClipboardCheck, title: 'Level check', detail: `${p.level_check.items.length} questions, ${pass}% to pass`, n: p.level_check.items.length },
    { icon: BookOpenCheck, title: 'Homework', detail: `${p.homework_core.length} exercises`, n: p.homework_core.length },
    { icon: Plus, title: 'Extra homework', detail: `${p.homework_extra.length} harder exercises, if you want more`, n: p.homework_extra.length },
  ].filter((r) => r.n > 0);
  return (
    <Section icon={NotebookPen} eyebrow="Practice" title="Practise what you learnt">
      <p className="t-subhead mb-3.5 text-ink-2">Soon you’ll answer these in the app and see at once what’s right. A wrong answer in the level check will take you back to its step.</p>
      <ul className="flex flex-col gap-2.5">
        {rows.map((r) => (
          <li key={r.title} className="flex items-center gap-3 rounded-control border border-line p-3.5">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-[10px] bg-surface-2 text-ink-2">
              <r.icon size={18} aria-hidden="true" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="t-headline block text-ink">{r.title}</span>
              <span className="t-footnote block text-ink-2">{r.detail}</span>
            </span>
            <Pill tone="neutral">Opens soon</Pill>
          </li>
        ))}
      </ul>
    </Section>
  );
}
