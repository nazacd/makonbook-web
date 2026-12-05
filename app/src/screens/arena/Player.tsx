import { Ban, Check, Eye, Flag, Flame, MessageSquare, Share2, Swords, UserPlus } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router';

import { FORMAT_LABEL, SUBJECT_LABEL, useArenaHistory, useArenaProfile, useBefriend, useBlock, useReport, useSaveArenaSettings, useUnblock, useUnfriend, type ArenaMatchSummary, type ArenaProfile, type ArenaSettings, type ArenaSeat, type Subject } from '@/api/arena';
import { describeError } from '@/api/errors';
import { useGamification } from '@/api/gamification';

import { ArenaAvatar, Facts, kindLabel, Muted, NameLine, Seg, SubjectIcon, TeacherBadge, TierEmblem, TierPill } from './parts';
import { Challenge } from './Rooms';

// A player's page (spec 32.10): ratings, record, rating history, the last
// 26 weeks, match history; on one's own page, the two settings.

export function Player() {
  const { id = 'me' } = useParams();
  const profile = useArenaProfile(id);
  if (profile.isPending) return <Muted>Loading…</Muted>;
  if (profile.isError) return <p className="py-10 text-center text-[14px] text-a-red">{describeError(profile.error)}</p>;
  return <Page p={profile.data} id={id} />;
}

function Page({ p, id }: { p: ArenaProfile; id: string }) {
  const xp = useGamification(p.me && !p.player.teacher).data;
  const [copied, setCopied] = useState(false);
  const share = () => {
    void navigator.clipboard?.writeText(`${location.origin}/arena/players/${p.player.id}`).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    });
  };
  return (
    <div className="ar-fade">
      <header className="flex items-center gap-4">
        <ArenaAvatar player={p.player} size={56} />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h1 className="min-w-0 truncate font-serif text-[30px] leading-9 text-a-ink">{p.player.name}</h1>
            <button type="button" onClick={share} aria-label="Copy a link to this page" title={copied ? 'Link copied' : 'Copy a link'} className="flex size-8 shrink-0 items-center justify-center rounded-[6px] text-a-soft hover:bg-a-surface2 hover:text-a-ink">
              <Share2 size={16} aria-hidden="true" />
            </button>
          </div>
          <p className="flex flex-wrap items-center gap-x-3 text-[14px] text-a-soft">
            {p.player.teacher && <TeacherBadge />}
            {p.player.username && <span>@{p.player.username}</span>}
            {xp && <span>Level {xp.level}</span>}
            {xp && xp.streak.current > 0 && (
              <span className="inline-flex items-center gap-1 text-a-gold">
                <Flame size={13} aria-hidden="true" /> {xp.streak.current}-day streak
              </span>
            )}
            {copied && <span className="text-a-green">Link copied</span>}
          </p>
        </div>
      </header>
      {!p.me && <Actions p={p} />}
      {p.settings && <Settings s={p.settings} />}

      <div className="mt-6 grid grid-cols-2 gap-2.5">
        {p.ratings.map((r) => (
          <section key={r.subject} className="relative overflow-hidden rounded-[8px] border border-a-line bg-gradient-to-br from-a-brand-pale to-transparent p-4">
            <TierEmblem tier={r.tier} size={56} className="absolute right-3 top-3 opacity-90" />
            <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.1em] text-a-soft">
              <SubjectIcon subject={r.subject} size={13} /> {SUBJECT_LABEL[r.subject]}
            </p>
            <p className="ar-num mt-1 text-[40px] leading-[44px] tracking-[-0.03em] text-a-ink">{r.rating}</p>
            <p className="mt-1 flex flex-wrap items-center gap-2 text-[12px] text-a-soft">
              <TierPill tier={r.tier} emblem={0} /> {r.rank ? `#${r.rank}` : 'Unranked'}
            </p>
          </section>
        ))}
      </div>
      <div className="mt-2.5 grid grid-cols-4 rounded-[8px] border border-a-line">
        {[
          ['Wins', p.record.wins],
          ['Losses', p.record.losses],
          ['Draws', p.record.draws],
          ['Streak', p.record.streak],
        ].map(([label, n], i) => (
          <div key={label} className={`px-3 py-3 text-center ${i > 0 ? 'border-l border-a-line' : ''}`}>
            <p className="ar-num text-[24px] leading-7 text-a-ink">{n}</p>
            <p className="text-[10px] font-bold uppercase tracking-[0.1em] text-a-soft">{label}</p>
          </div>
        ))}
      </div>
      <History history={p.history} />
      <Activity p={p} />
      <Matches id={id} />
    </div>
  );
}

