import { Star } from 'lucide-react';
import { useState, type ReactNode } from 'react';

import { SUBJECT_LABEL, WEEKDAYS_SHORT, type Subject, type SupportWindow } from '@/api/support';
import { Avatar } from '@/components/Avatar';
import { Pill } from '@/components/ui';
import { formatDate, schoolClock, schoolDate } from '@/lib/schedule';

// Pieces the support lessons' pages share (spec 36): a person's face from a
// name, the weekly hours in words, stars, and school time for the inputs.

const SCHOOL_OFFSET_MS = 5 * 60 * 60 * 1000;

/** A support teacher or student by their one-string name. */
export function Face({ id, name, photo, size = 44, kind = 'teacher' }: { id: number; name: string; photo?: string | null; size?: number; kind?: 'teacher' | 'student' }) {
  const [first = '', ...rest] = name.trim().split(/\s+/);
  return <Avatar kind={kind} firstName={first} lastName={rest.join(' ')} id={id} size={size} photo={photo ?? null} />;
}

export function SubjectPills({ subjects }: { subjects: Subject[] }) {
  return (
    <>
      {subjects.map((s) => (
        <Pill key={s} tone={s}>
          {SUBJECT_LABEL[s]}
        </Pill>
      ))}
    </>
  );
}

/** "Mon and Wed 15:00 to 18:00, Sat 10:00 to 13:00": days with the same hours together. */
export function hoursText(hours: SupportWindow[]): string {
  const byTime = new Map<string, number[]>();
  for (const w of [...hours].sort((a, b) => a.weekday - b.weekday || a.starts.localeCompare(b.starts))) {
    const k = `${w.starts} to ${w.ends}`;
    byTime.set(k, [...(byTime.get(k) ?? []), w.weekday]);
  }
  return [...byTime]
    .map(([time, days]) => {
      const names = [...new Set(days)].map((d) => WEEKDAYS_SHORT[d - 1]);
      const list = names.length === 1 ? names[0] : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;
      return `${list} ${time}`;
    })
    .join(', ');
}

/** "Mon, 7 Dec, 13:00" at the school. */
export function schoolWhen(iso: string): string {
  const t = Date.parse(iso);
  return `${formatDate(schoolDate(t))}, ${schoolClock(t)}`;
}

/** Monday 1 … Sunday 7 for a "YYYY-MM-DD" date. */
export const weekdayOf = (date: string) => ((new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7) + 1;

/** School time ("2026-12-07", "15:00") to an instant. */
export const fromSchool = (date: string, time: string) => new Date(Date.parse(`${date}T${time}:00Z`) - SCHOOL_OFFSET_MS).toISOString();

const minutesOf = (hhmm: string) => {
  const [h = '0', m = '0'] = hhmm.split(':');
  return Number(h) * 60 + Number(m);
};
export const clockOf = (min: number) => `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;

/** Whether a session from `time` for `minutes` on `date` sits inside one of the windows. */
export function fitsHours(hours: SupportWindow[], date: string, time: string, minutes: number): boolean {
  const day = weekdayOf(date);
  const from = minutesOf(time);
  return hours.some((w) => w.weekday === day && minutesOf(w.starts) <= from && from + minutes <= minutesOf(w.ends));
}

/** The start times every 30 minutes that fit a session of `minutes` in the day's windows. */
export function startsIn(hours: SupportWindow[], date: string, minutes: number): string[] {
  const day = weekdayOf(date);
  const out: string[] = [];
  for (const w of hours.filter((x) => x.weekday === day).sort((a, b) => a.starts.localeCompare(b.starts))) {
    for (let t = minutesOf(w.starts); t + minutes <= minutesOf(w.ends); t += 30) out.push(clockOf(t));
  }
  return out;
}

/** Stars out of five, read only. */
export function Stars({ value, size = 15 }: { value: number; size?: number }) {
  return (
    <span className="inline-flex items-center gap-0.5 text-watch" role="img" aria-label={`${value} of 5`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Star key={i} size={size} aria-hidden="true" fill={i <= Math.round(value) ? 'currentColor' : 'none'} strokeWidth={2} className={i <= Math.round(value) ? '' : 'text-line-strong'} />
      ))}
    </span>
  );
}

const STAR_WORDS = ['', 'Not helpful', 'A little helpful', 'Helpful', 'Very helpful', 'Just what I needed'];

/** Five stars to choose from, with a word for each. */
export function StarInput({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  const [hover, setHover] = useState(0);
  const shown = hover || value;
  return (
    <div className="flex flex-wrap items-center gap-3">
      <div role="radiogroup" aria-label="Rating" className="inline-flex" onMouseLeave={() => setHover(0)}>
        {[1, 2, 3, 4, 5].map((i) => (
          <button
            key={i}
            type="button"
            role="radio"
            aria-checked={value === i}
            aria-label={`${i} of 5: ${STAR_WORDS[i]}`}
            onMouseEnter={() => setHover(i)}
            onClick={() => onChange(i)}
            className="flex size-9 items-center justify-center rounded-chip text-watch hover:bg-watch-tint">
            <Star size={22} aria-hidden="true" fill={i <= shown ? 'currentColor' : 'none'} strokeWidth={2} className={i <= shown ? '' : 'text-line-strong'} />
          </button>
        ))}
      </div>
      <span className="t-footnote text-ink-2">{STAR_WORDS[shown] ?? ''}</span>
    </div>
  );
}

/** A labelled field. */
export function Field({ label, hint, children, htmlFor }: { label: string; hint?: ReactNode; children: ReactNode; htmlFor?: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <label htmlFor={htmlFor} className="t-caption text-ink-2">
        {label}
      </label>
      {children}
      {hint && <p className="t-footnote text-ink-3">{hint}</p>}
    </div>
  );
}

const CONTROL = 'h-11 min-w-0 rounded-control border border-line bg-surface-2 px-3 text-[15px] text-ink outline-none focus:border-primary aria-[invalid=true]:border-bad';
export const INPUT = `${CONTROL} w-full`;
/** A time of day, as wide as it needs. */
export const TIME_INPUT = `${CONTROL} w-[128px]`;
export const TEXTAREA = 'w-full rounded-control border border-line bg-surface-2 px-3 py-2.5 text-[15px] leading-[22px] text-ink outline-none focus:border-primary';

/** On or off, as a pill. */
export function Toggle({ on, onChange, label, children }: { on: boolean; onChange: (v: boolean) => void; label: string; children: ReactNode }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={() => onChange(!on)}
      className={`inline-flex h-9 shrink-0 items-center gap-2 self-start rounded-full border px-3 text-[13px] font-semibold ${on ? 'border-primary/30 bg-accent-tint text-accent' : 'border-line bg-surface-2 text-ink-2'}`}>
      <span className={`relative block h-4 w-7 shrink-0 rounded-full transition-colors ${on ? 'bg-primary' : 'bg-line-strong'}`} aria-hidden="true">
        <span className={`absolute left-0.5 top-0.5 block size-3 rounded-full bg-white transition-transform ${on ? 'translate-x-3' : ''}`} />
      </span>
      {children}
    </button>
  );
}
