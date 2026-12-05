import { BookOpen, Sigma } from 'lucide-react';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

import type { ArenaBot, ArenaCard, ArenaMatch, ArenaSeat, Subject } from '@/api/arena';
import { serverNow, type StreamState } from '@/lib/arena/stream';

// The Arena's small parts, in its own look (styles.css, ".arena").

/** The stream's state, for the pages that say "Connection problem". */
export const StreamContext = createContext<StreamState>('connecting');
export const useStreamState = () => useContext(StreamContext);

const THEME_KEY = 'mb.arena.theme';
export type ArenaTheme = 'dark' | 'light';

/** The Arena's own theme, dark unless this device chose light. */
export function useArenaTheme(): [ArenaTheme, (t: ArenaTheme) => void] {
  const [theme, set] = useState<ArenaTheme>(() => {
    try {
      return localStorage.getItem(THEME_KEY) === 'light' ? 'light' : 'dark';
    } catch {
      return 'dark';
    }
  });
  const save = (t: ArenaTheme) => {
    set(t);
    try {
      localStorage.setItem(THEME_KEY, t);
    } catch {
      // Not kept: dark next time.
    }
  };
  return [theme, save];
}

function initials(name: string): string {
  const words = name.replace(/^@/, '').split(/[\s._-]+/).filter(Boolean);
  return ((words[0]?.[0] ?? '?') + (words[1]?.[0] ?? '')).toUpperCase();
}

/** A square avatar: the photo, else initials (a bot's too: its tag beside the name says what it is, once). */
export function ArenaAvatar({ player, bot, size = 32, ring }: { player?: ArenaCard | null; bot?: ArenaBot | null; size?: number; ring?: 'green' | null }) {
  const style = { width: size, height: size, borderRadius: Math.max(4, Math.round(size * 0.19)) };
  const ringClass = ring === 'green' ? 'outline outline-1 outline-offset-1 outline-a-green' : '';
  if (player?.photo_url) return <img src={player.photo_url} alt="" style={style} className={`shrink-0 object-cover ${ringClass}`} />;
  const name = player?.name ?? bot?.name;
  return (
    <span aria-hidden="true" style={{ ...style, fontSize: size * 0.4 }} className={`flex shrink-0 items-center justify-center bg-a-brand-pale font-semibold text-a-brand ${ringClass}`}>
      {name ? initials(name) : '?'}
    </span>
  );
}

/** A match's settings in words: "Math Blitz, best of 3, 4 topics". */
export function settingsText(r: { subject: Subject; format: string; questions?: number; seconds?: number; best_of: number; topics?: string[] }): string {
  const subject = r.subject === 'math' ? 'Math' : 'English';
  const what = r.format === 'custom' ? `${subject}, ${r.questions} questions of ${r.seconds} s` : `${subject} ${r.format[0]!.toUpperCase()}${r.format.slice(1)}`;
  return [what, r.best_of === 3 && 'best of 3', r.topics?.length && `${r.topics.length} ${r.topics.length === 1 ? 'topic' : 'topics'}`].filter(Boolean).join(', ');
}

/** A match's kind in words, or null when nothing needs saying: a match
 *  against a bot says so by the tag beside the bot's name, nowhere else. */
export function kindLabel(kind: ArenaMatch['kind']): string | null {
  return { ranked: 'Ranked', casual: 'Casual', bot: null, friendly: 'Friendly', cup: 'Cup' }[kind];
}

// Pictures --------------------------------------------------------------------

/** The Arena's own pictures and loops (public/arena), made for it in its night
 *  palette: dark, with SATMAKON purple light. They stay dark in the light
 *  theme too, as framed cards with white type over them. */
export const ART = {
  lobby: { image: '/arena/lobby.webp', video: '/arena/lobby' },
  cups: { image: '/arena/cups.webp', video: '/arena/cups' },
  live: { image: '/arena/live.webp' },
  rooms: { image: '/arena/rooms.webp' },
  bots: { image: '/arena/bots.webp' },
  ranks: { image: '/arena/ranks.webp' },
  friends: { image: '/arena/friends.webp' },
  chat: { image: '/arena/chat.webp' },
  win: { image: '/arena/win.webp', video: '/arena/win' },
  again: { image: '/arena/again.webp' },
} as const;
type Art = { image: string; video?: string };

