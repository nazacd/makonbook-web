import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useState } from 'react';

import type { BookingSlot } from '@/api/coming';
import { addDays, formatDate, schoolClock, schoolDate } from '@/lib/schedule';

// The support teacher's free times, seven days at a time: a column a day, the
// times that suit everybody in green, the others quiet (pressing one says who
// can't, by name and lesson).

const ROWS = 8;

/** Whether nobody of `ids` has something then (nobody chosen: nobody listed). */
export const suits = (s: Pick<BookingSlot, 'busy'>, ids: ReadonlySet<number>) => (ids.size === 0 ? s.busy.length === 0 : !s.busy.some((id) => ids.has(id)));

export function TimeWeek({ slots, chosen, value, now, onChange }: { slots: BookingSlot[]; chosen: ReadonlySet<number>; value: string | null; now: number; onChange: (starts_at: string) => void }) {
  const today = schoolDate(now);
  const byDay = new Map<string, BookingSlot[]>();
  for (const s of [...slots].sort((a, b) => a.starts_at.localeCompare(b.starts_at))) {
    const d = schoolDate(Date.parse(s.starts_at));
    byDay.set(d, [...(byDay.get(d) ?? []), s]);
  }
  const pageOf = (date: string) => Math.max(0, Math.floor((Date.parse(date) - Date.parse(today)) / (7 * 86_400_000)));
  const last = Math.max(0, ...[...byDay.keys()].map(pageOf));
  // Until somebody turns the page, the week of the chosen time (else the first with one).
  const [turned, setTurned] = useState<number | null>(null);
  const [all, setAll] = useState(false);
  const home = value ? pageOf(schoolDate(Date.parse(value))) : Math.min(...[...byDay.keys()].map(pageOf), last);
  const page = Math.min(turned ?? home, last);
  const days = Array.from({ length: 7 }, (_, i) => addDays(today, page * 7 + i));
  const hidden = all ? [] : days.flatMap((d) => (byDay.get(d) ?? []).slice(ROWS));
  const hiddenGood = hidden.filter((s) => suits(s, chosen)).length;
  const arrow = 'flex size-9 items-center justify-center rounded-chip text-ink-2 hover:bg-surface-2 hover:text-ink disabled:opacity-35';
  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <p className="t-footnote text-ink-2" aria-live="polite">
          {formatDate(days[0]!)} to {formatDate(days[6]!)}
        </p>
        {last > 0 && (
          <span className="flex">
            <button type="button" className={arrow} aria-label="The week before" disabled={page === 0} onClick={() => setTurned(page - 1)}>
              <ChevronLeft size={18} aria-hidden="true" />
            </button>
            <button type="button" className={arrow} aria-label="The week after" disabled={page === last} onClick={() => setTurned(page + 1)}>
              <ChevronRight size={18} aria-hidden="true" />
            </button>
          </span>
        )}
      </div>
      <div className="grid grid-cols-7 gap-1 rounded-control border border-line p-1.5 sm:gap-1.5 sm:p-2">
        {days.map((d) => {
          const list = byDay.get(d) ?? [];
          const [weekday = '', date = ''] = formatDate(d).split(', ');
          return (
            <div key={d} role="group" aria-label={formatDate(d)} className="flex min-w-0 flex-col gap-1">
              <p className={`pb-1 text-center ${list.length ? 'text-ink' : 'text-ink-3'}`}>
                <span className="t-caption block">{weekday}</span>
                <span className="t-subhead tabular block font-semibold">{date.split(' ')[0]}</span>
              </p>
              {(all ? list : list.slice(0, ROWS)).map((s) => {
                const good = suits(s, chosen);
                const on = s.starts_at === value;
                return (
                  <button
                    key={s.starts_at}
                    type="button"
                    aria-pressed={on}
                    aria-label={`${formatDate(d)}, ${schoolClock(Date.parse(s.starts_at))}, ${good ? 'suits everybody' : 'somebody can’t'}`}
                    onClick={() => onChange(s.starts_at)}
                    className={`tabular h-9 rounded-[9px] border text-[12.5px] font-semibold transition-colors ${on ? 'border-primary bg-primary text-on-primary' : good ? 'border-good/35 bg-good-tint text-good hover:border-good' : 'border-line bg-surface-2 text-ink-3 hover:border-line-strong'}`}>
                    {schoolClock(Date.parse(s.starts_at))}
                  </button>
                );
              })}
            </div>
          );
        })}
      </div>
      <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1">
        <Key className="border-good/35 bg-good-tint" text="Suits everybody" />
        <Key className="border-line bg-surface-2" text="Somebody can’t" />
        {hidden.length > 0 && (
          <button type="button" onClick={() => setAll(true)} className="t-footnote ml-auto font-semibold text-accent hover:underline">
            Later times{hiddenGood > 0 ? ` (${hiddenGood} ${hiddenGood === 1 ? 'suits' : 'suit'} everybody)` : ''}
          </button>
        )}
      </div>
    </div>
  );
}

function Key({ className, text }: { className: string; text: string }) {
  return (
    <span className="t-footnote inline-flex items-center gap-1.5 text-ink-2">
      <span className={`inline-block size-3.5 rounded-[5px] border ${className}`} aria-hidden="true" />
      {text}
    </span>
  );
}
