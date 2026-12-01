import { Crown, Medal } from 'lucide-react';

import { points, type RatingBoardRow, type RatingRules } from '@/api/rating';

// The month's board (spec 29): the first three on a podium, the rest in a
// list, each by a first name and an initial. The student's own row is marked;
// teachers see nobody marked.

const PODIUM = [
  { place: 2, height: 'h-[68px]', tone: 'bg-surface-2 text-ink-2', ring: 'border-line-strong' },
  { place: 1, height: 'h-[92px]', tone: 'bg-watch-tint text-watch', ring: 'border-fill-watch' },
  { place: 3, height: 'h-[52px]', tone: 'bg-surface-2 text-ink-2', ring: 'border-line-strong' },
];

export function RatingBoard({ rows, participants, rules }: { rows: RatingBoardRow[]; participants: number; rules: RatingRules }) {
  if (rows.length === 0) {
    return (
      <p className="t-subhead py-6 text-center text-ink-2">
        Nobody has a place yet this month. It takes {rules.min_ratings} ratings in each of {rules.min_groups} groups.
      </p>
    );
  }
  const podium = rows.length >= 3;
  const rest = podium ? rows.slice(3) : rows;
  return (
    <div>
      {podium && (
        <ol className="mb-4 grid grid-cols-3 items-end gap-2" aria-label="The first three">
          {PODIUM.map((p) => {
            const r = rows[p.place - 1]!;
            return (
              <li key={p.place} className="flex min-w-0 flex-col items-center text-center" style={{ order: p.place === 1 ? 2 : p.place === 2 ? 1 : 3 }}>
                {p.place === 1 ? <Crown size={22} className="mb-1 text-fill-watch" aria-hidden="true" /> : <Medal size={18} className="mb-1 text-ink-3" aria-hidden="true" />}
                <span className={`t-subhead max-w-full truncate font-bold ${r.me ? 'text-accent' : 'text-ink'}`}>
                  {r.name}
                  {r.me && ' (you)'}
                </span>
                <span className="t-number text-[20px] leading-6 text-ink">{points(r.rating)}</span>
                <span className={`mt-1.5 flex w-full items-start justify-center rounded-t-[12px] border-x border-t pt-1.5 ${p.height} ${p.tone} ${r.me ? 'border-primary' : p.ring}`}>
                  <span className="t-number text-[22px] leading-7">{p.place}</span>
                </span>
              </li>
            );
          })}
        </ol>
      )}
      {rest.length > 0 && (
        <ol className="divide-y divide-line overflow-hidden rounded-control border border-line" start={podium ? 4 : 1}>
          {rest.map((r) => (
            <li key={r.rank} className={`flex items-center gap-3 px-3 py-2 ${r.me ? 'bg-accent-tint' : ''}`} aria-current={r.me || undefined}>
              <span className="t-number w-7 shrink-0 text-right text-[15px] text-ink-2">{r.rank}</span>
              <span className={`t-subhead min-w-0 flex-1 truncate ${r.me ? 'font-bold text-accent' : 'font-medium text-ink'}`}>
                {r.name}
                {r.me && ' (you)'}
              </span>
              <span className="t-caption hidden font-medium text-ink-3 sm:inline">
                {r.ratings} {r.ratings === 1 ? 'rating' : 'ratings'}
              </span>
              <span className="t-number w-12 shrink-0 text-right text-[16px] text-ink">{points(r.rating)}</span>
            </li>
          ))}
        </ol>
      )}
      <p className="t-caption mt-2.5 font-medium text-ink-3">
        {participants > rows.length ? `The first ${rows.length} of ${participants} with a place.` : `${participants} with a place this month.`} Names are a first name and an initial.
      </p>
    </div>
  );
}