/** Whether the reader asked for less motion (then loops stay still). */
export function useReducedMotion(): boolean {
  const [reduced, set] = useState(() => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
  useEffect(() => {
    const q = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (!q) return;
    const on = () => set(q.matches);
    q.addEventListener('change', on);
    return () => q.removeEventListener('change', on);
  }, []);
  return reduced;
}

/** A picture, or its silent loop (webm, else mp4) with the picture until it plays. */
export function ArtMedia({ art, className = '', position = 'right' }: { art: Art; className?: string; position?: 'right' | 'center' }) {
  const still = useReducedMotion();
  const pos = position === 'right' ? 'object-[75%_50%]' : 'object-center';
  if (!art.video || still) return <img src={art.image} alt="" aria-hidden="true" className={`object-cover ${pos} ${className}`} />;
  return (
    <video autoPlay muted loop playsInline poster={art.image} aria-hidden="true" tabIndex={-1} className={`object-cover ${pos} ${className}`}>
      <source src={`${art.video}.webm`} type="video/webm" />
      <source src={`${art.video}.mp4`} type="video/mp4" />
    </video>
  );
}

/** A page's head as a picture card: the art behind, the title and a line over
 *  its dark left side, and whatever else goes there. */
export function ArtBanner({ art, title, sub, children, className = '' }: { art: Art; title?: ReactNode; sub?: ReactNode; children?: ReactNode; className?: string }) {
  return (
    <section className={`relative isolate overflow-hidden rounded-[10px] bg-[#120c1d] text-white shadow-[0_18px_40px_-24px_var(--color-a-brand-glow)] ${className}`}>
      <ArtMedia art={art} className="absolute inset-0 -z-10 size-full" />
      <div aria-hidden="true" className="absolute inset-0 -z-10 bg-gradient-to-r from-[#0d0816]/90 via-[#0d0816]/55 to-transparent" />
      <div className="flex min-h-[150px] flex-col justify-end p-5 sm:min-h-[176px] sm:p-6">
        {title && <h1 className="font-serif text-[34px] font-normal leading-[40px] tracking-[-0.02em]">{title}</h1>}
        {sub && <p className="mt-1 max-w-[34ch] text-[14px] text-white/75">{sub}</p>}
        {children}
      </div>
    </section>
  );
}

/** A tier's emblem. */
export function TierEmblem({ tier, size = 24, className = '' }: { tier: string; size?: number; className?: string }) {
  const known = ['bronze', 'silver', 'gold', 'platinum', 'diamond', 'master'].includes(tier) ? tier : 'silver';
  return <img src={`/arena/tiers/${known}.webp`} alt="" aria-hidden="true" width={size} height={size} className={`shrink-0 ${className}`} style={{ width: size, height: size }} />;
}

/** A line of facts, side by side with a gap between them (no separators). */
export function Facts({ items, className = '' }: { items: (ReactNode | null | false | undefined)[]; className?: string }) {
  const shown = items.filter((x) => x != null && x !== false && x !== '');
  return (
    <span className={`inline-flex flex-wrap items-center gap-x-3 gap-y-0.5 ${className}`}>
      {shown.map((x, i) => (
        <span key={i} className="inline-flex items-center gap-1">
          {x}
        </span>
      ))}
    </span>
  );
}

/** "Teacher", wherever a teacher shows. */
export function TeacherBadge({ small = false }: { small?: boolean }) {
  return (
    <span className={`inline-flex shrink-0 items-center rounded-[4px] bg-a-gold-pale font-bold uppercase tracking-[0.06em] text-a-gold ${small ? 'px-1 text-[9px] leading-[15px]' : 'px-1.5 text-[10px] leading-[18px]'}`}>
      Teacher
    </span>
  );
}

export function BotBadge({ small = false }: { small?: boolean }) {
  return (
    <span className={`inline-flex shrink-0 items-center rounded-[4px] bg-a-surface2 font-bold uppercase tracking-[0.06em] text-a-soft ${small ? 'px-1 text-[9px] leading-[15px]' : 'px-1.5 text-[10px] leading-[18px]'}`}>
      Bot
    </span>
  );
}

/** A seat's name with its badge. */
export function seatName(s: Pick<ArenaSeat, 'player' | 'bot'>): string {
  return s.player?.name ?? s.bot?.name ?? 'A former player';
}

export function NameLine({ player, bot, className = '', small = false }: { player?: ArenaCard | null; bot?: ArenaBot | null; className?: string; small?: boolean }) {
  return (
    <span className={`inline-flex min-w-0 items-center gap-1.5 ${className}`}>
      <span className="truncate">{player?.name ?? bot?.name ?? 'A former player'}</span>
      {player?.teacher && <TeacherBadge small={small} />}
      {bot && <BotBadge small={small} />}
    </span>
  );
}

const TIER_TONE: Record<string, string> = {
  bronze: 'bg-a-red-pale text-a-red',
  silver: 'bg-a-surface2 text-a-soft',
  gold: 'bg-a-gold-pale text-a-gold',
  platinum: 'bg-a-blue-pale text-a-blue',
  diamond: 'bg-a-brand-pale text-a-brand',
  master: 'bg-a-green-pale text-a-green',
};

/** A tier: its emblem and its name. */
export function TierPill({ tier, emblem = 18 }: { tier: string; emblem?: number }) {
  return (
    <span className={`inline-flex items-center gap-1 rounded-[4px] py-0.5 pr-2 ${emblem > 0 ? 'pl-1' : 'pl-2'} text-[11px] font-bold uppercase leading-[18px] tracking-[0.08em] ${TIER_TONE[tier] ?? TIER_TONE.silver}`}>
      {emblem > 0 && <TierEmblem tier={tier} size={emblem} />}
      {tier}
    </span>
  );
}

export function SubjectIcon({ subject, size = 16 }: { subject: Subject; size?: number }) {
  const I = subject === 'math' ? Sigma : BookOpen;
  return <I size={size} strokeWidth={1.75} aria-hidden="true" />;
}

/** Square segments: the chosen one in SATMAKON purple. */
export function Seg<T extends string | number>({ value, options, onChange, label, size = 'md', className = '' }: { value: T; options: { value: T; label: ReactNode }[]; onChange: (v: T) => void; label: string; size?: 'md' | 'sm'; className?: string }) {
  return (
    <div role="radiogroup" aria-label={label} className={`flex overflow-hidden border border-a-line ${size === 'md' ? 'h-10 rounded-[6px]' : 'h-8 rounded-[6px]'} ${className}`}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button
            key={String(o.value)}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(o.value)}
            className={`flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap px-3 font-semibold transition-colors ${size === 'md' ? 'text-[14px]' : 'text-[13px]'} ${on ? 'bg-a-brand-fill text-white' : 'text-a-soft hover:bg-a-surface2 hover:text-a-ink'}`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

/** An on/off switch, with its label beside it. */
export function Switch({ on, onChange, label, children }: { on: boolean; onChange: (v: boolean) => void; label: string; children?: ReactNode }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)} className="inline-flex items-center gap-2 text-[14px] font-semibold text-a-ink">
      <span className={`relative h-[18px] w-8 rounded-full transition-colors ${on ? 'bg-a-brand-fill' : 'bg-a-line'}`}>
        <span className={`absolute left-[2px] top-[2px] size-[14px] rounded-full transition-[translate] ${on ? 'translate-x-[14px] bg-white' : 'translate-x-0 bg-a-canvas'}`} />
      </span>
      {children}
    </button>
  );
}

