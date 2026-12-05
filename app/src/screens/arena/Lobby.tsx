import { ArrowRight, Award, Bot, ChevronDown, Eye, Flame, Hourglass, Target, Users, Zap } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router';

import { SUBJECT_LABEL, useArenaMe, useArenaTopics, useJoinQueue, type Subject } from '@/api/arena';
import { ApiError } from '@/api/client';
import { describeError } from '@/api/errors';
import { useGamification } from '@/api/gamification';

import { CupBanner } from './Cups';
import { ART, ArtMedia, Muted, Seg, SubjectIcon, Switch, TierEmblem } from './parts';

// Play (spec 32.5): the rating, the choices, the three time controls (a row
// starts the search at once), other ways to play, and who is around.

type Prefs = { subject: Subject; ranked: boolean; bots: boolean; bestOf: 1 | 3; topics: string[] };
const PREFS_KEY = 'mb.arena.lobby';
const DEFAULT: Prefs = { subject: 'math', ranked: true, bots: true, bestOf: 1, topics: [] };

function loadPrefs(): Prefs {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    return raw ? { ...DEFAULT, ...(JSON.parse(raw) as Partial<Prefs>) } : DEFAULT;
  } catch {
    return DEFAULT;
  }
}

export function usePrefs(): [Prefs, (p: Partial<Prefs>) => void] {
  const [prefs, set] = useState(loadPrefs);
  const save = (p: Partial<Prefs>) => {
    const next = { ...prefs, ...p };
    set(next);
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify(next));
    } catch {
      // Not kept.
    }
  };
  return [prefs, save];
}

const FORMAT_ICON = { bullet: Zap, blitz: Flame, rapid: Hourglass } as const;

