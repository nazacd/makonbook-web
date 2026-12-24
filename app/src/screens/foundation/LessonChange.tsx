import { AlertTriangle, ArrowRight, BookCheck, RotateCcw, Users } from 'lucide-react';
import { useId, useState } from 'react';

import { ApiError } from '@/api/client';
import { describeError } from '@/api/errors';
import { plainText, useFlowStep, useLessonPreview, type Flow, type LessonChange, type Snapshot } from '@/api/foundation';
import { Spinner } from '@/components/Button';
import { Skeleton } from '@/components/States';
import { Modal } from '@/components/ui';

// Setting the group's lesson (spec 42.3): "Where is your group?" the first
// time (the setup: any lesson, `flow.setup.suggested` picked first), and
// "Change lesson" at any time after. A lesson is picked, its effects are read
// from the dry run (`…/flow/lesson/preview`) and shown plainly before
// anything changes: the lessons that become done as taught before the app
// (the students owe nothing there), those that open again, how many students
// are told, and the expected end and lateness before and after. A change of
// 3 lessons or more after the setup needs a reason and a manager reviews it.
// Applying it is one action in the flow, so Undo takes it back exactly.

const day = (iso: string | null) => (iso ? new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }) : 'not known yet');
const late = (n: number | null) => (n == null ? 'not known' : n > 0 ? `${n} ${n === 1 ? 'day' : 'days'} late` : n < 0 ? `${-n} ${n === -1 ? 'day' : 'days'} early` : 'on time');
const moved = (j: number) => (j === 0 ? 'the same lesson' : j > 0 ? `${j} ${j === 1 ? 'lesson' : 'lessons'} on` : `${-j} ${j === -1 ? 'lesson' : 'lessons'} back`);

/** What the teacher reads after a set. */
export function changeWords(c: LessonChange): string {
  return `The group is at lesson ${c.number} now. ${c.students} ${c.students === 1 ? 'student was' : 'students were'} told.${c.needs_review ? ' A manager will review the change.' : ''}`;
}

export function LessonChangeDialog({ groupId, flow, onClose, onDone }: { groupId: number; flow: Flow; onClose: () => void; onDone: (c: LessonChange) => void }) {
  const setup = !flow.setup.done;
  const lessons = flow.places.filter((p) => p.kind === 'lesson');
  const here = flow.places.find((p) => p.state === 'learning') ?? flow.places.find((p) => p.state !== 'done' && !p.skipped);
  const nowLesson = setup ? flow.setup.suggested : (here?.lesson_id ?? flow.setup.suggested);
  const [lesson, setLesson] = useState<string>(setup ? flow.setup.suggested : nowLesson);
  const [reason, setReason] = useState('');
  const preview = useLessonPreview(groupId, lesson);
  const step = useFlowStep(groupId);
  const id = useId();
  const c = preview.data;
  const titles = new Map(flow.places.map((p) => [p.id, plainText(p.title)]));
  const nothing = !!c && c.jump === 0 && c.outside.length === 0 && c.reopened.length === 0 && !setup;
  const reasonMissing = step.error instanceof ApiError && step.error.code === 'reason_required';
  const apply = () => {
    if (!c) return;
    step.mutate({ action: 'set', lesson, reason: reason.trim() || undefined }, { onSuccess: (r) => r.change && onDone(r.change) });
  };
  return (
    <Modal
      title={setup ? 'Where is your group?' : 'Change the group’s lesson'}
      subtitle={setup ? 'Choose the lesson your group is on now.' : 'Pick the lesson your group is really on. You see what changes before anything happens.'}
      onClose={onClose}
      width={540}
      footer={
        <>
          <button type="button" onClick={onClose} className="h-10 rounded-full border border-line-strong px-4 text-[14px] font-bold text-ink hover:bg-surface-2">
            Cancel
          </button>
          <button type="button" onClick={apply} disabled={!c || preview.isFetching || nothing || step.isPending} className="lift inline-flex h-10 items-center gap-1.5 rounded-full bg-primary px-4 text-[14px] font-bold text-on-primary hover:bg-primary-hover disabled:opacity-50">
            {step.isPending ? <Spinner className="size-4" /> : <ArrowRight size={16} strokeWidth={2.6} aria-hidden="true" />} {setup ? 'Start here' : 'Change the lesson'}
          </button>
        </>
      }>
      <div className="flex flex-col gap-4">
        {setup && <p className="t-subhead text-ink">The lessons before it count as taught before the app: your students owe nothing there, and they count as done for them. You can change it later.</p>}
        <label className="flex min-w-0 flex-col gap-1">
          <span className="t-footnote font-bold text-ink-2">Lesson</span>
          <select value={lesson} onChange={(e) => (step.reset(), setLesson(e.target.value))} className="h-11 w-full min-w-0 rounded-control border border-line bg-surface px-3 text-[15px] text-ink">
            {lessons.map((l) => (
              <option key={l.id} value={l.id}>
                {plainText(l.title)}
                {l.id === nowLesson ? (setup ? ' (suggested)' : ' (now)') : ''}
              </option>
            ))}
          </select>
        </label>

        {preview.isPending ? (
          <Skeleton height={140} radius={12} />
        ) : preview.isError ? (
          <p className="t-footnote text-bad" role="alert">
            {describeError(preview.error)}
          </p>
        ) : nothing ? (
          <p className="t-subhead rounded-control bg-surface-2 px-4 py-3 text-ink-2">The group is on this lesson already. Nothing changes.</p>
        ) : (
          <Effects c={c!} titles={titles} />
        )}

        {c && !setup && !nothing && (
          <label className="flex min-w-0 flex-col gap-1" htmlFor={`${id}-reason`}>
            <span className="t-footnote font-bold text-ink-2">{c.needs_reason ? 'Why does the group move this far?' : 'Why (if you like)'}</span>
            <textarea
              id={`${id}-reason`}
              value={reason}
              maxLength={500}
              rows={2}
              onChange={(e) => (step.reset(), setReason(e.target.value))}
              aria-invalid={reasonMissing}
              aria-describedby={`${id}-reason-help`}
              placeholder={c.needs_reason ? 'For example: the group studied these lessons with another teacher' : ''}
              className="w-full min-w-0 resize-y rounded-control border border-line bg-surface px-3 py-2 text-[15px] text-ink aria-[invalid=true]:border-bad"
            />
            <span id={`${id}-reason-help`} className={`t-footnote ${reasonMissing ? 'font-bold text-bad' : 'text-ink-3'}`}>
              {reasonMissing ? 'Write why the group moves this far. It is needed for a change of 3 lessons or more.' : c.needs_reason ? 'Needed for a change of 3 lessons or more. Your manager reads it.' : 'Kept in the group’s history.'}
            </span>
          </label>
        )}
        {step.error && !reasonMissing ? (
          <p className="t-footnote text-bad" role="alert">
            {describeError(step.error)}
          </p>
        ) : null}
      </div>
    </Modal>
  );
}

