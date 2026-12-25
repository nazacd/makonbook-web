import { ArrowLeft, ArrowRight, Copy, Crown, Flag, Lock, Plus, Radio, Trophy, X } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { Link, useNavigate, useParams } from 'react-router';

import {
  CUP_STATUS_LABEL, FORMAT_LABEL, SUBJECT_LABEL, useArenaMe, useCancelCup, useCup, useCups, useJoinCup, useJoinCupByCode, useLeaveCup, useMakeCup, useReport, useStartCup,
  type ArenaCard, type ArenaCup, type ArenaCupSummary, type ArenaCupTie, type CupFormat, type Subject,
} from '@/api/arena';
import { ApiError } from '@/api/client';
import { useAiAnswer } from '@/api/consent';
import { describeError } from '@/api/errors';

import { usePrefs } from './Lobby';
import { ART, ArenaAvatar, ArtBanner, Facts, mmss, Muted, NameLine, Seg, Switch, useTimeLeft } from './parts';

// Cups (spec 32.12): tournaments any player makes, played live, round by
// round. The list (playing, starting, finished; all, official or yours), a
// cup's page (join, start, the bracket, the groups, the players) and the
// dialog that makes one. The server runs every round; the page reads the cup
// every few seconds while it is played, and a player's own match comes
// through the stream (`cup`), which the shell follows.

/** How long until an instant, said briefly: 4:05, 2 h 10 min, 3 d 4 h. */
function untilText(ms: number): string {
  const s = Math.ceil(ms / 1000);
  if (s < 3600) return mmss(s);
  const h = Math.floor(s / 3600);
  if (h < 24) return `${h} h ${Math.floor((s % 3600) / 60)} min`;
  return `${Math.floor(h / 24)} d ${h % 24} h`;
}

const whenText = (iso: string) =>
  new Date(iso).toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Tashkent' });

const metaOf = (c: Pick<ArenaCupSummary, 'subject' | 'format' | 'best_of'>) => `${SUBJECT_LABEL[c.subject]} ${FORMAT_LABEL[c.format]}${c.best_of === 3 ? ', best of 3' : ''}`;

const running = (s: ArenaCupSummary['status']) => s === 'groups' || s === 'knockout';

function OfficialBadge() {
  return <span className="inline-flex items-center rounded-[4px] bg-a-gold-pale px-1.5 text-[10px] font-bold uppercase leading-[18px] tracking-[0.08em] text-a-gold">Official</span>;
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-7">
      <h2 className="mb-1 text-[11px] font-bold uppercase tracking-[0.1em] text-a-soft">{title}</h2>
      {children}
    </section>
  );
}

// The list ------------------------------------------------------------------

type Filter = 'all' | 'official' | 'mine';

export function Cups() {
  const cups = useCups();
  const [filter, setFilter] = useState<Filter>('all');
  const [making, setMaking] = useState(false);
  const list = (cups.data?.cups ?? []).filter((c) => (filter === 'official' ? c.official : filter === 'mine' ? c.mine || c.joined : true));
  const playing = list.filter((c) => running(c.status));
  const soon = list.filter((c) => c.status === 'registration');
  const done = list.filter((c) => c.status === 'finished');
  return (
    <div className="ar-fade">
      <ArtBanner art={ART.cups} title="Cups" sub="Tournaments played live, round by round. Join one before it starts." className="mb-5" />
      <div className="flex flex-col gap-2 sm:flex-row">
        <button type="button" className="ar-btn ar-btn-solid whitespace-nowrap" onClick={() => setMaking(true)}>
          <Plus size={16} aria-hidden="true" /> Make a cup
        </button>
        <JoinByCode />
      </div>
      <Seg className="mt-5" size="sm" label="Show" value={filter} onChange={setFilter} options={[{ value: 'all', label: 'All' }, { value: 'official', label: 'Official' }, { value: 'mine', label: 'Yours' }]} />
      {cups.isPending ? (
        <Muted>Loading…</Muted>
      ) : cups.isError ? (
        <p className="py-10 text-center text-[14px] text-a-red">{describeError(cups.error)}</p>
      ) : list.length === 0 ? (
        <p className="mt-6 border-y border-a-line py-6 text-center text-[14px] text-a-soft">{filter === 'mine' ? 'You haven’t made or joined a cup yet.' : 'No cups right now. Make the first one.'}</p>
      ) : (
        <>
          {playing.length > 0 && <Section title="Being played"><CupRows cups={playing} /></Section>}
          {soon.length > 0 && <Section title="Starting soon"><CupRows cups={soon} /></Section>}
          {done.length > 0 && <Section title="Finished this week"><CupRows cups={done} /></Section>}
        </>
      )}
      {making && <MakeCup onClose={() => setMaking(false)} />}
    </div>
  );
}

