import { Flag } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

import type { MakoAnswer, ReportReason } from '@/api/coming';
import { useAiAnswer, useReportAnswer } from '@/api/consent';
import { describeError } from '@/api/errors';

const REASONS: { value: ReportReason; label: string }[] = [
  { value: 'wrong', label: 'It’s wrong' },
  { value: 'unclear', label: 'It’s hard to understand' },
  { value: 'offensive', label: 'It’s rude or not OK' },
  { value: 'other', label: 'Something else' },
];

/**
 * "Report this answer", under everything Mako writes: a reason and a word
 * more, in place. Once per answer; then it says thank you. Nothing with a
 * server that takes no reports.
 */
export function ReportAnswer({ answer, what = 'answer', reported = false }: { answer: MakoAnswer; /** A remix is a question he made. */ what?: 'answer' | 'hint' | 'question'; /** This person reported it before. */ reported?: boolean }) {
  const report = useReportAnswer();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<ReportReason>('wrong');
  const [note, setNote] = useState('');
  // Opened near the bottom of Mako's panel: all of it comes into view.
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (open) form.current?.scrollIntoView({ block: 'nearest' });
  }, [open]);
  // The reports came to the API together with the question about the AI.
  const here = useAiAnswer() !== undefined;
  if (!here) return null;
  if (reported || report.isSuccess)
    return (
      <p role="status" className="t-caption mt-1.5 text-ink-3">
        Reported. Thank you.
      </p>
    );
  if (!open)
    return (
      <button type="button" onClick={() => setOpen(true)} className="t-caption mt-1.5 inline-flex min-h-6 items-center gap-1 font-medium text-ink-3 hover:text-ink">
        <Flag size={12} aria-hidden="true" /> Report this {what}
      </button>
    );
  return (
    <form
      ref={form}
      className="mt-2 rounded-control border border-line bg-surface p-3 text-left"
      aria-label={`Report this ${what}`}
      onSubmit={(e) => {
        e.preventDefault();
        report.mutate({ answer, reason, note: note.trim() });
      }}>
      <fieldset>
        <legend className="t-footnote mb-1.5 font-semibold text-ink">What’s wrong with it?</legend>
        {REASONS.map((r) => (
          <label key={r.value} className="t-footnote flex min-h-8 cursor-pointer items-center gap-2 text-ink">
            <input type="radio" name={`report-${JSON.stringify(answer)}`} checked={reason === r.value} onChange={() => setReason(r.value)} className="size-4 accent-[var(--color-primary)]" />
            {r.label}
          </label>
        ))}
      </fieldset>
      <textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} rows={2} placeholder="Tell us more (optional)" aria-label="Tell us more (optional)" className="t-footnote mt-1.5 w-full resize-none rounded-chip border border-line-strong bg-surface px-2.5 py-1.5 text-ink outline-none placeholder:text-ink-3 focus:border-accent" />
      <p className="t-caption mt-1 text-ink-2">{what === 'question' ? 'The school’s team reads this question.' : what === 'hint' ? 'The school’s team reads the question and this hint.' : 'The school’s team reads the question, what you asked just before and this answer.'} Nobody reads the rest of your conversation.</p>
      {report.isError && <p className="t-caption mt-1.5 font-semibold text-bad">{describeError(report.error)}</p>}
      <div className="mt-2 flex gap-2">
        <button type="submit" disabled={report.isPending} className="t-footnote h-8 rounded-full bg-primary px-3.5 font-semibold text-on-primary hover:bg-primary-hover disabled:opacity-60">
          Send report
        </button>
        <button type="button" onClick={() => setOpen(false)} className="t-footnote h-8 rounded-full px-3 font-semibold text-ink-2 hover:bg-surface-2">
          Cancel
        </button>
      </div>
    </form>
  );
}
