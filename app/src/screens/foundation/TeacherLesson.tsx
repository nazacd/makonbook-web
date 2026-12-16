import { ArrowLeft, ArrowRight, BookOpenCheck, ClipboardCheck, Dumbbell, Flame, LifeBuoy, MessageCircleQuestion, NotebookPen, Plus, Presentation, Printer, Rabbit, Timer, Turtle } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link, useParams } from 'react-router';

import { ApiError } from '@/api/client';
import { describeError } from '@/api/errors';
import { lessonsById, useFoundationMap, useTeacherFoundationLesson, type FoundationMap, type LessonDetail, type TeacherNotes } from '@/api/foundation';
import { AnswerOf, Blocks, LessonProvider, Problem } from '@/components/lesson/Blocks';
import { MathProvider, Paras, Rich } from '@/components/lesson/Math';
import { Goals, Intro, LessonHead, Section, Summary, Vocabulary } from '@/components/lesson/Parts';
import { Notice } from '@/components/Notice';
import { Skeleton } from '@/components/States';
import { Pill } from '@/components/ui';
import { useTitle } from '@/lib/title';

// "/teach/foundation/lessons/:lessonId": a Foundation lesson as its teacher
// reads it (spec 41.3), on one page that prints: the timing of the parts
// (adding up to the lesson), the board plan, then the lesson as students see
// it with everything open (each step headed by its minutes, its note and the
// questions to ask with their answers; every worked line, every hint and
// solution), when a student is stuck, fast and support students, homework,
// and the practice lists with their exercises and answers.

type Part = TeacherNotes['timing'][number]['part'];

const PART: Record<Part, { name: string; bar: string }> = {
  'warm-up': { name: 'Warm-up', bar: 'bg-slate/25 border-slate' },
  step: { name: 'Step', bar: 'bg-primary/20 border-primary' },
  classwork: { name: 'Class work', bar: 'bg-orange/25 border-orange' },
  'level-check': { name: 'Level check', bar: 'bg-green/25 border-green' },
  summary: { name: 'Summary and homework', bar: 'bg-slate/25 border-slate' },
};

export function TeacherLesson() {
  const { lessonId = '' } = useParams();
  const lesson = useTeacherFoundationLesson(lessonId);
  const map = useFoundationMap();
  useTitle(lesson.data ? `${lesson.data.lesson.title} (teacher)` : 'Lesson');
  return (
    <div className="mx-auto w-full max-w-[900px]">
      <Link to="/teach/foundation" className="t-subhead mb-3 inline-flex items-center gap-1.5 font-semibold text-ink-2 hover:text-ink print:hidden">
        <ArrowLeft size={16} aria-hidden="true" /> Curriculum
      </Link>
      {lesson.isPending ? (
        <div className="flex flex-col gap-3">
          <Skeleton height={150} radius={16} />
          <Skeleton height={200} radius={16} />
          <Skeleton height={420} radius={16} />
        </div>
      ) : lesson.isError ? (
        <div className="flex flex-col gap-3">
          <Notice
            tone={lesson.error instanceof ApiError && lesson.error.status === 404 ? 'info' : 'error'}
            message={lesson.error instanceof ApiError && lesson.error.status === 404 ? 'This lesson isn’t here. It may have moved in the course.' : lesson.error instanceof ApiError && lesson.error.code === 'forbidden' ? 'The teacher’s view of a lesson is for teachers.' : describeError(lesson.error)}
          />
          <Link to="/teach/foundation" className="t-subhead font-bold text-accent hover:underline">
            Back to the curriculum
          </Link>
        </div>
      ) : (
        <MathProvider macros={lesson.data.macros}>
          <LessonProvider value={{ d: lesson.data, lessonId, teacher: true }}>
            <TeacherPage d={lesson.data} map={map.data} />
          </LessonProvider>
        </MathProvider>
      )}
    </div>
  );
}

