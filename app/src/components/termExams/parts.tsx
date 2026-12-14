import { Check, Minus, X } from 'lucide-react';

import { KIND_LABEL, sittingName, type ExamRef, type Mark, type StudentExam } from '@/api/termExams';
import { Pill } from '@/components/ui';
import { formatDate, schoolClock, schoolDate } from '@/lib/schedule';

// Pieces the term exams' pages share (spec 35): how a sitting is named and
// when it is, a calendar leaf for its day, and a paper's questions as tiles.

const DAY_MS = 86_400_000;

/** "Mid-term exam, Math retake". */
export const sittingTitle = (s: { exam: ExamRef; subject: 'english' | 'math'; retake: boolean }) => `${KIND_LABEL[s.exam.kind]}, ${sittingName(s)}`;

/** The room as the office wrote it; a bare number is "Room 7". */
export const roomText = (room: string) => (/^\d+$/.test(room.trim()) ? `Room ${room.trim()}` : room);

/** "Sat, 5 Dec, 09:00 to 10:10", in school time. */
export function sittingWhen(starts: string, ends: string): string {
  const s = Date.parse(starts);
  return `${formatDate(schoolDate(s))}, ${schoolClock(s)} to ${schoolClock(Date.parse(ends))}`;
}

/** "Today at 09:00", "Tomorrow at 09:00", "In 5 days", for a time to come. */
export function untilText(starts: string, now: number): string {
  const s = Date.parse(starts);
  const days = Math.round((Date.parse(`${schoolDate(s)}T00:00:00Z`) - Date.parse(`${schoolDate(now)}T00:00:00Z`)) / DAY_MS);
  if (days <= 0) return `Today at ${schoolClock(s)}`;
  if (days === 1) return `Tomorrow at ${schoolClock(s)}`;
  return `In ${days} days`;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** A calendar leaf: the month over the day's number. */
export function DateLeaf({ iso, tone = 'primary' }: { iso: string; tone?: 'primary' | 'muted' }) {
  const d = new Date(`${schoolDate(Date.parse(iso))}T00:00:00Z`);
  return (
    <span aria-hidden="true" className="flex w-[52px] shrink-0 flex-col self-start overflow-hidden rounded-[12px] border border-line bg-surface text-center shadow-[0_2px_8px_-4px_rgba(0,0,0,0.18)]">
      <span className={`py-0.5 text-[10.5px] font-bold uppercase tracking-wide ${tone === 'primary' ? 'bg-primary text-on-primary' : 'bg-surface-2 text-ink-2'}`}>{MONTHS[d.getUTCMonth()]}</span>
      <span className="t-number py-1 text-[22px] leading-none text-ink">{d.getUTCDate()}</span>
    </span>
  );
}

/** Where a paper stands, as a pill. */
export function StateChip({ e }: { e: StudentExam }) {
  switch (e.state) {
    case 'upcoming':
      return <Pill tone="info">Coming up</Pill>;
    case 'in_progress':
      return <Pill tone="primary">On now</Pill>;
    case 'waiting':
      return <Pill tone="watch">Being checked</Pill>;
    case 'absent':
      return <Pill>Absent</Pill>;
    case 'late':
      return <Pill>Late</Pill>;
    case 'annulled':
      return <Pill tone="bad">Annulled</Pill>;
    case 'published':
      return e.result ? <Pill tone={e.result.percent >= 80 ? 'good' : e.result.percent >= 60 ? 'primary' : 'watch'}>{`${e.result.correct} of ${e.result.total}`}</Pill> : <Pill>Published</Pill>;
  }
}

const TILE: Record<Mark, string> = {
  right: 'border-good/35 bg-good-tint text-good',
  wrong: 'border-bad/35 bg-bad-tint text-bad',
  skipped: 'border-line bg-surface-2 text-ink-3',
};
const MARK_ICON = { right: Check, wrong: X, skipped: Minus };
export const MARK_LABEL: Record<Mark, string> = { right: 'Right', wrong: 'Wrong', skipped: 'Skipped' };

/** A paper's questions in order, each a tile coloured by its mark, with the counts under them. */
export function MarkGrid({ marks }: { marks: Mark[] }) {
  const count = (m: Mark) => marks.filter((x) => x === m).length;
  return (
    <div>
      <ol className="grid grid-cols-[repeat(auto-fill,minmax(46px,1fr))] gap-1.5">
        {marks.map((m, i) => {
          const I = MARK_ICON[m];
          return (
            <li key={i} title={`Question ${i + 1}: ${MARK_LABEL[m].toLowerCase()}`} className={`flex h-11 flex-col items-center justify-center rounded-[10px] border ${TILE[m]}`}>
              <span className="t-number text-[14px] leading-none">{i + 1}</span>
              <I size={12} strokeWidth={3} aria-label={MARK_LABEL[m]} className="mt-0.5" />
            </li>
          );
        })}
      </ol>
      <p className="t-footnote mt-3 flex flex-wrap gap-x-4 gap-y-1 text-ink-2">
        {(['right', 'wrong', 'skipped'] as Mark[]).map((m) => (
          <span key={m} className="inline-flex items-center gap-1.5">
            <span className={`size-2.5 rounded-full border ${TILE[m]}`} aria-hidden="true" />
            {MARK_LABEL[m]} <span className="tabular font-semibold text-ink">{count(m)}</span>
          </span>
        ))}
      </p>
    </div>
  );
}