function JoinByCode() {
  const join = useJoinCupByCode();
  const navigate = useNavigate();
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const needsPassword = join.error instanceof ApiError && join.error.code === 'wrong_password';
  const submit = () => join.mutate({ code: code.trim(), password }, { onSuccess: (c) => navigate(`/arena/cups/${c.id}`) });
  const error = !join.isError ? null : join.error instanceof ApiError && join.error.code === 'no_cup' ? 'No cup with that code.' : needsPassword ? (password ? 'That password isn’t right.' : 'This cup has a password.') : describeError(join.error);
  return (
    <form className="flex flex-1 flex-col gap-2" onSubmit={(e) => { e.preventDefault(); if (code.trim()) submit(); }}>
      <div className="flex gap-2">
        <input value={code} onChange={(e) => setCode(e.target.value.toUpperCase().slice(0, 6))} placeholder="CUP CODE" aria-label="Cup code" maxLength={6}
          className="h-12 min-w-0 flex-1 rounded-[8px] border border-a-line bg-transparent px-3 text-center font-mono text-[16px] tracking-[0.2em] text-a-ink placeholder:text-a-soft" />
        <button type="submit" className="ar-btn" disabled={!code.trim() || join.isPending}>Join</button>
      </div>
      {needsPassword && (
        <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Password" aria-label="The cup’s password" autoFocus
          className="h-11 rounded-[8px] border border-a-line bg-transparent px-3 text-[15px] text-a-ink placeholder:text-a-soft" />
      )}
      {error && <p className="text-[13px] text-a-red">{error}</p>}
    </form>
  );
}

function CupRows({ cups }: { cups: ArenaCupSummary[] }) {
  return (
    <ul className="border-y border-a-line">
      {cups.map((c, i) => (
        <li key={c.id} className={i ? 'border-t border-a-line' : ''}>
          <Link to={`/arena/cups/${c.id}`} className="ar-row group flex items-center gap-3 px-1 py-3">
            <Trophy size={19} strokeWidth={1.5} className={`shrink-0 ${c.official ? 'text-a-gold' : 'text-a-brand'}`} aria-hidden="true" />
            <span className="min-w-0 flex-1">
              <span className="flex items-center gap-1.5">
                <span className="truncate font-serif text-[19px] leading-6 text-a-ink">{c.name}</span>
                {c.official && <OfficialBadge />}
                {c.has_password && <Lock size={13} className="shrink-0 text-a-soft" aria-label="Has a password" />}
              </span>
              <Facts
                className="text-[13px] text-a-soft"
                items={[metaOf(c), `${c.players} of ${c.size} joined`, c.joined && <b className="font-semibold text-a-brand">You’re in</b>]}
              />
            </span>
            <CupWhen cup={c} />
            <ArrowRight size={16} className="shrink-0 text-a-soft transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
          </Link>
        </li>
      ))}
    </ul>
  );
}

function CupWhen({ cup }: { cup: ArenaCupSummary }) {
  const left = useTimeLeft(cup.status === 'registration' ? cup.starts_at : null);
  if (cup.status === 'registration')
    return (
      <span className="shrink-0 text-right">
        <span className="block font-mono text-[14px] text-a-ink">{left > 0 ? untilText(left) : 'now'}</span>
        <span className="block text-[11px] text-a-soft">to start</span>
      </span>
    );
  if (running(cup.status))
    return (
      <span className="inline-flex shrink-0 items-center gap-1.5 text-[12px] font-semibold text-a-green">
        <span className="ar-breathe size-2 rounded-full bg-a-green" /> Round {cup.round}
      </span>
    );
  if (cup.winner)
    return (
      <span className="inline-flex max-w-[40%] shrink-0 items-center gap-1 text-[12px] text-a-soft">
        <Crown size={13} className="shrink-0 text-a-gold" aria-hidden="true" /> <span className="truncate">{cup.winner.name}</span>
      </span>
    );
  return <span className="shrink-0 text-[12px] text-a-soft">{CUP_STATUS_LABEL[cup.status]}</span>;
}

// A cup's page ----------------------------------------------------------------

type View = 'bracket' | 'groups' | 'players';

