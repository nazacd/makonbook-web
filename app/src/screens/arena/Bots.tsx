import { useState } from 'react';
import { useNavigate } from 'react-router';

import { usePlayBot, useArenaMe, useBots, type ArenaBot } from '@/api/arena';
import { ApiError } from '@/api/client';
import { describeError } from '@/api/errors';

import { ART, ArenaAvatar, ArtBanner, Muted, SubjectIcon } from './parts';
import { MatchSetup } from './Setup';

// Play a bot (spec 32.4): any of thirty, any format, always casual.

export function Bots() {
  const bots = useBots();
  const [chosen, setChosen] = useState<ArenaBot | null>(null);
  return (
    <div className="ar-fade">
      <ArtBanner art={ART.bots} title="Play a bot" sub="Thirty opponents from easy to fierce. They start at once and never move your rating." className="mb-6" />
      {bots.isPending ? (
        <Muted>Loading…</Muted>
      ) : bots.isError ? (
        <p className="text-[14px] text-a-red">{describeError(bots.error)}</p>
      ) : (
        <ul className="border-y border-a-line">
          {bots.data.map((b, i) => (
            <li key={b.code} className={`flex items-center gap-3 py-3 ${i > 0 ? 'border-t border-a-line' : ''}`}>
              <ArenaAvatar bot={b} size={36} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[15px] font-semibold text-a-ink">{b.name}</span>
                <span className="flex items-center gap-3 text-[12px] text-a-soft">
                  <span className="inline-flex items-center gap-1">
                    <SubjectIcon subject="math" size={12} /> <span className="font-mono">{b.math}</span>
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <SubjectIcon subject="english" size={12} /> <span className="font-mono">{b.english}</span>
                  </span>
                </span>
              </span>
              <button type="button" className="ar-btn h-9 px-4 text-[14px]" onClick={() => setChosen(b)}>
                Play
              </button>
            </li>
          ))}
        </ul>
      )}
      {chosen && <BotSetup bot={chosen} onClose={() => setChosen(null)} />}
    </div>
  );
}

function BotSetup({ bot, onClose }: { bot: ArenaBot; onClose: () => void }) {
  const play = usePlayBot();
  const me = useArenaMe();
  const navigate = useNavigate();
  return (
    <MatchSetup
      title={`Play ${bot.name.split(' ')[0]}`}
      action="Start match"
      busy={play.isPending}
      error={play.isError && !(play.error instanceof ApiError && play.error.code === 'in_match') ? describeError(play.error) : null}
      onClose={onClose}
      onStart={(input) =>
        play.mutate(
          { code: bot.code, input },
          {
            onSuccess: (m) => navigate(`/arena/duel/${m.id}`),
            onError: (e) => {
              if (e instanceof ApiError && e.code === 'in_match') void me.refetch().then((r) => r.data?.playing && navigate(`/arena/duel/${r.data.playing}`));
            },
          },
        )
      }
    />
  );
}
