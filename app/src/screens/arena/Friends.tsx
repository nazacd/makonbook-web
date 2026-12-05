import { Check, Eye, MessageSquare, Search, Swords, UserPlus, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router';

import { useBefriend, useFriends, useSearchPlayers, useUnblock, useUnfriend, type ArenaCard } from '@/api/arena';
import { describeError } from '@/api/errors';

import { ART, ArenaAvatar, ArtBanner, Muted, NameLine } from './parts';
import { Challenge } from './Rooms';

// Friends (spec 32.6): find players, requests both ways, friends with what
// they're doing (challenge, message, watch), and whom you blocked.

export function Friends() {
  const friends = useFriends();
  const befriend = useBefriend();
  const unfriend = useUnfriend();
  const unblock = useUnblock();
  const [text, setText] = useState('');
  const [q, setQ] = useState('');
  const [challenge, setChallenge] = useState<ArenaCard | null>(null);
  useEffect(() => {
    const t = setTimeout(() => setQ(text.trim()), 300);
    return () => clearTimeout(t);
  }, [text]);
  const hits = useSearchPlayers(q);
  const f = friends.data;
  return (
    <div className="ar-fade">
      <ArtBanner art={ART.friends} title="Friends" sub="Find players, add them, then challenge them, write to them or watch them play." className="mb-5" />
      <label className="ar-field flex h-10 items-center gap-2 rounded-[6px] px-3">
        <Search size={15} className="text-a-soft" aria-hidden="true" />
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Search players to add" aria-label="Search players" className="min-w-0 flex-1 bg-transparent text-[14px] text-a-ink placeholder:text-a-soft focus:outline-none" />
      </label>
      {q.length >= 2 && (
        <section className="mt-3">
          {hits.isPending ? <Muted>Searching…</Muted> : (hits.data ?? []).length === 0 ? <p className="py-3 text-[13px] text-a-soft">Nobody by that name has opened the Arena.</p> : (
            <ul className="border-y border-a-line">
              {hits.data!.map((h, i) => (
                <li key={h.player.id} className={`flex items-center gap-3 py-2.5 ${i ? 'border-t border-a-line' : ''}`}>
                  <Link to={`/arena/players/${h.player.id}`} className="flex min-w-0 flex-1 items-center gap-3">
                    <ArenaAvatar player={h.player} size={32} />
                    <span className="min-w-0">
                      <NameLine player={h.player} className="text-[14px] font-semibold text-a-ink" small />
                      <span className="block font-mono text-[11px] text-a-soft">Math {h.ratings.math}, English {h.ratings.english}</span>
                    </span>
                  </Link>
                  {h.relation === 'none' && <button type="button" className="ar-btn h-8 px-3 text-[13px]" onClick={() => befriend.mutate(h.player.id)}><UserPlus size={14} aria-hidden="true" /> Add</button>}
                  {h.relation === 'incoming' && <button type="button" className="ar-btn h-8 px-3 text-[13px]" onClick={() => befriend.mutate(h.player.id)}><Check size={14} aria-hidden="true" /> Accept</button>}
                  {h.relation === 'requested' && <span className="text-[12px] text-a-soft">Requested</span>}
                  {h.relation === 'friends' && <span className="text-[12px] text-a-green">Friends</span>}
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
      {(befriend.isError || unfriend.isError) && <p className="mt-2 text-[13px] text-a-red">{describeError(befriend.error ?? unfriend.error)}</p>}

      {friends.isPending ? <Muted>Loading…</Muted> : friends.isError ? <p className="mt-4 text-[14px] text-a-red">{describeError(friends.error)}</p> : f && (
        <>
          {f.incoming.length > 0 && (
            <Section title="Requests">
              {f.incoming.map((c) => (
                <Row key={c.id} c={c}>
                  <button type="button" className="ar-btn ar-btn-solid h-8 px-3 text-[13px]" onClick={() => befriend.mutate(c.id)}>Accept</button>
                  <button type="button" aria-label={`Decline ${c.name}`} className="ar-btn h-8 w-8 px-0" onClick={() => unfriend.mutate(c.id)}><X size={14} aria-hidden="true" /></button>
                </Row>
              ))}
            </Section>
          )}
          <Section title="All friends">
            {f.friends.length === 0 ? (
              <p className="py-4 text-[13px] text-a-soft">No friends yet. Search for players above, or add someone from the leaderboard.</p>
            ) : (
              f.friends.map((fr) => (
                <Row key={fr.player.id} c={fr.player} online={fr.online} sub={`Math ${fr.ratings.math}, English ${fr.ratings.english}`}>
                  {fr.playing ? (
                    <Link to={`/arena/watch/${fr.playing}`} className="ar-btn h-8 px-3 text-[13px]"><Eye size={14} aria-hidden="true" /> Watch</Link>
                  ) : (
                    <button type="button" className="ar-btn h-8 px-3 text-[13px]" onClick={() => setChallenge(fr.player)}><Swords size={14} aria-hidden="true" /> Challenge</button>
                  )}
                  <Link to={`/arena/chat/dm-${fr.player.id}`} aria-label={`Message ${fr.player.name}`} className="ar-btn h-8 w-8 px-0"><MessageSquare size={14} aria-hidden="true" /></Link>
                </Row>
              ))
            )}
          </Section>
          {f.outgoing.length > 0 && (
            <Section title="Sent">
              {f.outgoing.map((c) => (
                <Row key={c.id} c={c} sub="Waiting for them">
                  <button type="button" className="ar-btn h-8 px-3 text-[13px]" onClick={() => unfriend.mutate(c.id)}>Cancel</button>
                </Row>
              ))}
            </Section>
          )}
          {f.blocked.length > 0 && (
            <Section title="Blocked">
              {f.blocked.map((c) => (
                <Row key={c.id} c={c}>
                  <button type="button" className="ar-btn h-8 px-3 text-[13px]" onClick={() => unblock.mutate(c.id)}>Unblock</button>
                </Row>
              ))}
            </Section>
          )}
        </>
      )}
      {challenge && <Challenge to={challenge} onClose={() => setChallenge(null)} />}
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-7">
      <h2 className="mb-1 text-[11px] font-bold uppercase tracking-[0.1em] text-a-soft">{title}</h2>
      <ul className="border-y border-a-line">{children}</ul>
    </section>
  );
}

function Row({ c, online, sub, children }: { c: ArenaCard; online?: boolean; sub?: string; children: React.ReactNode }) {
  return (
    <li className="flex items-center gap-3 border-t border-a-line py-2.5 first:border-t-0">
      <Link to={`/arena/players/${c.id}`} className="flex min-w-0 flex-1 items-center gap-3">
        <span className="relative">
          <ArenaAvatar player={c} size={32} />
          {online && <span className="absolute -bottom-0.5 -right-0.5 size-2.5 rounded-full border-2 border-a-canvas bg-a-green" aria-label="Online" />}
        </span>
        <span className="min-w-0">
          <NameLine player={c} className="text-[14px] font-semibold text-a-ink" small />
          {sub && <span className="block text-[12px] text-a-soft">{sub}</span>}
        </span>
      </Link>
      <span className="flex shrink-0 items-center gap-1.5">{children}</span>
    </li>
  );
}