export function Lobby() {
  const me = useArenaMe();
  const [prefs, setPrefs] = usePrefs();
  const navigate = useNavigate();
  const join = useJoinQueue();
  const [topicsOpen, setTopicsOpen] = useState(false);
  const student = me.data ? !me.data.player.teacher : false;
  const xp = useGamification(student).data;
  if (me.isPending) return <Muted>Loading…</Muted>;
  if (me.isError) return <p className="py-10 text-center text-[14px] text-a-red">{describeError(me.error)}</p>;
  const m = me.data;
  const rating = m.ratings.find((r) => r.subject === prefs.subject)!;

  const play = (format: 'bullet' | 'blitz' | 'rapid') => {
    join.mutate(
      { subject: prefs.subject, format, best_of: prefs.bestOf, ranked: prefs.ranked, topics: prefs.topics, bots: prefs.bots },
      {
        onSuccess: () => navigate('/arena/search'),
        onError: (e) => {
          if (e instanceof ApiError && e.code === 'in_match') void me.refetch().then((r) => r.data?.playing && navigate(`/arena/duel/${r.data.playing}`));
        },
      },
    );
  };

  return (
    <div className="ar-fade">
      {m.playing && (
        <Link to={`/arena/duel/${m.playing}`} className="mb-6 flex items-center justify-between rounded-[8px] border border-a-brand bg-a-brand-pale px-4 py-3 text-[14px] font-semibold text-a-ink">
          You’re in a match <span className="inline-flex items-center gap-1 text-a-brand">Back to it <ArrowRight size={15} aria-hidden="true" /></span>
        </Link>
      )}
      {m.cup && !m.playing && <CupBanner cup={m.cup} />}

      <section aria-label={`${SUBJECT_LABEL[prefs.subject]} rating`} className="relative isolate overflow-hidden rounded-[10px] bg-[#120c1d] px-5 pb-5 pt-5 text-white shadow-[0_18px_40px_-24px_var(--color-a-brand-glow)]">
        <ArtMedia art={ART.lobby} className="absolute inset-0 -z-10 size-full" />
        <div aria-hidden="true" className="absolute inset-0 -z-10 bg-gradient-to-r from-[#0d0816]/90 via-[#0d0816]/50 to-transparent" />
        <p className="flex items-center gap-1.5 text-[12px] font-semibold uppercase tracking-[0.1em] text-white/70">
          <SubjectIcon subject={prefs.subject} size={14} /> {SUBJECT_LABEL[prefs.subject]} rating
        </p>
        <div className="mt-1 flex items-center gap-3">
          <span className="ar-num text-[72px] font-normal leading-[0.95] tracking-[-0.04em]">{rating.rating}</span>
          <span className="flex flex-col items-center">
            <TierEmblem tier={rating.tier} size={44} className="drop-shadow-[0_4px_12px_rgba(0,0,0,.5)]" />
            <span className="mt-0.5 text-[10px] font-bold uppercase tracking-[0.12em] text-white/80">{rating.tier}</span>
          </span>
        </div>
        <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[14px] text-white/70">
          <span>
            Rank <b className="ar-num font-semibold text-white">{rating.rank ? `#${rating.rank}` : 'none yet'}</b>
          </span>
          {xp && (
            <span>
              Level <b className="ar-num font-semibold text-white">{xp.level}</b>
            </span>
          )}
          {xp && xp.streak.current > 0 && (
            <span className="inline-flex items-center gap-1 text-[#f2c86b]">
              <Flame size={14} aria-hidden="true" /> {xp.streak.current}-day streak
            </span>
          )}
          {m.player.teacher && <span className="text-[#f2c86b]">You play as a teacher</span>}
        </p>
      </section>

      <div className="mt-7 flex items-center gap-3">
        <Seg
          label="Subject"
          className="flex-1"
          value={prefs.subject}
          onChange={(subject) => setPrefs({ subject, topics: [] })}
          options={[
            { value: 'math', label: <><SubjectIcon subject="math" size={15} /> Math</> },
            { value: 'english', label: <><SubjectIcon subject="english" size={15} /> English</> },
          ]}
        />
        <Switch on={prefs.ranked} onChange={(ranked) => setPrefs({ ranked })} label="Ranked">
          Ranked
        </Switch>
      </div>

      <Topics subject={prefs.subject} chosen={prefs.topics} open={topicsOpen} onOpen={setTopicsOpen} onChange={(topics) => setPrefs({ topics })} />

      <div className="mt-3 flex items-center justify-between">
        <span className="text-[14px] text-a-soft">Bot if nobody is found</span>
        <Switch on={prefs.bots} onChange={(bots) => setPrefs({ bots })} label="Bot if nobody is found">
          {prefs.bots ? 'On' : 'Off'}
        </Switch>
      </div>
      <div className="mt-2.5 flex items-center justify-between gap-3">
        <span className="text-[14px] text-a-soft">Format length</span>
        <Seg size="sm" label="Format length" value={prefs.bestOf} onChange={(bestOf) => setPrefs({ bestOf })} options={[{ value: 1, label: 'Single' }, { value: 3, label: 'Best of 3' }]} />
      </div>

      <ul className="mt-5 border-y border-a-line">
        {m.formats.map((f, i) => {
          const I = FORMAT_ICON[f.code];
          return (
            <li key={f.code} className={i > 0 ? 'border-t border-a-line' : ''}>
              <button type="button" disabled={join.isPending} onClick={() => play(f.code)} className="ar-row group flex h-20 w-full items-center gap-4 px-1 text-left disabled:opacity-60">
                <I size={19} strokeWidth={1.5} className="shrink-0 text-a-brand" aria-hidden="true" />
                <span className="min-w-0 flex-1">
                  <span className="block font-serif text-[21px] leading-6 text-a-ink">{f.name}</span>
                  <span className="block text-[14px] text-a-soft">{f.blurb}</span>
                </span>
                <span className="text-right">
                  <span className="block font-mono text-[16px] font-medium text-a-ink">{mmss(f.seconds)}</span>
                  <span className="block text-[12px] text-a-soft">{f.questions} questions</span>
                </span>
                <ArrowRight size={16} className="shrink-0 text-a-soft transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
              </button>
            </li>
          );
        })}
      </ul>
      {join.isError && !(join.error instanceof ApiError && join.error.code === 'in_match') && <p className="mt-3 text-[14px] text-a-red">{describeError(join.error)}</p>}

      <div className="mt-6 grid grid-cols-2 gap-2.5">
        <ArtTile to="/arena/rooms" art={ART.rooms.image} icon={Users} title="Play a friend" sub="A room and its code" />
        <ArtTile to="/arena/cups" art={ART.cups.image} icon={Award} title="Cups" sub="Tournaments, live" />
        <ArtTile to="/arena/bots" art={ART.bots.image} icon={Bot} title="Play a bot" sub="Thirty to choose from" />
        <ArtTile to="/arena/live" art={ART.live.image} icon={Eye} title="Watch live" sub="Duels being played" />
      </div>

      <footer className="mt-7 flex items-center justify-between text-[12px] text-a-soft">
        <span className="inline-flex items-center gap-2">
          <span className="relative flex size-2">
            <span className="ar-ping absolute inline-flex size-full rounded-full bg-a-green" />
            <span className="relative inline-flex size-2 rounded-full bg-a-green" />
          </span>
          {m.online} online, {m.live} {m.live === 1 ? 'duel' : 'duels'} live
        </span>
        <span className="font-mono">
          {m.record.wins}W {m.record.losses}L {m.record.draws}D
        </span>
      </footer>
    </div>
  );
}

