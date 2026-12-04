import { ArrowRight, Award, Bot, ChevronDown, Eye, Flame, Hourglass, Target, Users, Zap } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router';

import { SUBJECT_LABEL, useArenaMe, useArenaTopics, useJoinQueue, type Subject } from '@/api/arena';
import { ApiError } from '@/api/client';
import { describeError } from '@/api/errors';
import { useGamification } from '@/api/gamification';

import { CupBanner } from './Cups';
import { Muted, Seg, SubjectIcon, Switch, TierPill } from './parts';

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

      <section aria-label={`${SUBJECT_LABEL[prefs.subject]} rating`}>
        <p className="flex items-center gap-1.5 text-[12px] font-semibold uppercase tracking-[0.1em] text-a-soft">
          <SubjectIcon subject={prefs.subject} size={14} /> {SUBJECT_LABEL[prefs.subject]} rating
        </p>
        <div className="mt-1 flex items-end gap-3">
          <span className="ar-num text-[72px] font-normal leading-[0.95] tracking-[-0.04em] text-a-ink">{rating.rating}</span>
          <span className="mb-3">
            <TierPill tier={rating.tier} />
          </span>
        </div>
        <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[14px] text-a-soft">
          <span>
            Rank <b className="ar-num font-semibold text-a-ink">{rating.rank ? `#${rating.rank}` : '—'}</b>
          </span>
          {xp && (
            <span>
              Level <b className="ar-num font-semibold text-a-ink">{xp.level}</b>
            </span>
          )}
          {xp && xp.streak.current > 0 && (
            <span className="inline-flex items-center gap-1 text-a-gold">
              <Flame size={14} aria-hidden="true" /> {xp.streak.current}-day streak
            </span>
          )}
          {m.player.teacher && <span className="text-a-gold">You play as a teacher</span>}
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
                <I size={19} strokeWidth={1.5} className="shrink-0 text-a-soft" aria-hidden="true" />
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

      <div className="mt-6 flex flex-col gap-2.5">
        <ActionRow to="/arena/rooms" icon={Users} title="Play a friend" sub="Create a room or join with a code" />
        <Link to="/arena/bots" className="ar-tile flex h-[68px] items-center gap-4 rounded-[8px] border border-a-line px-4">
          <Bot size={19} strokeWidth={1.5} className="text-a-soft" aria-hidden="true" />
          <span className="min-w-0 flex-1">
            <span className="block text-[15px] font-semibold text-a-ink">Play a bot</span>
            <span className="block text-[13px] text-a-soft">Pick an opponent, instant casual match</span>
          </span>
          <ArrowRight size={16} className="text-a-soft" aria-hidden="true" />
        </Link>
        <ActionRow to="/arena/cups" icon={Award} title="Cups" sub="Tournaments, live, round by round" />
        <ActionRow to="/arena/live" icon={Eye} title="Watch live duels" sub="Spectate matches in progress" />
      </div>

      <footer className="mt-7 flex items-center justify-between text-[12px] text-a-soft">
        <span className="inline-flex items-center gap-2">
          <span className="relative flex size-2">
            <span className="ar-ping absolute inline-flex size-full rounded-full bg-a-green" />
            <span className="relative inline-flex size-2 rounded-full bg-a-green" />
          </span>
          {m.online} online · {m.live} {m.live === 1 ? 'duel' : 'duels'} live
        </span>
        <span className="font-mono">
          {m.record.wins}W · {m.record.losses}L · {m.record.draws}D
        </span>
      </footer>
    </div>
  );
}

function ActionRow({ to, icon: I, title, sub }: { to: string; icon: typeof Bot; title: string; sub: string }) {
  return (
    <Link to={to} className="ar-tile flex h-[68px] items-center gap-4 rounded-[8px] border border-a-line px-4">
      <I size={19} strokeWidth={1.5} className="text-a-soft" aria-hidden="true" />
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-semibold text-a-ink">{title}</span>
        <span className="block text-[13px] text-a-soft">{sub}</span>
      </span>
      <ArrowRight size={16} className="text-a-soft" aria-hidden="true" />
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
                {chosen.length} chosen ·{' '}
                <button type="button" onClick={() => onChange([])} className="font-semibold text-a-ink underline-offset-2 hover:underline">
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
