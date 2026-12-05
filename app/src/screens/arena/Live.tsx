import { Eye } from 'lucide-react';
import { Link } from 'react-router';

import { FORMAT_LABEL, SUBJECT_LABEL, useLive, type ArenaSeat } from '@/api/arena';
import { describeError } from '@/api/errors';

import { ART, ArenaAvatar, ArtBanner, Facts, kindLabel, Muted, NameLine } from './parts';

// Live (spec 32.8): matches being played whose players allow it. No camera:
// a match is watched as it happens, question by question, with its chat.

export function Live() {
  const live = useLive();
  return (
    <div className="ar-fade">
      <ArtBanner art={ART.live} title="Live" sub="Matches being played right now. Watch one, and talk in its chat." className="mb-6" />
      {live.isPending ? (
        <Muted>Loading…</Muted>
      ) : live.isError ? (
        <p className="text-[14px] text-a-red">{describeError(live.error)}</p>
      ) : live.data.length === 0 ? (
        <div className="rounded-[8px] border border-a-line py-12 text-center">
          <p className="font-serif text-[22px] text-a-ink">Nobody’s playing right now.</p>
          <p className="mt-1 text-[14px] text-a-soft">
            <Link to="/arena" className="font-semibold text-a-brand underline-offset-2 hover:underline">Be the first</Link>
          </p>
        </div>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {live.data.map((m) => {
            const [a, b] = m.seats as [ArenaSeat, ArenaSeat];
            return (
              <li key={m.id}>
                <Link to={`/arena/watch/${m.id}`} className="ar-tile block rounded-[8px] border border-a-line p-4">
                  <p className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-[0.1em] text-a-soft">
                    <Facts items={[`${SUBJECT_LABEL[m.subject]} ${FORMAT_LABEL[m.format]}`, kindLabel(m.kind)]} />
                    <span className="inline-flex items-center gap-1"><Eye size={13} aria-hidden="true" /> {m.spectators}</span>
                  </p>
                  {[a, b].map((s) => (
                    <p key={s.seat} className="mt-2.5 flex items-center gap-2.5">
                      <ArenaAvatar player={s.player} bot={s.bot} size={28} />
                      <NameLine player={s.player} bot={s.bot} className="flex-1 text-[14px] font-semibold text-a-ink" small />
                      <span className="ar-num text-[20px] text-a-ink">{s.points}</span>
                    </p>
                  ))}
                  <p className="mt-3 flex items-center gap-2 text-[12px] text-a-soft">
                    <span className="relative flex size-2"><span className="ar-ping absolute inline-flex size-full rounded-full bg-a-red" /><span className="relative inline-flex size-2 rounded-full bg-a-red" /></span>
                    {m.best_of === 3 ? `Game ${m.game}, question` : 'Question'} {m.index + 1} of {m.count}
                  </p>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
