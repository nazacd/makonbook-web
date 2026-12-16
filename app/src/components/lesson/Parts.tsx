import { ArrowRight, BookA, Check, Clock, Goal, Landmark, MapPin, NotebookPen, Sparkles } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';

import { asGoal, lessonOnMap, lessonsById, type FoundationMap, type LessonDetail } from '@/api/foundation';
import { Flag } from '@/screens/roadmap/flags';

import { Paras, Rich } from './Math';

// The parts of a lesson around its steps, the same for students and
// teachers: the head, the goals, the intro with what you need from earlier
// lessons, the words, the summary and the SAT note.

/** A titled section of the reader. */
export function Section({ icon: I, title, eyebrow, children, className = '', id }: { icon?: typeof Check; title: ReactNode; eyebrow?: string; children: ReactNode; className?: string; id?: string }) {
  return (
    <section id={id} className={`rounded-card border border-line bg-surface p-4 md:p-6 print:break-inside-avoid-page ${className}`}>
      {eyebrow && <p className="t-micro mb-1 text-accent">{eyebrow}</p>}
      <h2 className="mb-3.5 flex items-center gap-2.5 text-[19px] font-bold leading-6 text-ink">
        {I && (
          <span className="flex size-8 shrink-0 items-center justify-center rounded-[9px] bg-accent-tint text-primary">
            <I size={17} aria-hidden="true" />
          </span>
        )}
        <span className="min-w-0">{title}</span>
      </h2>
      {children}
    </section>
  );
}

/** The lesson's head: which lesson of the course, the title, the unit and its stop, the minutes. */
export function LessonHead({ d, map, children }: { d: LessonDetail; map: FoundationMap | undefined; children?: ReactNode }) {
  const at = lessonOnMap(map, d.lesson.id);
  const stop = d.unit.stop;
  const place = stop.city === stop.country ? stop.city : `${stop.city}, ${stop.country}`;
  return (
    <header className="rounded-card border border-line bg-surface p-4 md:p-6">
      <p className="t-micro text-accent">{at ? `Lesson ${d.lesson.number} of ${at.total}` : `Lesson ${d.lesson.number}`}</p>
      <h1 className="mt-1 text-[26px] font-semibold leading-8 tracking-[-0.02em] text-title md:text-[30px] md:leading-9">{d.lesson.title}</h1>
      <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-[13.5px] text-ink-2">
        <span className="inline-flex items-center gap-1.5">
          <Landmark size={15} aria-hidden="true" /> Unit {d.unit.number}: {d.unit.title}
        </span>
        <span className="inline-flex items-center gap-1.5">
          {at?.country ? <Flag code={at.country.code} size={16} className="!ring-1 ring-line" /> : <MapPin size={15} aria-hidden="true" />}
          {stop.university}, {place}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Clock size={15} aria-hidden="true" /> {d.lesson.minutes} minutes
        </span>
      </div>
      {children}
    </header>
  );
}

/** The lesson's goals, written to the student: "You can …". */
export function Goals({ d }: { d: LessonDetail }) {
  if (!d.lesson.objectives.length) return null;
  return (
    <Section icon={Goal} title="After this lesson">
      <ul className="lx flex flex-col gap-2">
        {d.lesson.objectives.map((o, i) => (
          <li key={i} className="flex items-baseline gap-2.5">
            <Check size={16} strokeWidth={2.6} className="relative top-[3px] shrink-0 text-good" aria-hidden="true" />
            <span className="min-w-0">
              <Rich text={asGoal(o)} />
            </span>
          </li>
        ))}
      </ul>
    </Section>
  );
}

