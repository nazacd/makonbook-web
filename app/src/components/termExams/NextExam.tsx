import { Clock, DoorOpen, Users } from 'lucide-react';
import type { CSSProperties } from 'react';

import type { StudentExam } from '@/api/termExams';
import { KIND_ART, KIND_COLOR } from '@/components/termExams/grades';
import { DateLeaf, roomText, sittingTitle, sittingWhen, untilText } from '@/components/termExams/parts';
import { Pill } from '@/components/ui';
import { useNow } from '@/lib/clock';

// The exams to come (spec 35): the next one large, with its picture and a
// countdown to the minute; the rest as rows under it.

function Countdown({ starts, now }: { starts: string; now: number }) {
  const left = Math.max(0, Date.parse(starts) - now);
  const parts = [
    { n: Math.floor(left / 86_400_000), unit: 'days', one: 'day' },
    { n: Math.floor(left / 3_600_000) % 24, unit: 'hours', one: 'hour' },
    { n: Math.floor(left / 60_000) % 60, unit: 'minutes', one: 'minute' },
  ];
  return (
    <div className="flex gap-2 lg:mr-9" role="timer" aria-label={`Starts in ${parts.map((p) => `${p.n} ${p.n === 1 ? p.one : p.unit}`).join(', ')}`}>
      {parts.map((p) => (
        <span key={p.unit} className="flex w-[64px] flex-col items-center rounded-[14px] border border-line bg-surface-2 py-2" aria-hidden="true">
          <span className="t-number text-[26px] leading-none text-ink">{String(p.n).padStart(2, '0')}</span>
          <span className="t-caption mt-1 font-semibold text-ink-3">{p.n === 1 ? p.one : p.unit}</span>
        </span>
      ))}
    </div>
  );
}

function Facts({ e }: { e: StudentExam }) {
  return (
    <ul className="t-subhead mt-3 flex flex-wrap gap-x-5 gap-y-1.5 text-ink">
      <li className="inline-flex items-center gap-1.5">
        <Clock size={15} className="text-ink-3" aria-hidden="true" />
        {sittingWhen(e.starts_at, e.ends_at)}
      </li>
      <li className="inline-flex items-center gap-1.5">
        <DoorOpen size={15} className="text-ink-3" aria-hidden="true" />
        {e.room ? roomText(e.room) : 'Room to be told'}
      </li>
      <li className="inline-flex min-w-0 items-center gap-1.5">
        <Users size={15} className="shrink-0 text-ink-3" aria-hidden="true" />
        <span className="truncate">{e.group_name}</span>
      </li>
    </ul>
  );
}

export function NextExams({ coming }: { coming: StudentExam[] }) {
  const now = useNow();
  const [next, ...rest] = coming;
  if (!next) return null;
  const on = next.state === 'in_progress';
  const tint = KIND_COLOR[next.exam.kind];
  return (
    <section aria-labelledby="coming" className="gr-rise" style={{ '--delay': '80ms' } as CSSProperties}>
      <h2 id="coming" className="t-headline mb-2.5 text-ink">
        Coming up
      </h2>
      <article
        className="mb-frostcorner relative overflow-hidden rounded-card border border-line bg-surface p-5"
        style={{ backgroundImage: `radial-gradient(120% 90% at 0% 0%, color-mix(in srgb, ${tint} 11%, transparent), transparent 60%)` }}>
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center">
          <div className="flex min-w-0 flex-1 gap-4">
            <img src={KIND_ART[next.exam.kind]} alt="" className="gr-badge size-[76px] shrink-0 object-contain drop-shadow-[0_10px_14px_rgba(60,10,140,.25)] sm:size-[92px]" />
            <div className="min-w-0 flex-1 pr-8 sm:pr-12 lg:pr-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="t-micro" style={{ color: 'var(--color-accent)' }}>
                  Next exam
                </span>
                {on ? <Pill tone="primary" solid>On now</Pill> : <Pill tone="info">{untilText(next.starts_at, now)}</Pill>}
              </div>
              <h3 className="t-title3 mt-1 text-ink">{sittingTitle(next)}</h3>
              <p className="t-footnote mt-0.5 text-ink-2">
                {next.exam.title}. On paper, {next.minutes} minutes.
              </p>
              <Facts e={next} />
            </div>
          </div>
          {!on && <Countdown starts={next.starts_at} now={now} />}
        </div>
      </article>
      {rest.length > 0 && (
        <ul className="mt-3 flex flex-col gap-3">
          {rest.map((e) => (
            <li key={e.seat_id} className="flex gap-4 rounded-card border border-line bg-surface p-4">
              <DateLeaf iso={e.starts_at} />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                  <p className="t-headline text-ink">{sittingTitle(e)}</p>
                  {e.state === 'in_progress' ? <Pill tone="primary">On now</Pill> : <Pill tone="info">{untilText(e.starts_at, now)}</Pill>}
                </div>
                <p className="t-footnote mt-0.5 text-ink-2">
                  {e.exam.title}. On paper, {e.minutes} minutes.
                </p>
                <Facts e={e} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