function Settings({ s }: { s: ArenaSettings }) {
  const save = useSaveArenaSettings();
  const [v, setV] = useState(s);
  const change = (n: ArenaSettings) => {
    setV(n);
    save.mutate(n);
  };
  return (
    <section className="mt-6 rounded-[8px] border border-a-line p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="text-[14px] font-semibold text-a-ink">Who can challenge you</span>
        <Seg size="sm" label="Who can challenge you" value={v.challenge} onChange={(challenge) => change({ ...v, challenge })} options={[{ value: 'everyone', label: 'Everyone' }, { value: 'friends', label: 'Friends' }, { value: 'nobody', label: 'No one' }]} />
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <span className="text-[14px] font-semibold text-a-ink">Show my duels on Live</span>
        <Seg size="sm" label="Show my duels on Live" value={v.show_live ? 'on' : 'off'} onChange={(x) => change({ ...v, show_live: x === 'on' })} options={[{ value: 'on', label: 'On' }, { value: 'off', label: 'Off' }]} />
      </div>
      <p className="mt-2 text-[12px] text-a-soft">Off: your duels stay off the public list. Cup matches are always public.</p>
      {save.isError && <p className="mt-2 text-[12px] text-a-red">{describeError(save.error)}</p>}
    </section>
  );
}