function TeacherPage({ d, map }: { d: LessonDetail; map: FoundationMap | undefined }) {
  const t = d.teacher;
  const steps = d.lesson.steps;
  const next = d.next ? lessonsById(map).get(d.next) : undefined;
  return (
    <div className="flex flex-col gap-3.5">
      <LessonHead d={d} map={map}>
        <div className="mt-4 flex flex-wrap items-center gap-2 print:hidden">
          <button type="button" onClick={() => window.print()} className="inline-flex h-9 items-center gap-1.5 rounded-full border border-line-strong bg-surface px-3.5 text-[13.5px] font-bold text-ink hover:bg-surface-2">
            <Printer size={15} aria-hidden="true" /> Print
          </button>
          <Pill tone="neutral">Teacher’s view: every answer is open</Pill>
        </div>
      </LessonHead>

      {t && <Timing t={t} d={d} />}
      {t && t.board.length > 0 && (
        <Section icon={Presentation} title="Keep on the board">
          <ul className="lx flex flex-col gap-1.5">
            {t.board.map((b, i) => (
              <li key={i} className="flex items-baseline gap-2.5">
                <span className="relative top-[-2px] size-1.5 shrink-0 rounded-full bg-primary" aria-hidden="true" />
                <span className="min-w-0">
                  <Rich text={b} />
                </span>
              </li>
            ))}
          </ul>
        </Section>
      )}

      <Goals d={d} />
      <Intro d={d} map={map} linkTo={(id) => `/teach/foundation/lessons/${id}`} />
      <Vocabulary d={d} />

      {steps.map((s, i) => {
        const k = i + 1;
        const time = t?.timing.find((x) => x.part === 'step' && x.step === k);
        const ask = t?.ask.filter((a) => a.step === k) ?? [];
        return (
          <Section key={k} id={`step-${k}`} eyebrow={`Step ${k} of ${steps.length}`} title={<Rich text={s.title} />}>
            {(time || ask.length > 0) && (
              <div className="mb-4 flex flex-col gap-3 rounded-control border-[1.5px] border-dashed border-line-strong bg-surface-2 px-4 py-3">
                {time && (
                  <p className="lx text-[15px]">
                    <span className="t-micro mr-2 text-ink-2">{time.minutes} minutes</span>
                    {time.note && <Rich text={time.note} />}
                  </p>
                )}
                {ask.length > 0 && (
                  <div>
                    <p className="t-micro mb-1.5 flex items-center gap-1.5 text-ink-2">
                      <MessageCircleQuestion size={14} aria-hidden="true" /> Ask the class
                    </p>
                    <ul className="flex flex-col gap-2">
                      {ask.map((a, j) => (
                        <li key={j} className="lx text-[15px]">
                          <p className="font-bold text-ink">
                            <Rich text={a.q} />
                          </p>
                          <p className="text-ink-2">
                            <Rich text={a.a} />
                          </p>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
            <Blocks blocks={d.content.steps[i]?.blocks ?? []} />
          </Section>
        );
      })}

      <Summary d={d} />

      {t && (
        <Section icon={LifeBuoy} title="When a student is stuck">
          {t.stuck.length > 0 && (
            <div className="flex flex-col divide-y divide-line">
              <div className="t-micro hidden grid-cols-2 gap-4 pb-2 text-ink-3 sm:grid">
                <span>What you see</span>
                <span>What helps</span>
              </div>
              {t.stuck.map((s, i) => (
                <div key={i} className="lx grid gap-1 py-2.5 text-[15px] sm:grid-cols-2 sm:gap-4">
                  <p className="font-semibold text-ink">
                    <Rich text={s.sign} />
                  </p>
                  <p className="text-ink-2">
                    <Rich text={s.help} />
                  </p>
                </div>
              ))}
            </div>
          )}
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <Note icon={Rabbit} title="Fast finishers" text={t.fast} />
            <Note icon={Turtle} title="More support" text={t.support} />
          </div>
          <div className="mt-3">
            <Note icon={BookOpenCheck} title="Homework" text={t.homework} />
          </div>
        </Section>
      )}

      <PracticeLists d={d} />

      {d.next && (
        <Link to={`/teach/foundation/lessons/${d.next}`} className="flex items-center gap-3 rounded-card border border-line bg-surface p-3.5 transition-colors hover:bg-surface-2 print:hidden">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-[12px] bg-accent-tint text-primary">
            <ArrowRight size={19} aria-hidden="true" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="t-micro block text-ink-3">Next lesson{next ? `, lesson ${next.number}` : ''}</span>
            <span className="t-headline block truncate text-ink">{next?.title ?? 'The next lesson'}</span>
          </span>
        </Link>
      )}
    </div>
  );
}

function Note({ icon: I, title, text }: { icon: typeof Rabbit; title: string; text: string }) {
  if (!text) return null;
  return (
    <div className="rounded-control bg-surface-2 px-4 py-3">
      <p className="t-micro mb-1 flex items-center gap-1.5 text-ink-2">
        <I size={14} aria-hidden="true" /> {title}
      </p>
      <Paras body={[text]} className="lx text-[15px]" />
    </div>
  );
}

/** The parts of the lesson as one bar (each as wide as its minutes), then each with its note. */
function Timing({ t, d }: { t: TeacherNotes; d: LessonDetail }) {
  const total = t.timing.reduce((n, x) => n + x.minutes, 0);
  const name = (x: TeacherNotes['timing'][number]) => (x.part === 'step' ? `Step ${x.step}` : PART[x.part].name);
  return (
    <Section icon={Timer} title={`Timing: ${total} minutes`}>
      {total !== d.lesson.minutes && <p className="t-footnote -mt-2 mb-3 text-ink-2">The lesson is planned for {d.lesson.minutes} minutes.</p>}
      <div className="flex gap-[3px] overflow-hidden rounded-control" aria-hidden="true">
        {t.timing.map((x, i) => (
          <span key={i} className={`min-w-[26px] border-t-[3px] py-1.5 text-center text-[12px] font-extrabold text-ink ${PART[x.part].bar}`} style={{ flex: x.minutes }} title={`${name(x)}: ${x.minutes} min`}>
            {x.minutes}
          </span>
        ))}
      </div>
      <table className="mt-3 w-full border-collapse text-left">
        <tbody>
          {t.timing.map((x, i) => (
            <tr key={i} className="align-top">
              <th className="t-subhead w-[34%] border-b border-line py-2 pr-3 font-bold text-ink">
                {x.part === 'step' ? (
                  <>
                    Step {x.step}. <Rich text={d.lesson.steps[(x.step ?? 1) - 1]?.title ?? ''} />
                  </>
                ) : (
                  PART[x.part].name
                )}
              </th>
              <td className="t-subhead whitespace-nowrap border-b border-line py-2 pr-3 tabular text-ink-2">{x.minutes} min</td>
              <td className="lx border-b border-line py-2 text-[14.5px] text-ink-2">{x.note ? <Rich text={x.note} /> : null}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Section>
  );
}

/** Each practice list with its exercises grouped under their set's instruction, and every answer. */
function PracticeLists({ d }: { d: LessonDetail }) {
  const p = d.lesson.practice;
  const lists: { icon: typeof Flame; title: string; detail: string; ids: string[] }[] = [
    { icon: Flame, title: 'Warm-up', detail: 'Questions from earlier lessons, at the start of the lesson.', ids: p.warm_up },
    { icon: Dumbbell, title: 'Class work', detail: 'From easy to hard.', ids: p.classwork },
    { icon: ClipboardCheck, title: 'Level check', detail: `${Math.round(p.level_check.pass * 100)}% to pass. Students don’t see these before they take it.`, ids: p.level_check.items },
    { icon: NotebookPen, title: 'Homework', detail: 'Every student does these.', ids: p.homework_core },
    { icon: Plus, title: 'Extra homework', detail: 'Harder exercises, for students who want more.', ids: p.homework_extra },
  ];
  return (
    <>
      {lists
        .filter((l) => l.ids.length > 0)
        .map((l) => (
          <Section key={l.title} icon={l.icon} title={`${l.title}: ${l.ids.length}`}>
            <p className="t-subhead -mt-2 mb-3 text-ink-2">{l.detail}</p>
            <Exercises d={d} ids={l.ids} />
          </Section>
        ))}
    </>
  );
}

function Exercises({ d, ids }: { d: LessonDetail; ids: string[] }) {
  const groups: { set: string; ids: string[] }[] = [];
  for (const id of ids) {
    const it = d.items[id];
    if (!it) continue;
    const last = groups[groups.length - 1];
    if (last && last.set === it.set) last.ids.push(id);
    else groups.push({ set: it.set, ids: [id] });
  }
  return (
    <div className="flex flex-col gap-4">
      {groups.map((g, i) => (
        <div key={i}>
          <p className="lx mb-1.5 text-[15px] font-bold text-ink">
            <Rich text={d.sets[g.set]?.instruction ?? ''} />
          </p>
          <ol className="flex flex-col divide-y divide-line rounded-control border border-line">
            {g.ids.map((id) => (
              <ExerciseRow key={id} d={d} id={id} />
            ))}
          </ol>
        </div>
      ))}
    </div>
  );
}

function ExerciseRow({ d, id }: { d: LessonDetail; id: string }): ReactNode {
  const it = d.items[id]!;
  return (
    <li className="grid gap-x-4 gap-y-1.5 px-3 py-2.5 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <div className="flex min-w-0 items-baseline gap-2.5">
        <span className="t-caption shrink-0 rounded-[7px] border border-line px-1.5 tabular text-ink-2" title={`Page ${it.page}`}>
          {it.number}
        </span>
        <div className="lx min-w-0 flex-1 overflow-x-auto text-[15px]">
          <Problem it={it} />
        </div>
      </div>
      <div className="flex min-w-0 flex-col gap-1 pl-9 sm:pl-0">
        <div className="flex min-w-0 items-baseline gap-2">
          <span className="t-micro shrink-0 text-good">Answer</span>
          <div className="min-w-0 flex-1 overflow-x-auto text-[15px]">
            <AnswerOf answer={it.answer} corrected={it.answer_corrected} figure={it.answer_figure ? d.figures[it.answer_figure] : null} teacher />
          </div>
        </div>
        {it.check === 'teacher' && (
          <span>
            <Pill tone="watch">You mark this one</Pill>
          </span>
        )}
        {it.note && (
          <p className="t-footnote text-ink-3">
            <Rich text={it.note} />
          </p>
        )}
      </div>
    </li>
  );
}