/** Time left until an instant on the server's clock, in ms, ticking. */
export function useTimeLeft(endsAt: string | null | undefined): number {
  const target = endsAt ? Date.parse(endsAt) : NaN;
  const [now, setNow] = useState(() => serverNow());
  useEffect(() => {
    const t = setInterval(() => setNow(serverNow()), 100);
    return () => clearInterval(t);
  }, []);
  return Number.isFinite(target) ? Math.max(0, target - now) : 0;
}

/** Time since an instant on this computer's clock, in s, ticking. */
export function useElapsed(since: string | null | undefined): number {
  const start = since ? Date.parse(since) : NaN;
  const [now, setNow] = useState(() => serverNow());
  useEffect(() => {
    const t = setInterval(() => setNow(serverNow()), 500);
    return () => clearInterval(t);
  }, []);
  return Number.isFinite(start) ? Math.max(0, Math.floor((now - start) / 1000)) : 0;
}

export const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
export const pad2 = (s: number) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

/** The duel's clock: a ring that empties, the seconds inside. */
export function ClockRing({ leftMs, totalMs, size = 56 }: { leftMs: number; totalMs: number; size?: number }) {
  const r = size / 2 - 3;
  const c = 2 * Math.PI * r;
  const f = totalMs > 0 ? Math.max(0, Math.min(1, leftMs / totalMs)) : 0;
  const secs = Math.ceil(leftMs / 1000);
  const urgent = leftMs <= 5000 && leftMs > 0;
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }} role="timer" aria-label={`${secs} seconds left`}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--color-a-line)" strokeWidth={2.5} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={urgent ? 'var(--color-a-red)' : 'var(--color-a-brand)'} strokeWidth={2.5} strokeDasharray={c} strokeDashoffset={c * (1 - f)} strokeLinecap="round" style={{ transition: 'stroke-dashoffset .1s linear' }} />
      </svg>
      <span className={`absolute inset-0 flex items-center justify-center font-mono text-[15px] font-semibold tabular-nums ${urgent ? 'text-a-red' : 'text-a-ink'}`}>{secs}</span>
    </div>
  );
}

/** A little line of muted text, for loading and empty states. */
export function Muted({ children }: { children: ReactNode }) {
  return <p className="py-10 text-center text-[14px] text-a-soft">{children}</p>;
}

export function SerifTitle({ children, sub }: { children: ReactNode; sub?: ReactNode }) {
  return (
    <header className="mb-6">
      <h1 className="font-serif text-[34px] font-normal leading-[40px] tracking-[-0.02em] text-a-ink">{children}</h1>
      {sub && <p className="mt-1 text-[14px] text-a-soft">{sub}</p>}
    </header>
  );
}