/** Why this matters, and what you need from earlier lessons (links to them). */
export function Intro({ d, map, linkTo }: { d: LessonDetail; map: FoundationMap | undefined; linkTo: (lessonId: string) => string }) {
  const intro = d.content.intro;
  const lessons = lessonsById(map);
  return (
    <Section icon={Sparkles} eyebrow="Why this matters" title={<Rich text={intro.title} />}>
      <Paras body={intro.body} className="lx" />
      {intro.recall && intro.recall.length > 0 && (
        <div className="mt-4 rounded-control bg-surface-2 p-3.5">
          <p className="t-headline mb-2 text-ink">You need</p>
          <ul className="flex flex-col gap-2.5">
            {intro.recall.map((r, i) => {
              const l = lessons.get(r.lesson);
              return (
                <li key={i} className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:gap-3">
                  <Link to={linkTo(r.lesson)} className="t-caption inline-flex w-max shrink-0 items-center gap-1 rounded-chip bg-accent-tint px-2 py-0.5 text-accent hover:underline">
                    {l ? `Lesson ${l.number}` : 'An earlier lesson'} <ArrowRight size={12} aria-hidden="true" />
                  </Link>
                  <span className="lx min-w-0 text-[15px]">
                    <Rich text={r.text} />
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </Section>
  );
}

/** The lesson's maths words: English, the Russian term from the workbook, the meaning. A table on wide screens, cards on phones. */
export function Vocabulary({ d }: { d: LessonDetail }) {
  const words = d.content.vocabulary;
  if (!words.length) return null;
  return (
    <Section icon={BookA} eyebrow="Words" title="Maths words in this lesson">
      <table className="hidden w-full border-collapse text-left md:table">
        <thead>
          <tr className="t-micro text-ink-3">
            <th className="border-b border-line py-2 pr-4 font-extrabold">English</th>
            <th className="border-b border-line py-2 pr-4 font-extrabold">Russian</th>
            <th className="border-b border-line py-2 font-extrabold">Meaning</th>
          </tr>
        </thead>
        <tbody>
          {words.map((w, i) => (
            <tr key={i} className="align-top">
              <th className="t-headline border-b border-line py-2.5 pr-4 text-ink">
                <Rich text={w.term} />
              </th>
              <td lang="ru" className="t-callout border-b border-line py-2.5 pr-4 text-ink-2">
                <Rich text={w.ru} />
              </td>
              <td className="lx border-b border-line py-2.5 text-[15px]">
                <Rich text={w.meaning} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <ul className="flex flex-col gap-2 md:hidden">
        {words.map((w, i) => (
          <li key={i} className="rounded-control border border-line px-3.5 py-2.5">
            <p className="flex flex-wrap items-baseline gap-x-2.5">
              <span className="t-headline text-ink">
                <Rich text={w.term} />
              </span>
              <span lang="ru" className="t-subhead text-ink-2">
                <Rich text={w.ru} />
              </span>
            </p>
            <p className="lx mt-1 text-[15px]">
              <Rich text={w.meaning} />
            </p>
          </li>
        ))}
      </ul>
    </Section>
  );
}

/** What to remember: the rules' formulas and the points; then the SAT note when there is one. */
export function Summary({ d }: { d: LessonDetail }) {
  const s = d.content.summary;
  return (
    <>
      <Section icon={NotebookPen} eyebrow="Summary" title="What to remember">
        {s.rules.length > 0 && (
          <div className="mb-4 grid gap-3 sm:grid-cols-2">
            {s.rules.map((r, i) => (
              <div key={i} className="min-w-0 rounded-control border-l-4 border-primary bg-accent-tint px-4 py-3">
                <p className="t-micro text-accent">
                  <Rich text={r.title} />
                </p>
                <Paras body={[r.formula]} className="lx lx-formula mt-1" />
              </div>
            ))}
          </div>
        )}
        <ul className="lx flex flex-col gap-2">
          {s.points.map((p, i) => (
            <li key={i} className="flex items-baseline gap-2.5">
              <Check size={16} strokeWidth={2.6} className="relative top-[3px] shrink-0 text-good" aria-hidden="true" />
              <span className="min-w-0">
                <Rich text={p} />
              </span>
            </li>
          ))}
        </ul>
      </Section>
      {d.content.sat && d.content.sat.body.length > 0 && (
        <Section eyebrow="On the SAT" title="Where you will meet this" className="border-l-4 border-l-amber">
          <Paras body={d.content.sat.body} className="lx" />
        </Section>
      )}
    </>
  );
}