export function CupPage() {
  const { id = '' } = useParams();
  const cup = useCup(id);
  const me = useArenaMe().data?.player.id;
  const [view, setView] = useState<View | null>(null);
  if (cup.isPending) return <Muted>Loading…</Muted>;
  if (cup.isError)
    return (
      <div className="py-10 text-center">
        <p className="text-[14px] text-a-red">{cup.error instanceof ApiError && cup.error.code === 'no_cup' ? 'There is no such cup.' : describeError(cup.error)}</p>
        <Link to="/arena/cups" className="ar-btn mt-4">All cups</Link>
      </div>
    );
  const c = cup.data;
  const hasGroups = c.groups.length > 0;
  const started = c.status !== 'registration' && c.status !== 'cancelled';
  const shown: View = view ?? (!started ? 'players' : c.status === 'groups' ? 'groups' : 'bracket');
  return (
    <div className="ar-fade">
      <Link to="/arena/cups" className="mb-4 inline-flex items-center gap-1.5 text-[13px] font-semibold text-a-soft hover:text-a-ink">
        <ArrowLeft size={15} aria-hidden="true" /> Cups
      </Link>
      <ArtBanner art={{ image: ART.cups.image }}>
        <p className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-white/70">
          {c.official ? <OfficialBadge /> : 'Cup'} <span>{CUP_STATUS_LABEL[c.status]}</span>
        </p>
        <h1 className="mt-1 break-words font-serif text-[34px] leading-[40px] tracking-[-0.02em]">{c.name}</h1>
        <Facts
          className="mt-1 text-[14px] text-white/75"
          items={[
            metaOf(c),
            `up to ${c.size} players`,
            c.creator && <>made by <NameLine player={c.creator} small className="text-white" /></>,
          ]}
        />
      </ArtBanner>

      <StatusPanel cup={c} me={me} />

      {c.status === 'finished' && <Podium cup={c} />}

      {c.status !== 'cancelled' && (
        <>
          <Seg
            className="mt-7"
            size="sm"
            label="Show"
            value={shown}
            onChange={setView}
            options={[
              ...(started ? [{ value: 'bracket' as View, label: 'Bracket' }] : []),
              ...(hasGroups ? [{ value: 'groups' as View, label: 'Groups' }] : []),
              { value: 'players' as View, label: `Players (${c.players})` },
            ]}
          />
          <div className="mt-4">
            {shown === 'bracket' && <Bracket cup={c} me={me} />}
            {shown === 'groups' && <Groups cup={c} me={me} />}
            {shown === 'players' && <Players cup={c} />}
          </div>
        </>
      )}
      <ReportCup id={c.id} mine={c.mine} />
    </div>
  );
}

/** What the reader can do now: join or leave, start or call off, go to their match. */
function StatusPanel({ cup: c, me }: { cup: ArenaCup; me: number | undefined }) {
  const join = useJoinCup();
  const leave = useLeaveCup();
  const start = useStartCup();
  const cancel = useCancelCup();
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const toStart = useTimeLeft(c.status === 'registration' ? c.starts_at : null);
  const toRound = useTimeLeft(running(c.status) ? c.round_at : null);
  const error = [join, leave, start, cancel].find((m) => m.isError)?.error;
  const errorText = !error ? null : error instanceof ApiError && error.code === 'wrong_password' ? 'That password isn’t right.' : describeError(error);

  if (c.status === 'cancelled') return <p className="mt-6 rounded-[8px] border border-a-line p-4 text-[14px] text-a-soft">This cup was called off.</p>;

  if (c.status === 'registration')
    return (
      <section className="mt-6 rounded-[8px] border border-a-line p-4" aria-live="polite">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.1em] text-a-soft">Starts in</p>
            <p className="font-mono text-[32px] font-semibold leading-10 tracking-[-0.02em] text-a-ink">{toStart > 0 ? untilText(toStart) : 'a moment'}</p>
            <p className="text-[13px] text-a-soft">{whenText(c.starts_at)}, Tashkent time</p>
          </div>
          <p className="text-right">
            <span className="ar-num block text-[32px] leading-10 text-a-ink">
              {c.players}<span className="text-a-soft">/{c.size}</span>
            </span>
            <span className="text-[12px] text-a-soft">joined</span>
          </p>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          {c.joined ? (
            <button type="button" className="ar-btn" disabled={leave.isPending} onClick={() => leave.mutate(c.id)}>Leave</button>
          ) : (
            <form className="flex flex-1 flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); join.mutate({ id: c.id, password }); }}>
              {c.has_password && (
                <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Password" aria-label="The cup’s password"
                  className="h-12 min-w-0 flex-1 rounded-[8px] border border-a-line bg-transparent px-3 text-[15px] text-a-ink placeholder:text-a-soft" />
              )}
              <button type="submit" className="ar-btn ar-btn-solid" disabled={join.isPending || c.players >= c.size || (c.has_password && !password)}>
                {c.players >= c.size ? 'Full' : 'Join the cup'}
              </button>
            </form>
          )}
          {c.mine && (
            <>
              <button type="button" className="ar-btn" disabled={start.isPending || c.players < 2} onClick={() => start.mutate(c.id)} title={c.players < 2 ? 'Two players are needed' : undefined}>Start now</button>
              <button type="button" className="ar-btn" disabled={cancel.isPending} onClick={() => { if (window.confirm('Call off this cup?')) cancel.mutate(c.id, { onSuccess: () => navigate('/arena/cups') }); }}>Call off</button>
            </>
          )}
        </div>
        {c.joined && <p className="mt-3 text-[13px] text-a-soft">Have the Arena open when it starts: whoever isn’t there 30 seconds into a round loses that match.</p>}
        {c.code && <ShareCode code={c.code} />}
        {errorText && <p className="mt-2 text-[13px] text-a-red">{errorText}</p>}
      </section>
    );

  if (running(c.status)) {
    const mine = me != null ? c.ties.find((t) => t.round === c.round && (t.p1?.id === me || t.p2?.id === me)) : undefined;
    const out = c.entrants.find((e) => e.player.id === me)?.out;
    const other = mine && (mine.p1?.id === me ? mine.p2 : mine.p1);
    const stage = c.status === 'groups' ? 'Groups' : roundName(c, c.round);
    return (
      <section className="mt-6 rounded-[8px] border border-a-line p-4" aria-live="polite">
        <p className="flex items-center gap-2 text-[13px] font-semibold text-a-green">
          <span className="ar-breathe size-2 rounded-full bg-a-green" /> Round {c.round} of {c.rounds}, {stage.toLowerCase()}
        </p>
        <p className="mt-1 font-mono text-[24px] font-semibold text-a-ink">{toRound > 0 ? `Starts in ${untilText(toRound)}` : 'Being played'}</p>
        {mine && mine.status === 'playing' && mine.match_id && (
          <Link to={`/arena/duel/${mine.match_id}`} className="ar-btn ar-btn-solid mt-3 w-full">
            Your match is on. Go to it <ArrowRight size={16} aria-hidden="true" />
          </Link>
        )}
        {mine && mine.status === 'waiting' && (
          <p className="mt-2 text-[14px] text-a-ink">
            Your next match: {other ? <NameLine player={other} small className="font-semibold" /> : 'to be decided'}. It starts here by itself; keep the Arena open.
          </p>
        )}
        {mine && mine.status === 'done' && !out && <p className="mt-2 text-[14px] text-a-soft">Your match this round is over. The next one comes when every match of the round is done.</p>}
        {out && <p className="mt-2 text-[14px] text-a-soft">You’re out of this one. Watch how it ends.</p>}
      </section>
    );
  }
  return null;
}

