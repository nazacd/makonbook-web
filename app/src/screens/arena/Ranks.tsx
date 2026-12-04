import { Search } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router';

import { useLeaderboard, type Subject } from '@/api/arena';
import { describeError } from '@/api/errors';

import { usePrefs } from './Lobby';
import { ArenaAvatar, Muted, NameLine, Seg, TierPill } from './parts';

// The leaderboard (spec 32.1): ranked players of a subject, 50 a page; a
// search by name or username, and Show me to jump to one's own page of it.

const PAGE = 50;

export function Ranks() {
  const [prefs] = usePrefs();
  const [subject, setSubject] = useState<Subject>(prefs.subject);
  const [text, setText] = useState('');
  const [q, setQ] = useState('');
  const [offset, setOffset] = useState(0);
  useEffect(() => {
    const t = setTimeout(() => setQ(text.trim()), 300);
    return () => clearTimeout(t);
  }, [text]);
  const board = useLeaderboard(subject, 'global', q, q ? 0 : offset);
  const b = board.data;
  const myRank = b?.me?.rank ?? null;
  const pageOf = (rank: number) => Math.floor((rank - 1) / PAGE) * PAGE;
  return (
    <div className="ar-fade">
      <header className="mb-5">
        <h1 className="font-serif text-[34px] leading-10 text-a-ink">Leaderboard</h1>
        <p className="mt-1 text-[14px] text-a-soft">
          {b ? (myRank ? <>You: <span className="ar-num text-a-ink">#{myRank}</span> / {b.total}</> : `${b.total} ranked players · play a ranked match to get a place`) : ' '}
        </p>
      </header>
      <Seg label="Subject" value={subject} onChange={(s) => { setSubject(s); setOffset(0); }} options={[{ value: 'math', label: 'Math' }, { value: 'english', label: 'English' }]} />
      <div className="mt-3 flex gap-2">
        <label className="flex h-10 flex-1 items-center gap-2 rounded-[6px] border border-a-line px-3">
          <Search size={15} className="text-a-soft" aria-hidden="true" />
          <input value={text} onChange={(e) => setText(e.target.value)} placeholder="By name or username" aria-label="Search players" className="min-w-0 flex-1 bg-transparent text-[14px] text-a-ink placeholder:text-a-soft focus:outline-none" />
        </label>
        <button type="button" className="ar-btn h-10 px-4 text-[14px]" disabled={!myRank} onClick={() => { setText(''); setQ(''); setOffset(pageOf(myRank!)); }}>
          Show me
        </button>
      </div>
      {board.isPending ? (
        <Muted>Loading…</Muted>
      ) : board.isError ? (
        <p className="py-6 text-[14px] text-a-red">{describeError(board.error)}</p>
      ) : b!.rows.length === 0 ? (
        <Muted>{q ? 'Nobody by that name on the board.' : 'Nobody has played a ranked match yet. Be the first.'}</Muted>
      ) : (
        <ol className="mt-4 border-y border-a-line">
          {b!.rows.map((r, i) => {
            const mine = myRank === r.rank && b!.me?.rating === r.rating;
            return (
              <li key={r.player.id} className={i > 0 ? 'border-t border-a-line' : ''}>
                <Link to={`/arena/players/${r.player.id}`} className={`ar-row flex items-center gap-3 px-1 py-2.5 ${mine ? 'bg-a-brand-pale' : ''}`}>
                  <span className="w-9 shrink-0 text-right font-mono text-[13px] text-a-soft">{r.rank}</span>
                  <ArenaAvatar player={r.player} size={28} />
                  <span className="min-w-0 flex-1">
                    <NameLine player={r.player} className="text-[14px] font-semibold text-a-ink" small />
                    <span className="block font-mono text-[11px] text-a-soft">
                      {r.wins}W · {r.losses}L{r.draws ? ` · ${r.draws}D` : ''}
                    </span>
                  </span>
                  <TierPill tier={r.tier} />
                  <span className="ar-num w-12 text-right text-[18px] text-a-ink">{r.rating}</span>
                </Link>
              </li>
            );
          })}
        </ol>
      )}
      {b && !q && b.total > PAGE && (
        <div className="mt-4 flex items-center justify-between text-[13px]">
          <button type="button" className="ar-btn h-9 px-4 text-[13px]" disabled={offset === 0} onClick={() => setOffset(Math.max(0, offset - PAGE))}>
            Previous
          </button>
          <span className="text-a-soft">
            {offset + 1}–{Math.min(b.total, offset + PAGE)} of {b.total}
          </span>
          <button type="button" className="ar-btn h-9 px-4 text-[13px]" disabled={offset + PAGE >= b.total} onClick={() => setOffset(offset + PAGE)}>
            Next
          </button>
        </div>
      )}
    </div>
  );
}