function Effects({ c, titles }: { c: LessonChange; titles: Map<string, string> }) {
  const names = (ids: string[]) => ids.map((x) => titles.get(x) ?? x);
  const stops = new Set(c.extra_stops);
  return (
    <div className="flex flex-col gap-3 rounded-control border border-line bg-surface-2 px-4 py-3.5">
      <p className="t-subhead text-ink">
        {c.setup ? (
          <>
            Your group starts at <b>lesson {c.number}</b>: {plainText(c.title)}.
          </>
        ) : (
          <>
            From <b>lesson {c.from_lesson}</b> to <b>lesson {c.number}</b>: {moved(c.jump)}.
          </>
        )}
      </p>
      {c.outside.length > 0 && (
        <Group icon={BookCheck} tone="text-good" title={`Done, taught before the app (${c.outside.length})`} note="Your students owe nothing there. They can still read and practise them." items={names(c.outside)} />
      )}
      {c.reopened.length > 0 && (
        <Group
          icon={RotateCcw}
          tone="text-watch"
          title={`Open again (${c.reopened.length})`}
          note={`The group does ${c.reopened.length === 1 ? 'it' : 'them'} again. Your students’ work stays theirs.${stops.size ? ' Extra stops keep their exercises.' : ''}`}
          items={names(c.reopened)}
        />
      )}
      <p className="t-footnote flex items-center gap-1.5 text-ink-2">
        <Users size={14} className="shrink-0" aria-hidden="true" /> {c.students} {c.students === 1 ? 'student is' : 'students are'} told: “Your group is at lesson {c.number}”.
      </p>
      <Ends before={c.before} after={c.after} />
      {c.needs_review && (
        <p className="t-footnote flex items-start gap-2 rounded-control bg-watch-tint px-3 py-2 text-ink">
          <AlertTriangle size={15} className="mt-0.5 shrink-0 text-watch" aria-hidden="true" />
          <span>A change of 3 lessons or more needs a reason. It applies at once, and a manager will review it.</span>
        </p>
      )}
    </div>
  );
}

function Group({ icon: Icon, tone, title, note, items }: { icon: typeof BookCheck; tone: string; title: string; note: string; items: string[] }) {
  const shown = items.slice(0, 6);
  return (
    <div>
      <p className="t-subhead flex items-center gap-1.5 font-bold text-ink">
        <Icon size={15} className={`shrink-0 ${tone}`} aria-hidden="true" /> {title}
      </p>
      <ul className="t-footnote mt-1 flex flex-col gap-0.5 pl-6 text-ink-2">
        {shown.map((x) => (
          <li key={x} className="list-disc">
            {x}
          </li>
        ))}
        {items.length > shown.length && <li className="list-none">and {items.length - shown.length} more</li>}
      </ul>
      <p className="t-footnote mt-1 text-ink-3">{note}</p>
    </div>
  );
}

function Ends({ before, after }: { before: Snapshot; after: Snapshot }) {
  const same = before.expected_end === after.expected_end && before.late_days === after.late_days;
  return (
    <div className="t-footnote text-ink-2">
      <p>
        Expected end: {day(before.expected_end)}
        {!same && (
          <>
            {' '}
            <ArrowRight size={12} className="inline align-[-1px]" aria-label="becomes" /> <b className="text-ink">{day(after.expected_end)}</b>
          </>
        )}
        {after.beyond_schedule ? ' (past the end of the group’s timetable)' : ''}
      </p>
      <p>
        The course is {late(before.late_days)}
        {!same && (
          <>
            {' '}
            <ArrowRight size={12} className="inline align-[-1px]" aria-label="becomes" /> <b className="text-ink">{late(after.late_days)}</b>
          </>
        )}
        .
      </p>
    </div>
  );
}