/** Another way to play, as a picture card: its page's art, the title over it. */
function ArtTile({ to, art, icon: I, title, sub }: { to: string; art: string; icon: typeof Bot; title: string; sub: string }) {
  return (
    <Link to={to} className="group relative isolate flex h-[118px] flex-col justify-end overflow-hidden rounded-[10px] bg-[#120c1d] p-3.5 text-white transition-transform duration-150 hover:-translate-y-0.5 active:scale-[.99]">
      <img src={art} alt="" aria-hidden="true" className="absolute inset-0 -z-10 size-full object-cover object-[75%_50%] transition-transform duration-500 group-hover:scale-[1.04]" />
      <span aria-hidden="true" className="absolute inset-0 -z-10 bg-gradient-to-t from-[#0d0816]/95 via-[#0d0816]/45 to-transparent" />
      <I size={17} strokeWidth={1.75} className="mb-1.5 text-[#c9b6ff]" aria-hidden="true" />
      <span className="text-[15px] font-semibold leading-5">{title}</span>
      <span className="text-[12px] text-white/70">{sub}</span>
    </Link>
  );
}

const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

/** The topics (skills) to draw from, by domain; none chosen: the whole subject. */
export function Topics({ subject, chosen, open, onOpen, onChange }: { subject: Subject; chosen: string[]; open: boolean; onOpen: (v: boolean) => void; onChange: (t: string[]) => void }) {
  const topics = useArenaTopics(subject, open || chosen.length > 0);
  const domains = new Map<string, { skill: string; questions: number }[]>();
  for (const t of topics.data ?? []) domains.set(t.domain, [...(domains.get(t.domain) ?? []), { skill: t.skill, questions: t.questions }]);
  const toggle = (skill: string) => onChange(chosen.includes(skill) ? chosen.filter((s) => s !== skill) : [...chosen, skill]);
  const toggleDomain = (skills: string[]) => {
    const all = skills.every((s) => chosen.includes(s));
    onChange(all ? chosen.filter((s) => !skills.includes(s)) : [...new Set([...chosen, ...skills])]);
  };
  return (
    <div className="mt-3 rounded-[6px] border border-a-line">
      <button type="button" aria-expanded={open} onClick={() => onOpen(!open)} className="ar-row flex h-10 w-full items-center gap-2.5 px-3 text-left">
        <Target size={15} strokeWidth={1.75} className="text-a-soft" aria-hidden="true" />
        <span className="text-[14px] font-semibold text-a-ink">Topics</span>
        <span className="min-w-0 flex-1 truncate text-[14px] text-a-soft">{chosen.length === 0 ? 'All topics' : chosen.length === 1 ? chosen[0] : `${chosen.length} topics`}</span>
        <ChevronDown size={16} className={`text-a-soft transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
      </button>
      {open && (
        <div className="border-t border-a-line px-3 py-2">
          {topics.isPending ? (
            <p className="py-3 text-[13px] text-a-soft">Loading…</p>
          ) : (
            [...domains].map(([domain, skills]) => (
              <fieldset key={domain} className="py-1.5">
                <legend className="w-full">
                  <button type="button" onClick={() => toggleDomain(skills.map((s) => s.skill))} className="py-1 text-left text-[12px] font-bold uppercase tracking-[0.08em] text-a-soft hover:text-a-ink">
                    {domain}
                  </button>
                </legend>
                {skills.map((s) => (
                  <label key={s.skill} className="flex cursor-pointer items-center gap-2.5 py-1 text-[14px] text-a-ink">
                    <input type="checkbox" checked={chosen.includes(s.skill)} onChange={() => toggle(s.skill)} className="size-4 accent-[var(--color-a-ink)]" />
                    <span className="min-w-0 flex-1">{s.skill}</span>
                    <span className="font-mono text-[12px] text-a-soft">{s.questions}</span>
                  </label>
                ))}
              </fieldset>
            ))
          )}
          <p className="pb-1 pt-2 text-[12px] text-a-soft">
            {chosen.length === 0 ? 'Questions from the whole subject.' : (
              <>
                {chosen.length} chosen.{' '}
                <button type="button" onClick={() => onChange([])} className="ml-2 font-semibold text-a-brand underline-offset-2 hover:underline">
                  Clear
                </button>
              </>
            )}
          </p>
        </div>
      )}
    </div>
  );
}
