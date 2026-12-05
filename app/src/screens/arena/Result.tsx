import { useMemo } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router';

import { useArenaMatch, useArenaMe, useJoinQueue, usePlayBot, type ArenaSeat } from '@/api/arena';
import { describeError } from '@/api/errors';
import { cupOfMatch } from '@/lib/arena/stream';

import { usePrefs } from './Lobby';
import { ART, ArtMedia, kindLabel, TeacherBadge, BotBadge } from './parts';

// After a match (spec 32.2): who won, the score, the rating's change, and on
// to the review, another match (a cup's: back to the cup), or the lobby.

export function Result() {
  const { id = '' } = useParams();
  const match = useArenaMatch(id);
  const navigate = useNavigate();
  const [prefs] = usePrefs();
  const queue = useJoinQueue();
  const bot = usePlayBot();
  const myCup = useArenaMe().data?.cup?.id;
  if (match.isPending) return <div className="min-h-dvh" />;
  if (match.isError)
    return (
      <main className="flex min-h-dvh flex-col items-center justify-center gap-4 px-6 text-center">
        <p className="text-[15px] text-a-red">{describeError(match.error)}</p>
        <Link to="/arena" className="ar-btn">Home</Link>
      </main>
    );
  const m = match.data;
  if (m.status === 'playing') return <Navigate to={`/arena/duel/${m.id}`} replace />;
  const seats = m.seats as [ArenaSeat, ArenaSeat];
  const meIdx = m.you === 2 ? 1 : 0;
  const me = seats[meIdx];
  const them = seats[1 - meIdx]!;
  const outcome = m.status === 'aborted' ? 'aborted' : m.result === 0 ? 'draw' : m.result === me.seat ? 'won' : 'lost';
  const delta = me.rating_after != null ? me.rating_after - me.rating : null;
  const again = () => {
    if (m.kind === 'bot' && them.bot) {
      bot.mutate(
        { code: them.bot.code, input: { subject: m.subject, format: m.format, best_of: m.best_of, topics: m.topics, ...(m.format === 'custom' ? { questions: m.questions, seconds: m.seconds } : {}) } },
        { onSuccess: (n) => navigate(`/arena/duel/${n.id}`, { replace: true }) },
      );
    } else if (m.format !== 'custom') {
      queue.mutate(
        { subject: m.subject, format: m.format, best_of: m.best_of, ranked: m.kind === 'ranked', topics: m.topics, bots: prefs.bots },
        { onSuccess: () => navigate('/arena/search', { replace: true }) },
      );
    } else navigate('/arena');
  };
  const busy = queue.isPending || bot.isPending;
  return (
    <main className="relative flex min-h-dvh flex-col items-center justify-center overflow-hidden px-6 text-center">
      {outcome === 'won' && <Confetti />}
      {outcome !== 'aborted' && (
        <div className={`ar-pop mb-4 overflow-hidden rounded-[14px] bg-[#120c1d] shadow-[0_18px_40px_-20px_var(--color-a-brand-glow)] ${outcome === 'won' ? 'size-[148px]' : 'size-[112px]'}`}>
          <ArtMedia art={outcome === 'won' ? ART.win : ART.again} position="center" className="size-full" />
        </div>
      )}
      {kindLabel(m.kind) && <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-a-soft">{m.kind === 'cup' ? 'Cup match' : kindLabel(m.kind)}</p>}
      <h1 className={`ar-pop mt-2 font-serif text-[46px] leading-[52px] tracking-[-0.02em] ${outcome === 'won' ? 'text-a-green' : outcome === 'lost' ? 'text-a-red' : 'text-a-ink'}`}>
        {outcome === 'won' ? 'You won' : outcome === 'lost' ? 'You lost' : outcome === 'draw' ? 'Draw' : 'Called off'}
      </h1>
      {(me.resigned || them.resigned) && <p className="mt-1 text-[13px] text-a-soft">{me.resigned ? 'You resigned' : `${them.player?.name ?? them.bot?.name ?? 'Your opponent'} resigned`}</p>}
      {/* One grid for both sides: the names share a row (bottom-aligned, however
          long), the scores share the next, and the dash sits between the scores. */}
      <div className="mt-7 grid w-full max-w-[400px] grid-cols-[minmax(0,1fr)_40px_minmax(0,1fr)] items-end gap-y-1.5">
        <p className="col-start-1 row-start-1 text-center text-[11px] font-semibold uppercase leading-4 tracking-[0.1em] text-a-soft">You</p>
        <p className="col-start-3 row-start-1 flex flex-wrap items-center justify-center gap-x-1.5 gap-y-1 text-center text-[11px] font-semibold uppercase leading-4 tracking-[0.1em] text-a-soft">
          <span className="line-clamp-2 break-words">{them.player?.name ?? them.bot?.name ?? 'A former player'}</span>
          {them.player?.teacher && <TeacherBadge small />}
          {them.bot && <BotBadge small />}
        </p>
        <p className={`ar-num col-start-1 row-start-2 text-center text-[44px] leading-none ${outcome === 'won' ? 'text-a-brand' : 'text-a-ink'}`}>{me.total}</p>
        <span aria-hidden="true" className="col-start-2 row-start-2 mb-[26px] h-px w-5 self-end justify-self-center bg-a-soft/60" />
        <p className={`ar-num col-start-3 row-start-2 text-center text-[44px] leading-none ${outcome === 'lost' ? 'text-a-brand' : 'text-a-soft'}`}>{them.total}</p>
      </div>
      {m.best_of === 3 && (
        <p className="mt-3 text-[13px] text-a-soft">
          Games {me.games_won}–{them.games_won}
        </p>
      )}
      {delta != null && (
        <p className="mt-4 text-[14px] text-a-soft">
          Rating <span className="ar-num text-a-ink">{me.rating}</span> → <span className="ar-num text-a-ink">{me.rating_after}</span>{' '}
          <b className={delta >= 0 ? 'text-a-green' : 'text-a-red'}>{delta >= 0 ? `+${delta}` : delta}</b>
        </p>
      )}
      <div className="mt-8 grid w-full max-w-[362px] grid-cols-2 gap-2.5">
        <Link to={`/arena/review/${m.id}`} className="ar-btn">Review</Link>
        {m.kind === 'cup' ? (
          <Link to={(() => { const c = cupOfMatch(m.id) ?? myCup; return c ? `/arena/cups/${c}` : '/arena/cups'; })()} className="ar-btn">Back to the cup</Link>
        ) : (
          <button type="button" className="ar-btn" onClick={again} disabled={busy}>
            {busy ? 'Starting…' : m.kind === 'bot' ? 'Rematch' : 'New match'}
          </button>
        )}
        <Link to="/arena" className="ar-btn col-span-2">Home</Link>
      </div>
      {(queue.isError || bot.isError) && <p className="mt-3 text-[13px] text-a-red">{describeError(queue.error ?? bot.error)}</p>}
    </main>
  );
}

function Confetti() {
  const dots = useMemo(
    () => Array.from({ length: 22 }, (_, i) => ({ left: `${(i * 37) % 100}%`, top: `${80 + ((i * 53) % 40)}%`, delay: `${-(i * 0.7) % 9}s`, color: i % 3 === 0 ? 'var(--color-a-gold)' : i % 3 === 1 ? 'var(--color-a-brand)' : 'var(--color-a-red)' })),
    [],
  );
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0">
      {dots.map((d, i) => <span key={i} className="ar-confetti" style={{ left: d.left, top: d.top, animationDelay: d.delay, background: d.color }} />)}
    </div>
  );
}