function ShareCode({ code }: { code: string }) {
  const [copied, setCopied] = useState<'code' | 'link' | null>(null);
  const copy = (what: 'code' | 'link') =>
    void navigator.clipboard?.writeText(what === 'code' ? code : window.location.href).then(() => {
      setCopied(what);
      setTimeout(() => setCopied(null), 1500);
    });
  return (
    <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-a-line pt-3">
      <span className="text-[12px] text-a-soft">Code</span>
      <span className="font-mono text-[18px] font-semibold tracking-[0.18em] text-a-ink">{code}</span>
      <button type="button" onClick={() => copy('code')} className="ar-btn h-8 px-3 text-[13px]"><Copy size={13} aria-hidden="true" /> {copied === 'code' ? 'Copied' : 'Copy'}</button>
      <button type="button" onClick={() => copy('link')} className="ar-btn h-8 px-3 text-[13px]">{copied === 'link' ? 'Link copied' : 'Copy link'}</button>
    </div>
  );
}

const MEDAL = ['bg-a-gold-pale text-a-gold', 'bg-a-surface2 text-a-ink', 'bg-a-red-pale text-a-red'];

function Podium({ cup }: { cup: ArenaCup }) {
  const placed = cup.entrants.filter((e) => e.place).sort((a, b) => a.place! - b.place!);
  if (placed.length === 0) return null;
  // Second, first, third, as on a podium.
  const order = [placed[1], placed[0], placed[2]].filter(Boolean);
  return (
    <section className="mt-6" aria-label="The podium">
      <div className="flex items-end justify-center gap-3">
        {order.map((e) => (
          <div key={e!.player.id} className="flex w-[30%] max-w-[150px] flex-col items-center text-center">
            {e!.place === 1 && <Crown size={22} className="mb-1 text-a-gold" aria-hidden="true" />}
            <ArenaAvatar player={e!.player} size={e!.place === 1 ? 56 : 44} />
            <NameLine player={e!.player} small className="mt-1.5 max-w-full justify-center text-[13px] font-semibold text-a-ink" />
            <div className={`mt-2 flex w-full items-start justify-center rounded-t-[6px] pt-2 font-serif text-[22px] ${MEDAL[e!.place! - 1]}`} style={{ height: e!.place === 1 ? 84 : e!.place === 2 ? 62 : 46 }}>
              {e!.place}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

function roundName(c: Pick<ArenaCup, 'ties'>, round: number): string {
  const n = c.ties.filter((t) => t.round === round && t.stage === 'knockout').length;
  return n === 1 ? 'Final' : n === 2 ? 'Semi-finals' : n === 4 ? 'Quarter-finals' : n > 0 ? `Round of ${n * 2}` : `Round ${round}`;
}

function Bracket({ cup: c, me }: { cup: ArenaCup; me: number | undefined }) {
  const rounds: number[] = [];
  for (let r = c.knockout_from ?? 1; r <= c.rounds; r++) rounds.push(r);
  const knockout = c.ties.some((t) => t.stage === 'knockout');
  if (!knockout) return <p className="border-y border-a-line py-6 text-center text-[14px] text-a-soft">The knockout is drawn once the groups are over: the top two of each go through.</p>;
  return (
    <div className="-mx-4 overflow-x-auto px-4 pb-2 sm:-mx-5 sm:px-5">
      <div className="flex min-w-max items-stretch gap-4">
        {rounds.map((r) => (
          <div key={r} className="flex w-[210px] flex-col">
            <p className={`mb-2 text-[11px] font-bold uppercase tracking-[0.1em] ${r === c.round && running(c.status) ? 'text-a-green' : 'text-a-soft'}`}>{roundName(c, r)}</p>
            <div className="flex flex-1 flex-col justify-around gap-3">
              {c.ties.filter((t) => t.round === r).map((t) => <TieBox key={t.id} tie={t} me={me} />)}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function TieBox({ tie: t, me }: { tie: ArenaCupTie; me: number | undefined }) {
  const mine = me != null && (t.p1?.id === me || t.p2?.id === me);
  const done = t.status === 'done';
  return (
    <div className={`rounded-[6px] border bg-a-surface ${mine ? 'border-a-brand' : 'border-a-line'}`}>
      <TieLine player={t.p1} score={t.score1} won={done && t.winner != null && t.winner === t.p1?.id} tie={t} />
      <div className="border-t border-a-line" />
      <TieLine player={t.p2} score={t.score2} won={done && t.winner != null && t.winner === t.p2?.id} tie={t} />
      {(t.status === 'playing' || (done && t.match_id)) && (
        <div className="flex items-center justify-between border-t border-a-line px-2.5 py-1 text-[11px]">
          {t.status === 'playing' ? (
            <>
              <span className="inline-flex items-center gap-1 font-semibold text-a-green"><Radio size={11} aria-hidden="true" /> Live</span>
              {t.match_id && <Link to={mine ? `/arena/duel/${t.match_id}` : `/arena/watch/${t.match_id}`} className="font-semibold text-a-brand hover:underline">{mine ? 'Go' : 'Watch'}</Link>}
            </>
          ) : (
            <>
              <span className="text-a-soft">Played</span>
              <Link to={`/arena/review/${t.match_id}`} className="font-semibold text-a-brand hover:underline">Review</Link>
            </>
          )}
        </div>
      )}
    </div>
  );
}

function TieLine({ player, score, won, tie: t }: { player: ArenaCard | null; score: number; won: boolean; tie: ArenaCupTie }) {
  const done = t.status === 'done';
  const right = !player ? '' : t.bye ? '' : t.forfeit ? (won ? 'w/o' : '—') : done || t.status === 'playing' ? String(score) : '';
  return (
    <div className={`flex h-9 items-center gap-2 px-2.5 ${done && !won ? 'opacity-60' : ''}`}>
      {player ? (
        <>
          <ArenaAvatar player={player} size={20} />
          <NameLine player={player} small className={`min-w-0 flex-1 text-[13px] ${won ? 'font-semibold text-a-ink' : 'text-a-ink'}`} />
          {right && <span className={`font-mono text-[12px] ${won ? 'text-a-ink' : 'text-a-soft'}`} title={t.forfeit ? 'Walkover: the other player didn’t come' : undefined}>{right}</span>}
        </>
      ) : (
        <span className="text-[12px] italic text-a-soft">{t.bye || (done && !t.p1 !== !t.p2) ? 'bye' : 'to be decided'}</span>
      )}
    </div>
  );
}

function Groups({ cup: c, me }: { cup: ArenaCup; me: number | undefined }) {
  return (
    <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
      {c.groups.map((g) => (
        <section key={g.name} aria-label={`Group ${g.name}`} className="min-w-0">
          <h3 className="mb-1.5 font-serif text-[19px] text-a-ink">Group {g.name}</h3>
          <table className="w-full text-[13px]">
            <thead>
              <tr className="text-[11px] uppercase tracking-[0.06em] text-a-soft">
                <th className="py-1 text-left font-semibold">Player</th>
                <th className="w-7 font-semibold" title="Played">P</th>
                <th className="w-7 font-semibold" title="Won">W</th>
                <th className="w-7 font-semibold" title="Drawn">D</th>
                <th className="w-7 font-semibold" title="Lost">L</th>
                <th className="w-9 text-right font-semibold" title="Points">Pts</th>
              </tr>
            </thead>
            <tbody>
              {g.rows.map((r, i) => (
                <tr key={r.player?.id ?? i} className={`border-t border-a-line ${r.player?.id === me ? 'bg-a-brand-pale' : ''}`}>
                  <td className="max-w-0 py-1.5 pr-1">
                    <span className="flex min-w-0 items-center gap-1.5">
                      <span className={`w-3 shrink-0 font-mono text-[11px] ${r.through ? 'text-a-green' : 'text-a-soft'}`}>{i + 1}</span>
                      {r.player ? <NameLine player={r.player} small className="min-w-0 text-a-ink" /> : <span className="text-a-soft">—</span>}
                    </span>
                  </td>
                  <td className="text-center font-mono text-a-soft">{r.played}</td>
                  <td className="text-center font-mono text-a-soft">{r.won}</td>
                  <td className="text-center font-mono text-a-soft">{r.drawn}</td>
                  <td className="text-center font-mono text-a-soft">{r.lost}</td>
                  <td className="text-right font-mono font-semibold text-a-ink">{r.points}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <ul className="mt-2 flex flex-col gap-1">
            {c.ties.filter((t) => t.stage === 'group' && t.group === g.name).map((t) => (
              <li key={t.id} className="flex items-center gap-2 text-[12px] text-a-soft">
                <span className="w-6 shrink-0 font-mono">R{t.round}</span>
                <span className={`min-w-0 flex-1 truncate ${t.winner === t.p1?.id ? 'text-a-ink' : ''}`}>{t.p1?.name ?? '—'}</span>
                <span className="shrink-0 font-mono">
                  {t.status === 'done' ? (t.forfeit ? (t.winner == null ? 'no-show' : 'w/o') : `${t.score1}–${t.score2}`) : t.status === 'playing' ? <span className="text-a-green">live</span> : 'v'}
                </span>
                <span className={`min-w-0 flex-1 truncate text-right ${t.winner === t.p2?.id ? 'text-a-ink' : ''}`}>{t.p2?.name ?? '—'}</span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

function Players({ cup: c }: { cup: ArenaCup }) {
  if (c.entrants.length === 0) return <p className="border-y border-a-line py-6 text-center text-[14px] text-a-soft">Nobody has joined yet.</p>;
  return (
    <ul className="border-y border-a-line">
      {c.entrants.map((e, i) => (
        <li key={e.player.id} className={`flex items-center gap-3 py-2.5 ${i ? 'border-t border-a-line' : ''} ${e.out ? 'opacity-60' : ''}`}>
          <span className="w-5 shrink-0 text-right font-mono text-[12px] text-a-soft">{e.seed ?? i + 1}</span>
          <Link to={`/arena/players/${e.player.id}`} className="flex min-w-0 flex-1 items-center gap-2.5 hover:underline">
            <ArenaAvatar player={e.player} size={28} />
            <NameLine player={e.player} small className="min-w-0 text-[14px] font-semibold text-a-ink" />
          </Link>
          {e.group && <span className="shrink-0 text-[12px] text-a-soft">Group {e.group}</span>}
          {e.place ? (
            <span className={`shrink-0 rounded-[4px] px-1.5 text-[11px] font-bold leading-5 ${MEDAL[e.place - 1]}`}>{e.place === 1 ? '1st' : e.place === 2 ? '2nd' : '3rd'}</span>
          ) : e.out ? (
            <span className="shrink-0 text-[12px] text-a-soft">out</span>
          ) : null}
          <span className="w-12 shrink-0 text-right font-mono text-[13px] text-a-ink">{e.rating}</span>
        </li>
      ))}
    </ul>
  );
}

function ReportCup({ id, mine }: { id: string; mine: boolean }) {
  const report = useReport();
  const [open, setOpen] = useState(false);
  if (mine) return null;
  if (report.isSuccess) return <p className="mt-8 text-center text-[12px] text-a-green">Reported. Thank you.</p>;
  return (
    <div className="mt-8 flex flex-wrap items-center justify-center gap-2 text-[12px] text-a-soft">
      {!open ? (
        <button type="button" onClick={() => setOpen(true)} className="inline-flex items-center gap-1 hover:text-a-red"><Flag size={12} aria-hidden="true" /> Report this cup</button>
      ) : (
        <>
          <span>Report for:</span>
          {(['name', 'spam', 'other'] as const).map((reason) => (
            <button key={reason} type="button" className="ar-btn h-7 px-2.5 text-[12px]" disabled={report.isPending} onClick={() => report.mutate({ kind: 'cup', target: id, reason })}>
              {reason === 'name' ? 'Its name' : reason === 'spam' ? 'Spam' : 'Something else'}
            </button>
          ))}
          <button type="button" onClick={() => setOpen(false)} aria-label="Cancel" className="p-1 hover:text-a-ink"><X size={13} aria-hidden="true" /></button>
        </>
      )}
    </div>
  );
}

// Making a cup ----------------------------------------------------------------

const FORMAT_TILES: { value: CupFormat; name: string; time: string }[] = [
  { value: 'bullet', name: 'Bullet', time: '0:30' },
  { value: 'blitz', name: 'Blitz', time: '1:00' },
  { value: 'rapid', name: 'Rapid', time: '2:00' },
];
const STARTS = [
  { value: 5, label: '5 min' },
  { value: 15, label: '15 min' },
  { value: 30, label: '30 min' },
  { value: 60, label: '1 hour' },
  { value: 0, label: 'Pick…' },
];

/** A date for <input type="datetime-local">, on this computer's clock. */
const localInput = (t: number) => {
  const d = new Date(t - new Date(t).getTimezoneOffset() * 60_000);
  return d.toISOString().slice(0, 16);
};

function MakeCup({ onClose }: { onClose: () => void }) {
  const make = useMakeCup();
  // Names aren't sent to the AI: the cup is made at once, and a person looks at its name.
  const namesOff = useAiAnswer() === false;
  const [made, setMade] = useState<{ id: string; name: string } | null>(null);
  const navigate = useNavigate();
  const [prefs] = usePrefs();
  const teacher = useArenaMe().data?.player.teacher ?? false;
  const [name, setName] = useState('');
  const [subject, setSubject] = useState<Subject>(prefs.subject);
  const [format, setFormat] = useState<CupFormat>('blitz');
  const [bestOf, setBestOf] = useState<1 | 3>(1);
  const [size, setSize] = useState<4 | 8 | 16 | 32>(8);
  const [startIn, setStartIn] = useState(15);
  const [opened] = useState(() => Date.now());
  const [at, setAt] = useState(() => localInput(opened + 60 * 60_000));
  const [listed, setListed] = useState(true);
  const [password, setPassword] = useState('');
  const [playChoice, setPlay] = useState<boolean | null>(null);
  const play = playChoice ?? !teacher; // teachers host, students play, unless they say otherwise
  useEffect(() => {
    const key = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [onClose]);
  const create = () => {
    const startsAt = startIn > 0 ? new Date(Date.now() + startIn * 60_000) : new Date(at);
    make.mutate(
      { name: name.trim(), public: listed, subject, format, best_of: bestOf, size, starts_at: startsAt.toISOString(), join: play, ...(password ? { password } : {}) },
      { onSuccess: (c) => (namesOff && c.name !== name.trim() ? setMade({ id: c.id, name: c.name }) : navigate(`/arena/cups/${c.id}`)) },
    );
  };
  // A name the automatic check refused goes under the name (spec 33).
  const nameRefused = make.error instanceof ApiError && make.error.code === 'name_not_allowed';
  const error = !make.isError || nameRefused ? null : make.error instanceof ApiError && make.error.code === 'too_many_cups' ? 'You already have three cups waiting to start.' : describeError(make.error);
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-center sm:p-4" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label="Make a cup" className="ar-pop max-h-[92dvh] w-full max-w-[420px] overflow-y-auto rounded-t-[12px] border border-a-line bg-a-surface p-5 sm:rounded-[8px]" onClick={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="font-serif text-[22px] leading-7 text-a-ink">Make a cup</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="flex size-8 items-center justify-center rounded-[6px] text-a-soft hover:bg-a-surface2 hover:text-a-ink">
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        {made && (
          <div role="status">
            <p className="text-[14px] leading-5 text-a-ink">Your cup is ready. It is called “{made.name}” until our team has looked at the name you chose.</p>
            <button type="button" className="ar-btn ar-btn-solid mt-4 w-full" onClick={() => navigate(`/arena/cups/${made.id}`)}>Open the cup</button>
          </div>
        )}
        <form hidden={!!made} onSubmit={(e) => { e.preventDefault(); if (name.trim()) create(); }}>
          <label className="flex flex-col gap-1 text-[12px] font-semibold text-a-soft">
            Name
            <input value={name} onChange={(e) => { setName(e.target.value.slice(0, 60)); if (nameRefused) make.reset(); }} placeholder={teacher ? 'Group 7 Friday cup' : 'Saturday blitz'} required autoFocus
              aria-invalid={nameRefused || undefined} aria-describedby={nameRefused ? 'cup-name-error' : undefined}
              className={`h-11 rounded-[6px] border bg-a-canvas px-3 text-[15px] font-normal text-a-ink placeholder:text-a-soft ${nameRefused ? 'border-a-red' : 'border-a-line'}`} />
          </label>
          {nameRefused && <p id="cup-name-error" className="mt-1 text-[12px] text-a-red">That name can’t be used for a cup. Choose another one.</p>}
          <Seg className="mt-3" label="Subject" value={subject} onChange={setSubject} options={[{ value: 'math', label: 'Math' }, { value: 'english', label: 'English' }]} />
          <div role="radiogroup" aria-label="Format" className="mt-3 grid grid-cols-3 gap-2">
            {FORMAT_TILES.map((t) => (
              <button key={t.value} type="button" role="radio" aria-checked={format === t.value} onClick={() => setFormat(t.value)}
                className={`ar-tile flex flex-col items-center rounded-[6px] border py-2.5 ${format === t.value ? 'border-a-brand bg-a-brand-pale' : 'border-a-line'}`}>
                <span className="text-[13px] font-semibold text-a-ink">{t.name}</span>
                <span className="font-mono text-[12px] text-a-soft">{t.time}</span>
              </button>
            ))}
          </div>
          <Field label="Games"><Seg size="sm" label="Games" value={bestOf} onChange={setBestOf} options={[{ value: 1, label: '1 game' }, { value: 3, label: 'Best of 3' }]} /></Field>
          <Field label="Players"><Seg size="sm" label="Players at most" value={size} onChange={setSize} options={[4, 8, 16, 32].map((n) => ({ value: n as 4 | 8 | 16 | 32, label: String(n) }))} /></Field>
          <p className="mt-1 text-[12px] text-a-soft">{size >= 16 ? 'Twelve players or more play groups of four first, then a knockout.' : 'A knockout from the first round.'}</p>
          <p className="mt-4 text-[12px] font-semibold text-a-soft">Starts in</p>
          <div className="mt-1 flex flex-wrap gap-1.5">
            {STARTS.map((s) => (
              <button key={s.value} type="button" aria-pressed={startIn === s.value} onClick={() => setStartIn(s.value)}
                className={`h-8 rounded-[6px] border px-3 text-[13px] font-semibold ${startIn === s.value ? 'border-a-brand-fill bg-a-brand-fill text-white' : 'border-a-line text-a-ink hover:bg-a-surface2'}`}>
                {s.label}
              </button>
            ))}
          </div>
          {startIn === 0 && (
            <input type="datetime-local" value={at} onChange={(e) => setAt(e.target.value)} aria-label="Starts at" min={localInput(opened + 60_000)}
              className="mt-2 h-10 w-full rounded-[6px] border border-a-line bg-a-canvas px-3 font-mono text-[14px] text-a-ink [color-scheme:inherit]" />
          )}
          <Field label={listed ? 'Listed: anyone can find it' : 'Unlisted: joined with its code'}>
            <Switch on={listed} onChange={setListed} label="List among the cups">Listed</Switch>
          </Field>
          <Field label={teacher ? 'Play in it too' : 'I play in it'}>
            <Switch on={play} onChange={setPlay} label="Play in the cup">{play ? 'Yes' : 'No'}</Switch>
          </Field>
          <label className="mt-3 flex flex-col gap-1 text-[12px] font-semibold text-a-soft">
            Password (optional)
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value.slice(0, 64))} placeholder="Only those who know it can join" autoComplete="new-password"
              className="h-10 rounded-[6px] border border-a-line bg-a-canvas px-3 text-[14px] font-normal text-a-ink placeholder:text-a-soft" />
          </label>
          {password && password.length < 4 && <p className="mt-1 text-[12px] text-a-red">At least 4 characters.</p>}
          {teacher && <p className="mt-3 text-[12px] text-a-gold">A teacher’s cup is marked official.</p>}
          {error && <p className="mt-3 text-[13px] text-a-red">{error}</p>}
          <button type="submit" className="ar-btn ar-btn-solid mt-4 w-full" disabled={make.isPending || !name.trim() || (!!password && password.length < 4)}>
            {make.isPending ? 'Checking the name…' : 'Make the cup'}
          </button>
        </form>
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="mt-3 flex items-center justify-between gap-3">
      <span className="text-[13px] text-a-soft">{label}</span>
      {children}
    </div>
  );
}

/** The lobby's line about the cup the reader is in. */
export function CupBanner({ cup }: { cup: { id: string; name: string; status: string; round: number; at: string } }) {
  const left = useTimeLeft(cup.at);
  const when = cup.status === 'registration' ? (left > 0 ? `starts in ${untilText(left)}` : 'starting') : left > 0 ? `round ${cup.round} in ${untilText(left)}` : `round ${cup.round} being played`;
  return (
    <Link to={`/arena/cups/${cup.id}`} className="mb-6 flex items-center gap-3 rounded-[8px] border border-a-gold bg-a-gold-pale px-4 py-3">
      <Trophy size={18} className="shrink-0 text-a-gold" aria-hidden="true" />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[14px] font-semibold text-a-ink">{cup.name}</span>
        <span className="block font-mono text-[12px] text-a-soft">{when}</span>
      </span>
      <ArrowRight size={15} className="shrink-0 text-a-gold" aria-hidden="true" />
    </Link>
  );
}
