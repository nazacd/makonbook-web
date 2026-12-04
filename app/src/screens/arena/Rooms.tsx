import { Copy, Swords } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router';

import { FORMAT_LABEL, SUBJECT_LABEL, useArenaMe, useCloseRoom, useFriends, useJoinRoom, useOpenRoom, useRooms, type ArenaCard, type ArenaRoom } from '@/api/arena';
import { ApiError } from '@/api/client';
import { describeError } from '@/api/errors';

import { ArenaAvatar, Muted, NameLine, SerifTitle, Switch } from './parts';
import { MatchSetup } from './Setup';

// Play a friend (spec 32.6): open a room and share its code, join one by
// code or from the open rooms, challenge a friend, answer a challenge.

export function Rooms() {
  const rooms = useRooms();
  const friends = useFriends();
  const join = useJoinRoom();
  const close = useCloseRoom();
  const me = useArenaMe();
  const navigate = useNavigate();
  const [code, setCode] = useState('');
  const [creating, setCreating] = useState(false);
  const [challenge, setChallenge] = useState<ArenaCard | null>(null);
  const doJoin = (c: string) =>
    join.mutate(c.trim().toUpperCase(), {
      onSuccess: (m) => navigate(`/arena/duel/${m.id}`),
      onError: (e) => {
        if (e instanceof ApiError && e.code === 'in_match') void me.refetch().then((r) => r.data?.playing && navigate(`/arena/duel/${r.data.playing}`));
      },
    });
  const r = rooms.data;
  const joinError = join.isError && !(join.error instanceof ApiError && join.error.code === 'in_match') ? (join.error instanceof ApiError && join.error.code === 'no_room' ? 'No room with that code — it may have closed.' : describeError(join.error)) : null;
  return (
    <div className="ar-fade">
      <SerifTitle sub="Create a room or join with a code. Friendly matches don’t change ratings.">Play a friend</SerifTitle>
      <div className="flex flex-col gap-2 sm:flex-row">
        <button type="button" className="ar-btn ar-btn-solid whitespace-nowrap" onClick={() => setCreating(true)}>Create room</button>
        <form className="flex flex-1 gap-2" onSubmit={(e) => { e.preventDefault(); if (code.trim()) doJoin(code); }}>
          <input value={code} onChange={(e) => setCode(e.target.value.toUpperCase().slice(0, 6))} placeholder="CODE" aria-label="Room code" maxLength={6}
            className="h-12 min-w-0 flex-1 rounded-[8px] border border-a-line bg-transparent px-3 text-center font-mono text-[16px] tracking-[0.2em] text-a-ink placeholder:text-a-soft" />
          <button type="submit" className="ar-btn" disabled={!code.trim() || join.isPending}>Join</button>
        </form>
      </div>
      {joinError && <p className="mt-2 text-[13px] text-a-red">{joinError}</p>}

      {r?.mine && <MyRoom room={r.mine} onClose={() => close.mutate(r.mine!.id)} />}

      {r && r.invites.length > 0 && (
        <section className="mt-7">
          <h2 className="mb-2 text-[11px] font-bold uppercase tracking-[0.1em] text-a-soft">Challenges to you</h2>
          <ul className="flex flex-col gap-2">
            {r.invites.map((inv) => (
              <li key={inv.id} className="flex items-center gap-3 rounded-[8px] border border-a-brand bg-a-brand-pale px-3 py-3">
                <ArenaAvatar player={inv.host} size={32} />
                <span className="min-w-0 flex-1">
                  <NameLine player={inv.host} className="text-[14px] font-semibold text-a-ink" small />
                  <span className="block text-[12px] text-a-soft">{meta(inv)}</span>
                </span>
                <button type="button" className="ar-btn ar-btn-solid h-9 px-4 text-[13px]" onClick={() => doJoin(inv.code)} disabled={join.isPending}>Accept</button>
                <button type="button" className="ar-btn h-9 px-3 text-[13px]" onClick={() => close.mutate(inv.id)}>Decline</button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="mt-7">
        <h2 className="mb-1 text-[11px] font-bold uppercase tracking-[0.1em] text-a-soft">Friends</h2>
        {friends.isPending ? <Muted>Loading…</Muted> : (friends.data?.friends ?? []).length === 0 ? (
          <p className="border-y border-a-line py-4 text-[13px] text-a-soft">No friends yet. Add some to challenge them here.</p>
        ) : (
          <ul className="border-y border-a-line">
            {friends.data!.friends.map((f, i) => (
              <li key={f.player.id} className={`flex items-center gap-3 py-2.5 ${i ? 'border-t border-a-line' : ''}`}>
                <span className="relative">
                  <ArenaAvatar player={f.player} size={32} />
                  {f.online && <span className="absolute -bottom-0.5 -right-0.5 size-2.5 rounded-full border-2 border-a-canvas bg-a-green" aria-label="Online" />}
                </span>
                <NameLine player={f.player} className="flex-1 text-[14px] font-semibold text-a-ink" small />
                <button type="button" className="ar-btn h-8 px-3 text-[13px]" onClick={() => setChallenge(f.player)} disabled={!!f.playing}>
                  <Swords size={14} aria-hidden="true" /> {f.playing ? 'Playing' : 'Challenge'}
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="mt-7">
        <h2 className="mb-1 text-[11px] font-bold uppercase tracking-[0.1em] text-a-soft">Open rooms</h2>
        {rooms.isPending ? <Muted>Loading…</Muted> : (r?.open ?? []).length === 0 ? (
          <p className="border-y border-a-line py-4 text-[13px] text-a-soft">No open rooms right now.</p>
        ) : (
          <ul className="border-y border-a-line">
            {r!.open.map((o, i) => (
              <li key={o.id} className={`flex items-center gap-3 py-2.5 ${i ? 'border-t border-a-line' : ''}`}>
                <ArenaAvatar player={o.host} size={32} />
                <span className="min-w-0 flex-1">
                  <NameLine player={o.host} className="text-[14px] font-semibold text-a-ink" small />
                  <span className="block text-[12px] text-a-soft">{meta(o)}</span>
                </span>
                <button type="button" className="ar-btn h-8 px-3 text-[13px]" onClick={() => doJoin(o.code)} disabled={join.isPending}>Join</button>
              </li>
            ))}
          </ul>
        )}
      </section>
      {creating && <CreateRoom onClose={() => setCreating(false)} />}
      {challenge && <Challenge to={challenge} onClose={() => setChallenge(null)} />}
    </div>
  );
}

function meta(r: ArenaRoom) {
  const f = r.format === 'custom' ? `${r.questions} × ${r.seconds}s` : FORMAT_LABEL[r.format];
  return `${SUBJECT_LABEL[r.subject]} · ${f}${r.best_of === 3 ? ' · Bo3' : ''}${r.topics.length ? ` · ${r.topics.length} topics` : ''}`;
}

function MyRoom({ room, onClose }: { room: ArenaRoom; onClose: () => void }) {
  const [copied, setCopied] = useState(false);
  const copy = () => void navigator.clipboard?.writeText(room.code).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); });
  return (
    <section className="mt-6 rounded-[8px] border border-a-line p-4" aria-live="polite">
      <p className="text-[11px] font-bold uppercase tracking-[0.1em] text-a-soft">{room.invited ? 'Your challenge' : 'Your room'}</p>
      <div className="mt-2 flex items-center gap-3">
        <span className="font-mono text-[32px] font-semibold tracking-[0.18em] text-a-ink">{room.code}</span>
        <button type="button" onClick={copy} className="ar-btn h-9 px-3 text-[13px]"><Copy size={14} aria-hidden="true" /> {copied ? 'Copied' : 'Copy'}</button>
      </div>
      <p className="mt-2 flex items-center gap-2 text-[13px] text-a-soft">
        <span className="ar-breathe size-2 rounded-full bg-a-green" />
        {room.invited ? <>Waiting for <NameLine player={room.invited} small className="text-a-ink" /> to accept</> : 'Waiting for someone to join'} · {meta(room)}
      </p>
      <button type="button" onClick={onClose} className="mt-3 text-[13px] font-semibold text-a-soft hover:text-a-red">{room.invited ? 'Cancel the challenge' : 'Close the room'}</button>
    </section>
  );
}

function CreateRoom({ onClose }: { onClose: () => void }) {
  const open = useOpenRoom();
  const [listed, setListed] = useState(false);
  return (
    <MatchSetup title="Create a room" action="Create" busy={open.isPending} error={open.isError ? describeError(open.error) : null} onClose={onClose}
      onStart={(input) => open.mutate({ ...input, open: listed }, { onSuccess: onClose })}>
      <div className="mt-3 flex items-center justify-between gap-3">
        <span className="text-[13px] text-a-soft">{listed ? 'Listed: anyone can join' : 'Private: joined with the code'}</span>
        <Switch on={listed} onChange={setListed} label="List among open rooms">Open</Switch>
      </div>
    </MatchSetup>
  );
}

/** Challenge a player: a room only they may take. */
export function Challenge({ to, onClose }: { to: ArenaCard; onClose: () => void }) {
  const open = useOpenRoom();
  const navigate = useNavigate();
  const error = open.error instanceof ApiError && open.error.code === 'not_accepting' ? `${to.name} doesn’t take challenges from you.` : open.isError ? describeError(open.error) : null;
  return (
    <MatchSetup title={`Challenge ${to.name}`} action="Send challenge" busy={open.isPending} error={error} onClose={onClose}
      onStart={(input) => open.mutate({ ...input, invite: to.id }, { onSuccess: () => { onClose(); navigate('/arena/rooms'); } })} />
  );
}
