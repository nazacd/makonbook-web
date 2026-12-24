import { Check, ChevronDown, ClipboardList, Minus } from 'lucide-react';
import { useState } from 'react';

import { useMyHomeworkChecks, type GroupCheck, type MyHomeworkMark } from '@/api/homework';
import { Pill, Widget, WidgetLabel } from '@/components/ui';
import { normalCase, parseClassName } from '@/lib/groups';
import { formatDate, schoolClock } from '@/lib/schedule';

// The homework checks (spec 43.3), read only: on a lesson day a support
// teacher marks each student's homework in the phone app. The student sees
// their own marks in a quiet widget on Your progress, said plainly and never
// as a telling-off; a teacher sees the group's checks, each student's mark
// and who gave it. Without checks (or with an API that has none yet) both
// draw nothing.

const FEW = 5;

/** The student's own marks, by lesson day. */
export function MyHomeworkChecks() {
  const marks = useMyHomeworkChecks().data ?? [];
  const [all, setAll] = useState(false);
  if (marks.length === 0) return null;
  const groups = new Set(marks.map((m) => m.group.id)).size;
  const shown = all ? marks : marks.slice(0, FEW);
  return (
    <Widget accent="var(--color-slate)" className="mt-3.5">
      <WidgetLabel icon={ClipboardList} label="Homework checks" accent="var(--color-slate)" />
      <p className="t-footnote mb-2 text-ink-2">A support teacher looks at your homework on lesson days.</p>
      <ul className="divide-y divide-line">
        {shown.map((m) => (
          <MyMark key={m.check_id} m={m} withGroup={groups > 1} />
        ))}
      </ul>
      {marks.length > FEW && (
        <button type="button" onClick={() => setAll((v) => !v)} aria-expanded={all} className="t-footnote mt-2 font-bold text-accent hover:underline">
          {all ? 'Show fewer' : `Show all ${marks.length}`}
        </button>
      )}
    </Widget>
  );
}

function MyMark({ m, withGroup }: { m: MyHomeworkMark; withGroup: boolean }) {
  const subject = parseClassName(m.group.name).subject;
  return (
    <li className="flex items-center justify-between gap-4 py-2.5 first:pt-0 last:pb-0">
      <span className="min-w-0">
        <span className="t-subhead block text-ink">
          {formatDate(m.day)}
          {withGroup && subject ? <span className="text-ink-2">, {subject}</span> : null}
        </span>
        <span className="t-caption block truncate font-medium text-ink-2">Checked by {normalCase(m.by)}</span>
      </span>
      <MarkPill done={m.done} />
    </li>
  );
}

function MarkPill({ done }: { done: boolean }) {
  return done ? (
    <Pill tone="good">
      <Check size={12} strokeWidth={3} aria-hidden="true" /> Done
    </Pill>
  ) : (
    <Pill tone="neutral">Not done</Pill>
  );
}

// --- Teachers -----------------------------------------------------------------

const STATUS = { open: { tone: 'primary', text: 'Not finished yet' }, finished: { tone: 'good', text: 'Finished' }, closed: { tone: 'neutral', text: 'Never finished' } } as const;

/** A group's checks, newest first; the newest is open. */
export function HomeworkChecks({ checks }: { checks: GroupCheck[] }) {
  return (
    <section className="flex flex-col gap-3" aria-labelledby="hc-title">
      <div>
        <h2 id="hc-title" className="t-title3 text-ink">
          Homework checks
        </h2>
        <p className="t-subhead text-ink-2">The support teacher marks each student’s homework on lesson days, in the phone app. These are the last 60 days, to read only.</p>
      </div>
      <ul className="flex flex-col gap-2.5">
        {checks.map((c, i) => (
          <li key={c.id}>
            <CheckCard c={c} first={i === 0} />
          </li>
        ))}
      </ul>
    </section>
  );
}

function CheckCard({ c, first }: { c: GroupCheck; first: boolean }) {
  const [open, setOpen] = useState(first);
  const st = STATUS[c.status];
  // The students counted are the group's on that day; one who has left since is still listed with their mark.
  const done = c.students.filter((s) => s.mark?.done).length;
  const notDone = c.students.filter((s) => s.mark && !s.mark.done).length;
  const absent = c.students.filter((s) => !s.mark && s.attendance === 'absent').length;
  const unmarked = c.students.length - done - notDone - absent;
  return (
    <article className="overflow-hidden rounded-card border border-line bg-surface">
      <h3>
        <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-surface-2">
          <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-1.5">
            <span className="min-w-0 flex-1 basis-48">
              <span className="t-headline block text-ink">{formatDate(c.day)}</span>
              <span className="t-footnote block text-ink-2">
                {done} done, {notDone} not done{absent > 0 ? `, ${absent} absent` : ''}{unmarked > 0 ? `, ${unmarked} not marked` : ''}
              </span>
              {c.support_teacher && <span className="t-footnote block text-ink-2">Support teacher: {normalCase(c.support_teacher.name)}</span>}
            </span>
            <Pill tone={st.tone}>{st.text}</Pill>
          </span>
          <ChevronDown size={17} className={`shrink-0 text-ink-3 transition-transform motion-reduce:transition-none ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
        </button>
      </h3>
      {open && (
        <div className="border-t border-line">
          {c.covers_from && <p className="t-footnote px-4 pt-3 text-ink-2">For the lessons since {formatDate(c.covers_from)}.</p>}
          <ul className="divide-y divide-line px-4">
            {c.students.map((s) => (
              <li key={s.client_id} className="flex items-center justify-between gap-4 py-2.5">
                <span className="min-w-0">
                  <span className="t-subhead block truncate font-semibold text-ink">{normalCase(`${s.first_name} ${s.last_name}`)}</span>
                  {s.mark && (
                    <span className="t-footnote block truncate text-ink-2">
                      Marked by {normalCase(s.mark.by.name)}, {schoolClock(Date.parse(s.mark.marked_at))}
                    </span>
                  )}
                </span>
                {!s.mark && s.attendance === 'absent' ? (
                  <Pill tone="neutral">Absent</Pill>
                ) : !s.mark ? (
                  <span className="t-footnote inline-flex shrink-0 items-center gap-1 text-ink-3">
                    <Minus size={13} aria-hidden="true" /> Not marked
                  </span>
                ) : s.mark.done ? (
                  <MarkPill done />
                ) : (
                  <Pill tone="watch">Not done</Pill>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </article>
  );
}
