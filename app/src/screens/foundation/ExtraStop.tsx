import { ArrowLeft, BookOpen, CheckCircle2, ClipboardCheck, Info, ListChecks, RotateCcw, Sparkles, Users, type LucideIcon } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Link, useNavigate, useParams } from 'react-router';

import { ApiError } from '@/api/client';
import { describeError } from '@/api/errors';
import { extraStopsOf, isAbsent, plainText, stopTitle, useFoundationGroup, useFoundationMap, useStartAttempt, useStudentExtraStop, useTeacherExtraStop, type ExtraStop as TeacherStop, type FoundationItem, type GroupFoundation, type PracticeKind, type StudentExtraStop } from '@/api/foundation';
import { AnswerOf, Problem } from '@/components/lesson/Blocks';
import { MathProvider, Rich } from '@/components/lesson/Math';
import { Notice } from '@/components/Notice';
import { Skeleton } from '@/components/States';
import { Pill } from '@/components/ui';
import { normalCase } from '@/lib/groups';
import { useTitle } from '@/lib/title';

import { FlowPanel } from './Flow';
import { PracticeRow } from './LessonPractice';
import { lockSentence } from './route';

// An extra stop (spec 42.5): a revision stop a teacher added after a lesson,
// for the whole group, built by the app when it was added. Three parts: the
// review (the lesson's exercises the group got wrong most often, with their
// answers once done), a fresh set (unused exercises of the lesson's sets),
// and a new level check (an unseen exercise of the same set and difficulty
// for each of the lesson's, with its pass mark; passing it passes the
// lesson's level check). Students do them as attempts like a lesson's
// practice (`stop_review`, `stop_fresh` at their own pace, `stop_level_check`
// a test, untimed), with `place` the stop's id. A part that came out short
// (nobody missed anything, the pool ran out) says so kindly.
//
// "/foundation/extra-stops/:stopId": the student's page (the notifications
// link here). "/groups/:id/foundation/extra-stops/:stopId": its teachers'
// page, with every exercise and its answer, how often the group missed each
// review exercise, the students' progress and the lesson flow.

