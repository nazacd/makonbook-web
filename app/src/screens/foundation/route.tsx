import { CalendarClock, ClipboardCheck, Lock, Trophy } from 'lucide-react';
import { useNavigate } from 'react-router';

import { describeError } from '@/api/errors';
import { useStartAttempt, type CheckProgress, type FoundationMap, type FoundationTest, type FoundationUnit } from '@/api/foundation';
import { dueLong } from '@/components/assignments/format';
import { Spinner } from '@/components/Button';
import { LockedModal } from '@/components/shell/LockedModal';
import { Modal, Pill } from '@/components/ui';
import type { NodeState } from '@/screens/roadmap/JourneyMap';

// What the Foundation course's map (`FoundationMap`) and a stop's page
// (`FoundationStop`) share: a stop's state, why a lesson is locked, and a
// checkpoint's or month test's row with Start.

export type Lock = 'enrolled_only' | 'previous_lesson';

/** A stop is done when every lesson is, open while any lesson opens, else locked. */
export function unitState(u: FoundationUnit): NodeState {
  if (u.lessons.length > 0 && u.lessons.every((l) => l.state === 'done')) return 'done';
  return u.lessons.some((l) => l.state !== 'locked') ? 'open' : 'locked';
}

/** A locked stop's reason: `enrolled_only` when a free account can't open any of it. */
export function unitLock(u: FoundationUnit): Lock | null {
  if (unitState(u) !== 'locked') return null;
  return u.lessons.every((l) => l.lock === 'enrolled_only') ? 'enrolled_only' : 'previous_lesson';
}

/** The month tests that come after this stop's lessons. */
export function testsAfter(course: FoundationMap, u: FoundationUnit): FoundationTest[] {
  return course.tests.filter((t) => u.lessons.some((l) => l.id === t.after_lesson));
}

/** Why a lesson can't be opened: the free account's limit, or the lesson before. */
export function LockNotice({ lock, onClose }: { lock: Lock; onClose: () => void }) {
  if (lock === 'enrolled_only')
    return <LockedModal title="This lesson is locked" message="Free accounts read the first lessons of the course. Enrol at SATMAKON to open every lesson, with practice, level checks and tests." onClose={onClose} />;
  return (
    <Modal title="Not open yet" onClose={onClose} width={440}>
      <p className="t-subhead text-ink-2">Finish the lesson before, or wait for your class to reach it.</p>
    </Modal>
  );
}

/** Where a checkpoint or a month test stands, as a node on the map draws it. */
export function checkState(progress: CheckProgress | null | undefined): NodeState {
  if (progress == null) return 'open'; // a teacher: no progress, everything open
  if (progress.passed) return 'done';
  return progress.open ? 'open' : 'locked';
}

/**
 * A stop's checkpoint or a month test: timed, practice only. It opens with
 * the lesson it follows; then Start (or Continue an open one), with the best
 * score so far.
 */
export function TestRow({ kind, place, title, detail, progress, after }: { kind: 'checkpoint' | 'month_test'; place: string; title: string; detail: string; progress: CheckProgress | null | undefined; after: number | undefined }) {
  const navigate = useNavigate();
  const start = useStartAttempt();
  const open = !!progress?.open;
  const checkpoint = kind === 'checkpoint';
  const Icon = checkpoint ? ClipboardCheck : Trophy;
  const go = () => (progress?.attempt_id ? void navigate(`/foundation/attempts/${progress.attempt_id}`) : start.mutate({ kind, place }, { onSuccess: (a) => void navigate(`/foundation/attempts/${a.id}`) }));
  return (
    <div className={`flex flex-wrap items-center gap-x-3 gap-y-2 rounded-card border p-3.5 ${open || progress == null ? 'border-line bg-surface' : 'border-dashed border-line-strong bg-surface'}`}>
      <span className={`flex shrink-0 items-center justify-center ${checkpoint ? 'size-9 rounded-full' : 'size-10 rounded-[12px]'} ${open || progress == null ? (checkpoint ? 'bg-accent-tint text-accent' : 'bg-watch-tint text-watch') : 'bg-surface-2 text-ink-2'}`}>
        <Icon size={checkpoint ? 17 : 19} aria-hidden="true" />
      </span>
      <span className="min-w-0 flex-1 basis-44">
        <span className="t-headline block text-ink">{title}</span>
        <span className="t-footnote block text-ink-2">{detail}</span>
        {progress?.due_at && (
          <span className="t-footnote flex items-center gap-1 text-ink-2">
            <CalendarClock size={12} aria-hidden="true" /> Due {dueLong(progress.due_at)}
          </span>
        )}
      </span>
      <span className="flex items-center gap-2">
        {progress?.best != null && <Pill tone={progress.passed ? 'good' : 'watch'}>Best {progress.best}%</Pill>}
        {progress == null ? (
          <Pill tone="neutral">Practice only</Pill>
        ) : open ? (
          <button type="button" onClick={go} disabled={start.isPending} className="lift inline-flex h-9 items-center gap-1.5 rounded-full bg-primary px-4 text-[13.5px] font-bold text-on-primary hover:bg-primary-hover disabled:opacity-60">
            {start.isPending && <Spinner className="size-3.5" />}
            {progress.attempt_id ? 'Continue' : progress.tries > 0 ? 'Try again' : 'Start'}
          </button>
        ) : (
          <Pill tone="neutral">
            <Lock size={11} aria-hidden="true" /> {after ? `Opens with lesson ${after}` : 'Locked'}
          </Pill>
        )}
      </span>
      {start.error ? (
        <p role="alert" className="t-footnote w-full text-bad">
          {describeError(start.error)}
        </p>
      ) : null}
    </div>
  );
}

/** A checkpoint's line under its title. */
export const checkpointDetail = (u: FoundationUnit) => `${u.checkpoint.questions} questions, ${u.checkpoint.time_limit_minutes} minutes, ${u.checkpoint.pass_percent}% to pass`;

/** A month test's line under its title. */
export const testDetail = (t: FoundationTest) => `${t.questions} questions${t.time_limit_minutes ? `, ${t.time_limit_minutes} minutes` : ''}, ${t.pass_percent}% to pass. Practice only.`;