/** Ratings after each ranked match, as a line. */
function History({ history }: { history: ArenaProfile['history'] }) {
  const [subject, setSubject] = useState<Subject>('math');
  const points = useMemo(() => history[subject] ?? [], [history, subject]);
  const W = 520;
  const H = 140;
  const path = useMemo(() => {
    if (points.length < 2) return null;
    const rs = points.map((p) => p.rating);
    const lo = Math.min(...rs) - 10;
    const hi = Math.max(...rs) + 10;
    const x = (i: number) => (i / (points.length - 1)) * (W - 8) + 4;
    const y = (r: number) => H - 6 - ((r - lo) / (hi - lo || 1)) * (H - 12);
    return { d: points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.rating).toFixed(1)}`).join(' '), lo: Math.round(lo + 10), hi: Math.round(hi - 10), last: { x: x(points.length - 1), y: y(points[points.length - 1]!.rating) } };
  }, [points]);
  return (
    <section className="mt-6 rounded-[8px] border border-a-line p-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-[14px] font-semibold text-a-ink">Rating history</h2>
        <Seg size="sm" label="Subject" value={subject} onChange={setSubject} options={[{ value: 'math', label: 'Math' }, { value: 'english', label: 'English' }]} />
      </div>
      {path ? (
        <figure className="mt-3">
          <svg viewBox={`0 0 ${W} ${H}`} className="h-[140px] w-full" role="img" aria-label={`${SUBJECT_LABEL[subject]} rating over ${points.length} ranked matches, from ${points[0]!.rating} to ${points[points.length - 1]!.rating}`}>
            <path d={path.d} fill="none" stroke="var(--color-a-brand)" strokeWidth={2} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
            <circle cx={path.last.x} cy={path.last.y} r={3.5} fill="var(--color-a-brand)" />
          </svg>
          <figcaption className="mt-1 flex justify-between font-mono text-[11px] text-a-soft">
            <span>low {path.lo}</span>
            <span>high {path.hi}</span>
          </figcaption>
        </figure>
      ) : (
        <p className="py-8 text-center text-[13px] text-a-soft">Not enough ranked games yet.</p>
      )}
    </section>
  );
}

/** The last 26 weeks, a square a day. */
function Activity({ p }: { p: ArenaProfile }) {
  const { weeks, total, max } = useMemo(() => {
    const by = new Map(p.activity.map((a) => [a.day, a.matches]));
    const start = new Date(`${p.since}T00:00:00Z`);
    const cols: { day: string; n: number }[][] = [];
    let total = 0;
    let max = 0;
    for (let w = 0; w < 26; w++) {
      const col = [];
      for (let d = 0; d < 7; d++) {
        const t = new Date(start.getTime() + (w * 7 + d) * 86400e3);
        const day = t.toISOString().slice(0, 10);
        const n = by.get(day) ?? 0;
        total += n;
        max = Math.max(max, n);
        col.push({ day, n });
      }
      cols.push(col);
    }
    return { weeks: cols, total, max };
  }, [p.activity, p.since]);
  const shade = (n: number) => (n === 0 ? 'var(--color-a-surface2)' : `color-mix(in srgb, var(--color-a-brand) ${Math.round(25 + (75 * n) / Math.max(1, max))}%, var(--color-a-surface2))`);
  return (
    <section className="mt-6 rounded-[8px] border border-a-line p-4">
      <h2 className="text-[14px] font-semibold text-a-ink">Activity</h2>
      <div className="mt-3 overflow-x-auto">
        <div className="flex w-max gap-[3px]" role="img" aria-label={`${total} duels in the last 26 weeks`}>
          {weeks.map((col, i) => (
            <div key={i} className="flex flex-col gap-[3px]">
              {col.map((c) => <span key={c.day} title={`${c.day}: ${c.n} ${c.n === 1 ? 'duel' : 'duels'}`} className="size-[13px] rounded-[2px]" style={{ background: shade(c.n) }} />)}
            </div>
          ))}
        </div>
      </div>
      <p className="mt-2 flex items-center justify-between text-[12px] text-a-soft">
        <span>{total} {total === 1 ? 'duel' : 'duels'} in the last 26 weeks</span>
        <span className="flex items-center gap-1">
          less {[0, 1, 2, 3].map((n) => <span key={n} className="size-2.5 rounded-[2px]" style={{ background: shade(n === 0 ? 0 : (n * Math.max(1, max)) / 3) }} />)} more
        </span>
      </p>
    </section>
  );
}

function Matches({ id }: { id: string }) {
  const history = useArenaHistory(id);
  const list = history.data?.pages.flat() ?? [];
  return (
    <section className="mt-6">
      <h2 className="mb-2 text-[14px] font-semibold text-a-ink">Match history</h2>
      {history.isPending ? (
        <Muted>Loading…</Muted>
      ) : list.length === 0 ? (
        <p className="rounded-[8px] border border-a-line py-8 text-center text-[13px] text-a-soft">No matches yet.</p>
      ) : (
        <ul className="border-y border-a-line">
          {list.map((m, i) => <MatchRow key={m.id} m={m} first={i === 0} />)}
        </ul>
      )}
      {history.hasNextPage ? (
        <button type="button" className="ar-btn mt-3 w-full" disabled={history.isFetchingNextPage} onClick={() => void history.fetchNextPage()}>
          {history.isFetchingNextPage ? 'Loading…' : 'More'}
        </button>
      ) : list.length > 0 ? (
        <p className="mt-3 text-center text-[12px] text-a-soft">End of history</p>
      ) : null}
    </section>
  );
}

function MatchRow({ m, first }: { m: ArenaMatchSummary; first: boolean }) {
  const seats = m.seats as [ArenaSeat, ArenaSeat];
  const me = seats[m.you - 1]!;
  const them = seats[2 - m.you]!;
  const tone = m.outcome === 'win' ? 'text-a-green' : m.outcome === 'loss' ? 'text-a-red' : 'text-a-soft';
  return (
    <li className={first ? '' : 'border-t border-a-line'}>
      <Link to={`/arena/review/${m.id}`} className="ar-row flex items-center gap-3 px-1 py-2.5">
        <span className={`w-10 shrink-0 text-[12px] font-bold uppercase ${tone}`}>{m.outcome === 'win' ? 'Won' : m.outcome === 'loss' ? 'Lost' : 'Draw'}</span>
        <span className="min-w-0 flex-1">
          <Facts
            className="text-[13px] text-a-soft"
            items={[
              `${SUBJECT_LABEL[m.subject]} ${FORMAT_LABEL[m.format]}`,
              kindLabel(m.kind),
              <span className="font-mono">{me.total}–{them.total}</span>,
            ]}
          />
          <span className="flex items-center gap-1.5 text-[14px] text-a-ink">
            vs <ArenaAvatar player={them.player} bot={them.bot} size={16} /> <NameLine player={them.player} bot={them.bot} small />
          </span>
        </span>
        <span className="shrink-0 text-[12px] text-a-soft">{new Date(m.finished_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</span>
      </Link>
    </li>
  );
}

/** What the reader can do with another player. */
function Actions({ p }: { p: ArenaProfile }) {
  const befriend = useBefriend();
  const unfriend = useUnfriend();
  const block = useBlock();
  const unblock = useUnblock();
  const report = useReport();
  const [challenge, setChallenge] = useState(false);
  const [reported, setReported] = useState(false);
  const id = p.player.id;
  const err = befriend.error ?? unfriend.error ?? block.error ?? unblock.error ?? report.error;
  if (p.blocked)
    return (
      <div className="mt-4 flex items-center justify-between rounded-[8px] border border-a-line px-4 py-3 text-[14px] text-a-soft">
        You blocked {p.player.name}.
        <button type="button" className="ar-btn h-8 px-3 text-[13px]" onClick={() => unblock.mutate(id)}>Unblock</button>
      </div>
    );
  return (
    <div className="mt-4">
      <div className="flex flex-wrap gap-2">
        {p.relation === 'none' && <button type="button" className="ar-btn h-9 px-3 text-[13px]" onClick={() => befriend.mutate(id)}><UserPlus size={14} aria-hidden="true" /> Add friend</button>}
        {p.relation === 'incoming' && <button type="button" className="ar-btn ar-btn-solid h-9 px-3 text-[13px]" onClick={() => befriend.mutate(id)}><Check size={14} aria-hidden="true" /> Accept request</button>}
        {p.relation === 'requested' && <button type="button" className="ar-btn h-9 px-3 text-[13px]" onClick={() => unfriend.mutate(id)} title="Cancel the request">Requested</button>}
        {p.relation === 'friends' && <button type="button" className="ar-btn h-9 px-3 text-[13px] text-a-green" onClick={() => window.confirm(`Remove ${p.player.name} from your friends?`) && unfriend.mutate(id)}><Check size={14} aria-hidden="true" /> Friends</button>}
        {p.playing ? (
          <Link to={`/arena/watch/${p.playing}`} className="ar-btn h-9 px-3 text-[13px]"><Eye size={14} aria-hidden="true" /> Watch</Link>
        ) : p.can_challenge ? (
          <button type="button" className="ar-btn h-9 px-3 text-[13px]" onClick={() => setChallenge(true)}><Swords size={14} aria-hidden="true" /> Challenge</button>
        ) : null}
        {p.relation === 'friends' && <Link to={`/arena/chat/dm-${id}`} className="ar-btn h-9 px-3 text-[13px]"><MessageSquare size={14} aria-hidden="true" /> Message</Link>}
        <span className="ml-auto flex gap-1">
          <button type="button" className="ar-btn h-9 w-9 px-0" aria-label="Report this player" title={reported ? 'Reported' : 'Report'} disabled={reported}
            onClick={() => report.mutate({ kind: 'player', target: String(id), reason: 'rude' }, { onSuccess: () => setReported(true) })}>
            <Flag size={14} aria-hidden="true" />
          </button>
          <button type="button" className="ar-btn h-9 w-9 px-0" aria-label="Block this player" title="Block"
            onClick={() => window.confirm(`Block ${p.player.name}? They can’t challenge or message you, and you won’t see their messages.`) && block.mutate(id)}>
            <Ban size={14} aria-hidden="true" />
          </button>
        </span>
      </div>
      {p.online && !p.playing && <p className="mt-2 text-[12px] text-a-green">Online now</p>}
      {reported && <p className="mt-2 text-[12px] text-a-soft">Reported. The office will look at it.</p>}
      {err && <p className="mt-2 text-[12px] text-a-red">{describeError(err)}</p>}
      {challenge && <Challenge to={p.player} onClose={() => setChallenge(false)} />}
    </div>
  );
}