const STATE = { not_yet: { tone: 'neutral', text: 'Not started' }, learning: { tone: 'primary', text: 'Learning' }, done: { tone: 'good', text: 'Done' } } as const;
const when = (iso: string) => new Date(iso).toLocaleString('en-GB', { timeZone: 'Asia/Tashkent', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

/** A kind note where a part has nothing in it, instead of its Start. */
function ShortNote({ icon: Icon, title, children }: { icon: LucideIcon; title: string; children: ReactNode }) {
  return (
    <li className="flex items-start gap-3 rounded-control border border-dashed border-line-strong p-3.5">
      <span className="flex size-9 shrink-0 items-center justify-center rounded-[10px] bg-surface-2 text-ink-2">
        <Icon size={18} aria-hidden="true" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="t-headline block text-ink">{title}</span>
        <span className="t-footnote block text-ink-2">{children}</span>
      </span>
    </li>
  );
}

// --- Students ---------------------------------------------------------------

/** Whether the stop's level check counts for the lesson's (two thirds of its questions, spec 42.5), in words. */
function CountsLine({ x }: { x: { lesson: number; counts_for_lesson: boolean; level_check_size: number; level_check_needed: number } }) {
  return x.counts_for_lesson ? (
    <span className="t-footnote mt-0.5 flex items-start gap-1 font-semibold text-good">
      <CheckCircle2 size={13} className="mt-[3px] shrink-0" aria-hidden="true" /> This level check counts for lesson {x.lesson}: pass it with every question new to you, and lesson {x.lesson}’s level check is passed too.
    </span>
  ) : (
    <span className="t-footnote mt-0.5 flex items-start gap-1 text-ink-2">
      <Info size={13} className="mt-[3px] shrink-0" aria-hidden="true" /> Practice only: it has {x.level_check_size} of the {x.level_check_needed} questions needed to count for lesson {x.lesson}.
    </span>
  );
}

export function ExtraStop() {
  const { stopId = '' } = useParams();
  const q = useStudentExtraStop(stopId);
  const map = useFoundationMap();
  const onMap = extraStopsOf(map.data).find((x) => x.stop.id === stopId);
  const title = q.data ? stopTitle(q.data.number, q.data.lesson) : 'Extra stop';
  useTitle(title);
  return (
    <div className="mx-auto w-full max-w-[860px]">
      <Link to={onMap ? `/foundation/stops/${onMap.unit.id}` : '/foundation'} className="t-subhead mb-3 inline-flex items-center gap-1.5 font-semibold text-ink-2 hover:text-ink">
        <ArrowLeft size={16} aria-hidden="true" /> {onMap ? plainText(onMap.unit.title) : (map.data?.course.title ?? 'Foundation Math')}
      </Link>
      {q.isPending ? (
        <div className="flex flex-col gap-3">
          <Skeleton height={170} radius={16} />
          <Skeleton height={260} radius={16} />
        </div>
      ) : q.isError ? (
        <div className="flex flex-col gap-3">
          <Notice tone={isAbsent(q.error) ? 'info' : 'error'} message={q.error instanceof ApiError && q.error.status === 404 ? 'This extra stop isn’t here. Your teacher may have taken it off the map.' : describeError(q.error)} />
          <Link to="/foundation" className="t-subhead font-bold text-accent hover:underline">
            Back to the course
          </Link>
        </div>
      ) : (
        <StudentStop x={q.data} lessonPassed={onMap?.lesson.progress?.level_check.passed ?? null} />
      )}
    </div>
  );
}

function StopHeader({ eyebrow, title, lessonTitle, children }: { eyebrow: string; title: string; lessonTitle: string; children?: ReactNode }) {
  return (
    <header className="relative overflow-hidden rounded-card border border-teal/35 bg-surface p-5 md:p-6">
      <div className="flex flex-wrap items-start gap-4">
        <span className="flex size-14 shrink-0 items-center justify-center rounded-full bg-teal text-surface shadow-[0_0_0_4px_var(--color-surface),0_0_0_6px_var(--color-teal)]" aria-hidden="true">
          <RotateCcw size={26} strokeWidth={2.4} />
        </span>
        <div className="min-w-0 flex-1 basis-60">
          <p className="t-micro text-teal">{eyebrow}</p>
          <h1 className="text-[26px] font-semibold leading-8 tracking-[-0.02em] text-title">{title}</h1>
          <p className="t-subhead mt-0.5 text-ink-2">{lessonTitle}</p>
        </div>
      </div>
      {children}
    </header>
  );
}

function StudentStop({ x, lessonPassed }: { x: StudentExtraStop; lessonPassed: boolean | null }) {
  const navigate = useNavigate();
  const start = useStartAttempt();
  const [startedKind, setStartedKind] = useState<PracticeKind | null>(null);
  const locked = x.state === 'locked';
  const p = x.progress;
  const lc = p?.level_check ?? { best: null, passed: false, tries: 0, pass_percent: x.pass_percent };
  const open = (id: string) => void navigate(`/foundation/attempts/${id}`);
  const begin = (kind: PracticeKind) => {
    setStartedKind(kind);
    start.mutate({ kind, place: x.id }, { onSuccess: (a) => open(a.id) });
  };
  const startError = start.error ? (start.error instanceof ApiError && start.error.code === 'no_items' ? 'This part has no exercises right now.' : start.error instanceof ApiError && start.error.code === 'lesson_locked' ? lockSentence('not_started', 'extra stop') : describeError(start.error)) : null;
  const row = (kind: 'stop_review' | 'stop_fresh' | 'stop_level_check', icon: LucideIcon, title: string, detail: string, sub?: ReactNode) => (
    <PracticeRow
      key={kind}
      icon={icon}
      title={title}
      detail={detail}
      sub={sub}
      status={p?.practice[kind]}
      level={kind === 'stop_level_check' ? lc : undefined}
      pending={start.isPending && startedKind === kind}
      disabled={start.isPending || locked}
      locked={locked}
      onOpen={open}
      onBegin={() => begin(kind)}
      error={startError && startedKind === kind ? startError : null}
    />
  );
  return (
    <div className="flex flex-col gap-4">
      <StopHeader eyebrow={`Extra stop, revision of lesson ${x.lesson}`} title={stopTitle(x.number, x.lesson)} lessonTitle={plainText(x.lesson_title)}>
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          {x.state === 'done' ? <Pill tone="good">Done</Pill> : locked ? <Pill tone="neutral">Not started yet</Pill> : <Pill tone="primary">Open</Pill>}
          {x.group_state === 'learning' && (
            <Pill tone="info">
              <Users size={11} aria-hidden="true" /> Your class is here
            </Pill>
          )}
        </div>
        <p className="t-body mt-3 max-w-2xl text-ink">Your teacher added this stop so your class can practise lesson {x.lesson} more. Do the three parts in order: first the exercises that were hard, then new ones, then a new level check.</p>
        <Link to={`/foundation/lessons/${x.lesson_id}`} className="t-subhead mt-2 inline-flex items-center gap-1.5 font-bold text-accent hover:underline">
          <BookOpen size={15} aria-hidden="true" /> Read lesson {x.lesson} again
        </Link>
      </StopHeader>

      {locked ? (
        <Notice tone="info" title="Not started yet" message={`${lockSentence(x.lock ?? 'not_started', 'extra stop')} It opens when your class begins it.`} />
      ) : x.state === 'done' ? (
        <div className="flex items-start gap-3 rounded-control bg-good-tint px-4 py-3">
          <CheckCircle2 size={20} className="mt-0.5 shrink-0 text-good" aria-hidden="true" />
          <p className="t-subhead text-ink">
            <b>Extra stop done.</b> {x.level_check > 0 ? `You passed its new level check.` : 'You finished every part.'}{' '}
            {lessonPassed === true ? `Lesson ${x.lesson}’s level check is passed too.` : lessonPassed === false ? `Lesson ${x.lesson}’s own level check is still open: take it from the lesson’s Practice.` : ''} You can still practise here.
          </p>
        </div>
      ) : (
        x.level_check > 0 && <p className="t-subhead rounded-control bg-surface-2 px-4 py-3 text-ink">The stop is done when you pass its new level check ({x.pass_percent}%).</p>
      )}

      <section className="flex flex-col gap-2.5" aria-labelledby="xs-parts">
        <h2 id="xs-parts" className="t-title3 text-ink">
          The three parts
        </h2>
        <ul className="flex flex-col gap-2.5">
          {x.review > 0 ? (
            row('stop_review', ListChecks, '1. Review', `${x.review} ${x.review === 1 ? 'exercise' : 'exercises'} your class got wrong most often. Each answer shows when you finish it.`)
          ) : (
            <ShortNote icon={ListChecks} title="1. Review: nothing to go over">
              Nobody in your class got lesson {x.lesson}’s exercises wrong often, so there is nothing to review here. Well done! Go on with the fresh set.
            </ShortNote>
          )}
          {x.fresh > 0 ? (
            row('stop_fresh', Sparkles, '2. Fresh set', `${x.fresh} new ${x.fresh === 1 ? 'exercise' : 'exercises'} on the same topics, at your own pace.`)
          ) : (
            <ShortNote icon={Sparkles} title="2. Fresh set: none this time">
              There are no new exercises left for lesson {x.lesson} right now. Go over the lesson’s steps and its homework again instead.
            </ShortNote>
          )}
          {x.level_check > 0 ? (
            row('stop_level_check', ClipboardCheck, '3. New level check', `${x.level_check} ${x.level_check === 1 ? 'question' : 'questions'} you haven’t seen, ${x.pass_percent}% to pass. Not timed.`, <CountsLine x={x} />)
          ) : (
            <ShortNote icon={ClipboardCheck} title="3. New level check: not ready">
              There aren’t enough new exercises for a new level check right now. Take lesson {x.lesson}’s own level check again instead, from the lesson’s Practice.
            </ShortNote>
          )}
        </ul>
        <p className="t-footnote text-ink-3">The review and the fresh set are checked one by one: two tries for each exercise. The level check is marked when you hand it in; a new try has new questions of the same kind.</p>
      </section>
    </div>
  );
}

// --- Teachers ---------------------------------------------------------------

export function TeacherExtraStop() {
  const { id = '', stopId = '' } = useParams();
  const groupId = Number(id);
  const q = useTeacherExtraStop(groupId, stopId);
  const g = useFoundationGroup(groupId);
  const map = useFoundationMap();
  useTitle(q.data ? stopTitle(q.data.number, q.data.lesson) : 'Extra stop');
  return (
    <div className="mx-auto w-full max-w-[900px]">
      <Link to={`/groups/${groupId}?tab=foundation`} className="t-subhead mb-3 inline-flex items-center gap-1.5 font-semibold text-ink-2 hover:text-ink">
        <ArrowLeft size={16} aria-hidden="true" /> The group
      </Link>
      {q.isPending ? (
        <div className="flex flex-col gap-3">
          <Skeleton height={150} radius={16} />
          <Skeleton height={320} radius={16} />
        </div>
      ) : q.isError ? (
        <Notice tone={q.error instanceof ApiError && q.error.status === 404 ? 'info' : 'error'} message={q.error instanceof ApiError && q.error.status === 404 ? 'This extra stop isn’t one of this group’s.' : describeError(q.error)} />
      ) : (
        <MathProvider macros={map.data?.macros}>
          <TeacherStopView x={q.data} g={g.data} groupId={groupId} />
        </MathProvider>
      )}
    </div>
  );
}

function TeacherStopView({ x, g, groupId }: { x: TeacherStop; g: GroupFoundation | undefined; groupId: number }) {
  const items = x.items ?? {};
  const isHere = g?.flow.current === x.id || g?.flow.next.start === x.id;
  return (
    <div className="flex flex-col gap-5">
      <StopHeader eyebrow={`Extra stop, revision of lesson ${x.lesson}`} title={stopTitle(x.number, x.lesson)} lessonTitle={plainText(x.lesson_title)}>
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          {x.removed_at ? <Pill tone="neutral">Taken off the map</Pill> : <Pill tone={STATE[x.state].tone}>{STATE[x.state].text}</Pill>}
          <Pill tone="neutral">{x.group.name}</Pill>
          {x.level_check_size > 0 && <Pill tone={x.counts_for_lesson ? 'good' : 'neutral'}>{x.counts_for_lesson ? `Counts for lesson ${x.lesson}` : 'Level check: practice only'}</Pill>}
        </div>
        <p className="t-footnote mt-3 text-ink-3">
          Added by {x.teacher?.name ?? 'a teacher'}, {when(x.created_at)}. Built by the app from the group’s answers; the exercises stay the same.
          {x.removed_at ? ` Taken off ${when(x.removed_at)}; the students’ work on it stays theirs.` : ''}
        </p>
      </StopHeader>

      {!x.removed_at && g && isHere && <FlowPanel groupId={groupId} flow={g.flow} />}

      {x.notes.length > 0 && (
        <div className="flex items-start gap-3 rounded-control bg-watch-tint px-4 py-3" role="note">
          <Info size={18} className="mt-0.5 shrink-0 text-watch" aria-hidden="true" />
          <div className="t-subhead min-w-0 text-ink">
            <p className="font-bold">Some parts are shorter than usual</p>
            {x.notes.map((n) => (
              <p key={n}>{n}</p>
            ))}
          </div>
        </div>
      )}

      {g && g.students.length > 0 && <StopStudents x={x} g={g} groupId={groupId} />}

      <Part title="1. Review" sub={`The lesson’s class work and homework exercises the group got wrong most often, most first (${x.review.length}).`} ids={x.review} x={x} items={items} empty="Nobody in the group got this lesson’s exercises wrong, so there is nothing to review." />
      <Part title="2. Fresh set" sub={`New exercises of the lesson’s sets that nobody in the group has had (${x.fresh.length}).`} ids={x.fresh} x={x} items={items} empty="No unused exercises were left for this lesson." />
      <Part title="3. New level check" sub={`An unseen exercise of the same set and difficulty for each of the lesson’s level check (${x.level_check.length}), ${x.pass_percent}% to pass. ${x.counts_for_lesson ? `It counts for lesson ${x.lesson}: passing it, with every question new to the student, passes the lesson’s level check.` : `Practice only: it has ${x.level_check_size} of the ${x.level_check_needed} questions needed to count for lesson ${x.lesson}.`}`} ids={x.level_check} x={x} items={items} empty="No unseen exercises of the level check’s sets were left, so students can’t take it. They can retake the lesson’s own level check." />
    </div>
  );
}

function StopStudents({ x, g, groupId }: { x: TeacherStop; g: GroupFoundation; groupId: number }) {
  const status = (s: { status: string; final: number; total: number } | undefined) => (!s || s.status === 'new' ? 'Not started' : s.status === 'in_progress' ? `${s.final} of ${s.total}` : 'Done');
  return (
    <section className="flex min-w-0 flex-col gap-2.5" aria-labelledby="xs-students">
      <h2 id="xs-students" className="t-title3 text-ink">
        Students
      </h2>
      <div className="relative max-w-full overflow-x-auto overscroll-x-contain rounded-card border border-line bg-surface">
        <table className="w-full min-w-[520px] border-separate border-spacing-0 text-left">
          <caption className="sr-only">Each student’s work on this extra stop</caption>
          <thead>
            <tr className="t-footnote text-ink-2">
              <th scope="col" className="border-b border-line px-4 py-2 font-semibold">
                Student
              </th>
              <th scope="col" className="border-b border-line px-3 py-2 font-semibold">
                Review
              </th>
              <th scope="col" className="border-b border-line px-3 py-2 font-semibold">
                Fresh set
              </th>
              <th scope="col" className="border-b border-line px-3 py-2 font-semibold">
                Level check
              </th>
            </tr>
          </thead>
          <tbody className="t-subhead">
            {g.students.map((s) => {
              const c = s.extra_stops[x.id];
              const lc = c?.level_check;
              return (
                <tr key={s.client_id}>
                  <th scope="row" className="border-b border-line px-4 py-2 font-normal">
                    <Link to={`/groups/${groupId}/foundation/students/${s.client_id}`} className="font-semibold text-ink hover:text-accent hover:underline">
                      {normalCase(`${s.first_name} ${s.last_name}`)}
                    </Link>
                  </th>
                  <td className="border-b border-line px-3 py-2 text-ink-2">{status(c?.practice.stop_review)}</td>
                  <td className="border-b border-line px-3 py-2 text-ink-2">{status(c?.practice.stop_fresh)}</td>
                  <td className="border-b border-line px-3 py-2">
                    {!lc || lc.tries === 0 ? <span className="text-ink-3">Not taken</span> : <Pill tone={lc.passed ? 'good' : 'watch'}>{lc.passed ? `Passed, ${lc.best}%` : `Best ${lc.best}%`}</Pill>}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function Part({ title, sub, ids, x, items, empty }: { title: string; sub: string; ids: string[]; x: TeacherStop; items: Record<string, FoundationItem>; empty: string }) {
  return (
    <section className="flex flex-col gap-2.5">
      <div>
        <h2 className="t-title3 text-ink">{title}</h2>
        <p className="t-footnote text-ink-2">{sub}</p>
      </div>
      {ids.length === 0 ? (
        <p className="t-subhead rounded-control border border-dashed border-line-strong px-4 py-3 text-ink-2">{empty}</p>
      ) : (
        <ol className="flex flex-col divide-y divide-line overflow-hidden rounded-card border border-line bg-surface">
          {ids.map((id, k) => {
            const it = items[id];
            const missed = x.missed?.[id];
            const set = it ? x.sets?.[it.set] : undefined;
            return (
              <li key={id} className="flex flex-col gap-2 px-4 py-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="t-footnote flex size-6 items-center justify-center rounded-[7px] bg-surface-2 font-bold text-ink tabular">{k + 1}</span>
                  {missed && (
                    <Pill tone="bad">
                      Missed by {missed.students} {missed.students === 1 ? 'student' : 'students'}, {missed.wrong} wrong {missed.wrong === 1 ? 'answer' : 'answers'}
                    </Pill>
                  )}
                  {it && <span className="t-footnote text-ink-3">{it.difficulty}</span>}
                </div>
                {it ? (
                  <>
                    <div className="lx min-w-0 text-ink">
                      {set && (
                        <p className="t-footnote text-ink-2">
                          <Rich text={set.instruction} />
                        </p>
                      )}
                      <Problem it={it} figures={x.figures ?? {}} />
                    </div>
                    {(it.answer || it.answer_figure) && (
                      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 rounded-control bg-good-tint px-3.5 py-2">
                        <span className="t-micro text-good">The answer</span>
                        <div className="min-w-0 flex-1">
                          <AnswerOf answer={it.answer} corrected={it.answer_corrected} figure={it.answer_figure ? (x.figures?.[it.answer_figure] ?? null) : null} teacher />
                        </div>
                      </div>
                    )}
                    {it.note && <p className="t-footnote text-ink-2">Note: {it.note}</p>}
                  </>
                ) : (
                  <p className="t-footnote text-ink-3">This exercise isn’t in the course any more.</p>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
