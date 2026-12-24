import { ArrowDown, ArrowLeft, ArrowRight, Check, Flag as FlagIcon, Lock, RotateCcw, Target, Trophy } from 'lucide-react';
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router';

import { useGoals } from '@/api/learning';
import type { University } from '@/api/universities';
import { UniversityBadge } from '@/components/onboarding/Crest';

import { Flag } from './flags';
import { GOAL, GROUND, REGION_COLORS, initials, layout, pathBetween, segment, type MapCountry, type Place, type Region } from './journey';

// The journey map, shared by the roadmaps (`RoadmapMap`) and the Foundation
// course (`FoundationMap`): a dark night map scrolled bottom to top, the
// start, each country's stops (a university each, a unit of the course)
// along a glowing dotted path, a border wall with a gate into every next
// country, the goal at the top, the lessons done at the top and Continue at
// the bottom. Done stops are gold, the current one glows, later ones are
// locked; a country a free account can't enter has its gate closed. What a
// place looks like and does is the caller's (`renderPlace`).

export type ContinueTo = { university: string; logo: string | null; country: number; title: string; subtitle: string; to: string };

export function Journey<T>({
  title,
  tag,
  back,
  progress,
  total,
  chips,
  countries,
  currentKey,
  reachedKey,
  complete,
  next,
  renderPlace,
  goals: withGoals = true,
  footer,
}: {
  title: string;
  /** Beside the title on wider screens: the group's name. */
  tag?: string | null;
  back: { to: string; label: string };
  /** Lessons done of total; null (a teacher) shows the lessons only. */
  progress: { done: number; total: number } | null;
  total: number;
  /** Under the progress bar: the course's own notes ("Your class is on lesson 7"). */
  chips?: ReactNode;
  countries: MapCountry<T>[];
  /** The current stop's key: it glows, the map opens on it, and Continue goes back to it. */
  currentKey: string | null;
  /** Where the lit path ends: the current stop, else the last one done. */
  reachedKey: string | null;
  complete: boolean;
  next: ContinueTo | null;
  renderPlace: (p: Place<T>, current: boolean) => ReactNode;
  /** The student's goals at the top (the dream university, the target); a teacher has none. */
  goals?: boolean;
  /** Instead of Continue at the bottom: the caller's own bar (a teacher's group and its lesson flow). */
  footer?: ReactNode;
}) {
  const goals = useGoals(withGoals);
  const scroller = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [view, setView] = useState({ top: 0, height: 0 });

  // The canvas follows the panel's width.
  useLayoutEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setWidth(el.clientWidth));
    ro.observe(el);
    setWidth(el.clientWidth);
    return () => ro.disconnect();
  }, []);

  const { height, regions, places } = useMemo(() => layout(countries, Math.max(width, 320)), [countries, width]);
  const current = places.find((p) => p.key === currentKey) ?? null;
  const reached = places.find((p) => p.key === reachedKey) ?? null;

  // Open on the current stop (the start when nothing's begun).
  const opened = useRef(false);
  useLayoutEffect(() => {
    const el = scroller.current;
    if (!el || !width || opened.current) return;
    opened.current = true;
    el.scrollTop = (reached ? reached.y : height) - el.clientHeight * 0.6;
  }, [width, height, reached]);

  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const on = () => setView({ top: el.scrollTop, height: el.clientHeight });
    on();
    el.addEventListener('scroll', on, { passive: true });
    return () => el.removeEventListener('scroll', on);
  }, []);

  // The country in the middle of the view, for the header.
  const mid = view.top + view.height / 2;
  const here = regions.find((g) => mid >= g.top && mid < g.bottom) ?? (mid >= (regions[0]?.bottom ?? 0) ? regions[0] : regions[regions.length - 1]);
  const currentVisible = current ? current.y > view.top + 40 && current.y < view.top + view.height - 120 : true;
  const pct = progress && progress.total ? Math.round((100 * progress.done) / progress.total) : 0;
  const target = goals.data?.target_total ?? null;
  const toCurrent = () => scroller.current?.scrollTo({ top: (current?.y ?? height) - (scroller.current?.clientHeight ?? 0) * 0.6, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });

  return (
    <div className="relative -mx-4 -mt-4 overflow-hidden bg-[#0d1b33] md:mx-0 md:mt-0 md:rounded-panel">
      {/* Header */}
      <div className="absolute inset-x-0 top-0 z-20 bg-gradient-to-b from-black/55 to-transparent px-3 pb-6 pt-3 md:px-5">
        <div className="flex items-center gap-3">
          <Link to={back.to} aria-label={back.label} className="flex size-9 shrink-0 items-center justify-center rounded-full text-white/90 hover:bg-white/10">
            <ArrowLeft size={19} />
          </Link>
          <Flag code={here?.code ?? null} size={30} />
          <div className="min-w-0">
            <h1 className="truncate text-[16px] font-bold leading-5 text-white">
              {title}
              {tag && <span className="ml-2 hidden rounded-full bg-white/15 px-2 py-0.5 align-middle text-[11px] font-semibold text-white/85 sm:inline">{tag}</span>}
            </h1>
            <p className="truncate text-[12.5px] text-white/70">{here?.name ?? ''}</p>
          </div>
          <span className="ml-auto shrink-0 text-[12.5px] font-semibold text-white/80">{progress ? `${progress.done}/${progress.total} lessons` : `${total} lessons`}</span>
        </div>
        {progress && (
          <div className="mt-3 h-1 overflow-hidden rounded-full bg-white/15" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Journey progress">
            <div className="h-full rounded-full bg-[#f6c343]" style={{ width: `${pct}%` }} />
          </div>
        )}
        {chips && <div className="mt-2.5 flex flex-wrap gap-1.5">{chips}</div>}
      </div>

      <div ref={scroller} data-journey className="no-scrollbar relative h-[calc(100dvh-129px-env(safe-area-inset-bottom))] overflow-y-auto overscroll-contain md:h-[calc(100dvh-16px)]" tabIndex={-1}>
        {width > 0 && (
          <div className="relative" style={{ height }}>
            {/* Countries, each its own colour, with its name faint and huge */}
            {regions.map((g) => (
              <RegionBand key={g.country} g={g} first={g.country === 0} />
            ))}
            <Goal top={0} target={target} dream={goals.data?.university ?? null} title={title} done={complete} />
            <Ground top={height - GROUND} name={regions[0]?.name ?? ''} code={regions[0]?.code ?? null} />

            {/* The path */}
            <svg className="pointer-events-none absolute inset-0" width={width} height={height} aria-hidden="true">
              <defs>
                <filter id="glow" x="-50%" y="-50%" width="200%" height="200%">
                  <feGaussianBlur stdDeviation="4" result="b" />
                  <feMerge>
                    <feMergeNode in="b" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
              </defs>
              {/* From the start to the first stop */}
              {places[0] && <path d={segment({ x: places[0].x, y: height - 30 }, places[0])} fill="none" stroke="#7dd3fc" strokeOpacity={0.85} strokeWidth={4} filter="url(#glow)" />}
              {places.slice(1).map((p, k) => {
                const a = places[k]!;
                const lit = reached != null && p.seq <= reached.seq;
                const d = pathBetween(a, p, regions, width);
                return (
                  <g key={p.key}>
                    <path d={d} fill="none" stroke={lit ? '#f6c343' : 'rgba(255,255,255,0.14)'} strokeWidth={lit ? 10 : 9} strokeLinecap="round" strokeLinejoin="round" filter={lit ? 'url(#glow)' : undefined} />
                    <path d={d} fill="none" stroke={lit ? '#fff7d6' : 'rgba(255,255,255,0.55)'} strokeWidth={3} strokeDasharray="2 9" strokeLinecap="round" />
                  </g>
                );
              })}
              {places.length > 0 && <path d={segment(places[places.length - 1]!, { x: width / 2, y: GOAL * 0.55 })} fill="none" stroke="rgba(246,195,67,0.35)" strokeWidth={3} strokeDasharray="2 9" strokeLinecap="round" />}
            </svg>

            {places.map((p) => (
              <div key={p.key} className="contents">
                {renderPlace(p, p === current)}
              </div>
            ))}
          </div>
        )}
      </div>

      {footer && !next && <div className="absolute inset-x-0 bottom-3 z-20 flex flex-col items-center gap-2 px-3">{footer}</div>}
      {/* Continue, and back to the current stop */}
      {next && (
        <div className="absolute inset-x-0 bottom-3 z-20 flex flex-col items-center gap-2 px-3">
          {current && !currentVisible && (
            <button type="button" onClick={toCurrent} className="flex items-center gap-1.5 self-end rounded-full border border-[#f6c343]/50 bg-black/70 px-3 py-1.5 text-[12.5px] font-bold text-[#f6c343] backdrop-blur md:mr-2">
              <ArrowDown size={14} aria-hidden="true" /> Current stop
            </button>
          )}
          <div className="flex w-full max-w-[460px] items-center gap-3 rounded-[18px] border border-white/10 bg-[#0b1426]/90 p-2.5 pl-3 shadow-2xl backdrop-blur">
            <Medallion name={next.university} size={42} state="open" country={next.country} logo={next.logo} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[14.5px] font-bold text-white">{next.title}</p>
              <p className="truncate text-[12px] text-white/65">{next.subtitle}</p>
            </div>
            <Link to={next.to} className="lift flex h-10 shrink-0 items-center gap-1.5 rounded-full bg-[#f6c343] px-4 text-[14px] font-bold text-[#1a1300] hover:bg-[#ffd25e]">
              Continue <ArrowRight size={15} aria-hidden="true" />
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}

/** A small note in the map's header, white on the night. */
export function MapChip({ icon, children }: { icon?: ReactNode; children: ReactNode }) {
  return (
    <span className="inline-flex max-w-full items-center gap-1.5 rounded-full bg-white/12 px-2.5 py-1 text-[12px] font-semibold text-white/90 backdrop-blur">
      {icon}
      <span className="truncate">{children}</span>
    </span>
  );
}

function RegionBand({ g, first }: { g: Region; first: boolean }) {
  const color = REGION_COLORS[g.country % REGION_COLORS.length]!;
  return (
    <div className="absolute inset-x-0" style={{ top: g.top, height: g.bottom - g.top, background: `linear-gradient(180deg, ${color} 0%, ${shade(color)} 100%)` }}>
      {/* A faint grid, like a map */}
      <div className="absolute inset-0 opacity-[0.07]" style={{ backgroundImage: 'linear-gradient(rgba(255,255,255,.6) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.6) 1px, transparent 1px)', backgroundSize: '44px 44px' }} />
      <p className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 select-none text-center text-[clamp(44px,11vw,120px)] font-black uppercase leading-none tracking-[-0.02em] text-white/[0.05]" aria-hidden="true">
        {g.name}
      </p>
      {!first && <Wall g={g} />}
    </div>
  );
}

/** The border into this country: a castle wall with a gate and the country's name. */
function Wall({ g }: { g: Region }) {
  return (
    <div className="absolute inset-x-0 bottom-0 h-[150px]" aria-label={`Border: ${g.name}${g.locked ? ' (locked)' : ''}`} role="img">
      <div className="absolute inset-x-0 bottom-0 h-[84px] bg-[#a9aec3]" style={{ backgroundImage: 'linear-gradient(rgba(0,0,0,.12) 2px, transparent 2px), linear-gradient(90deg, rgba(0,0,0,.12) 2px, transparent 2px)', backgroundSize: '38px 21px' }} />
      {/* Battlements */}
      <div className="absolute inset-x-0 bottom-[84px] h-[18px]" style={{ background: 'repeating-linear-gradient(90deg, #b9bed2 0 26px, transparent 26px 44px)' }} />
      {/* Towers with flags */}
      {['left-2 md:left-4', 'right-2 md:right-4'].map((side) => (
        <div key={side} className={`absolute bottom-0 ${side} w-[46px]`}>
          <div className="absolute -top-[46px] left-1/2 h-[46px] w-0.5 bg-white/70" />
          <div className="absolute -top-[46px] left-1/2 ml-0.5 overflow-hidden rounded-[2px]">
            <Flag code={g.code} size={20} className="!rounded-[2px] !ring-0" />
          </div>
          <div className="h-[140px] rounded-t-[4px] bg-[#8d93ab]" style={{ backgroundImage: 'linear-gradient(rgba(0,0,0,.14) 2px, transparent 2px)', backgroundSize: '100% 21px' }}>
            <div className="mx-auto mt-6 h-5 w-2 rounded-full bg-black/45" />
          </div>
        </div>
      ))}
      {/* The gate */}
      <div className={`absolute bottom-0 left-1/2 flex h-[70px] w-[64px] -translate-x-1/2 items-center justify-center rounded-t-full border-4 border-[#7b8199] ${g.locked ? 'bg-[#3a2a1a]' : 'bg-[#6b4423]'}`}>
        {g.locked && <Lock size={20} className="text-[#f6c343]" aria-hidden="true" />}
      </div>
      <div className="absolute bottom-[118px] left-1/2 flex -translate-x-1/2 items-center gap-2 rounded-full border border-white/25 bg-[#0b1426]/85 py-1.5 pl-1.5 pr-3.5 shadow-lg backdrop-blur">
        <Flag code={g.code} size={22} />
        <span className="whitespace-nowrap text-[13.5px] font-bold text-white">{g.name}</span>
        {g.locked && <Lock size={13} className="text-[#f6c343]" aria-label="locked" />}
      </div>
    </div>
  );
}

function Ground({ top, name, code }: { top: number; name: string; code: string | null }) {
  return (
    <div className="absolute inset-x-0" style={{ top, height: GROUND }}>
      <svg className="absolute inset-x-0 bottom-0" width="100%" height="110" viewBox="0 0 400 110" preserveAspectRatio="none" aria-hidden="true">
        <path d="M0 40 C 80 10, 150 50, 220 30 S 340 10, 400 32 L 400 110 L 0 110 Z" fill="#7a4e2a" />
        <path d="M0 62 C 90 38, 170 70, 250 52 S 360 40, 400 56 L 400 110 L 0 110 Z" fill="#5f3b1f" />
      </svg>
      <div className="absolute bottom-9 left-1/2 flex -translate-x-1/2 items-center gap-2 rounded-full border border-white/25 bg-[#0b1426]/85 py-1.5 pl-1.5 pr-3.5 backdrop-blur">
        <Flag code={code} size={22} />
        <span className="whitespace-nowrap text-[13px] font-bold text-white">Start: {name}</span>
      </div>
    </div>
  );
}

/** The top of the journey: the dream university when there is one (its logo in the gold medallion), else the score goal. */
function Goal({ top, target, dream, title, done }: { top: number; target: number | null; dream: University | null; title: string; done: boolean }) {
  if (dream)
    return (
      <div className="absolute inset-x-0 flex flex-col items-center justify-end bg-gradient-to-b from-[#3a2a07] to-transparent" style={{ top, height: GOAL }}>
        <Link to="/dream" className="mb-6 flex flex-col items-center" aria-label={`Your dream university: ${dream.name}`}>
          <UniversityBadge id={dream.id} name={dream.name} logo={dream.logo_url} size={86} ring="medal" />
          <p className="mt-2.5 text-[11px] font-bold uppercase tracking-[0.14em] text-[#f6c343]">{done ? 'Journey complete' : 'Your dream'}</p>
          <p className="max-w-[280px] text-center text-[15px] font-bold leading-5 text-white">{dream.name}</p>
          {target && <p className="mt-0.5 text-[12.5px] font-semibold text-white/70">{target} on the SAT</p>}
        </Link>
      </div>
    );
  return (
    <div className="absolute inset-x-0 flex flex-col items-center justify-end bg-gradient-to-b from-[#3a2a07] to-transparent" style={{ top, height: GOAL }}>
      <div className="mb-6 flex flex-col items-center">
        <span className={`flex size-[86px] items-center justify-center rounded-full border-4 border-[#ffe08a] bg-gradient-to-br from-[#ffd85e] to-[#c8901a] text-[#3a2600] shadow-[0_0_40px_rgba(246,195,67,0.55)] ${done ? '' : 'opacity-90'}`}>
          {done ? <FlagIcon size={34} aria-hidden="true" /> : <Target size={36} aria-hidden="true" />}
        </span>
        <p className="mt-2.5 text-[11px] font-bold uppercase tracking-[0.14em] text-[#f6c343]">{done ? 'Journey complete' : 'Your goal'}</p>
        <p className="text-[15px] font-bold text-white">{target ? `${target} on the SAT` : title}</p>
      </div>
    </div>
  );
}

export type NodeState = 'done' | 'open' | 'locked';

/**
 * A stop on the path: the university's medallion with the stop's number, a
 * tick when done or a lock, and the unit's title and university under it.
 * `badge` is one more small mark at the bottom right (the Foundation
 * course's checkpoint).
 */
export function StopNode({ x, y, number, title, university, logo, state, country, current, label, badge, onOpen }: { x: number; y: number; number: number; title: string; university: string; logo: string | null; state: NodeState; country: number; current: boolean; label: string; badge?: ReactNode; onOpen: () => void }) {
  return (
    <button type="button" onClick={onOpen} className="group absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center outline-offset-4" style={{ left: x, top: y }} aria-label={label}>
      <span className="relative">
        {current && <span className="absolute -inset-2 animate-ping rounded-full bg-[#f6c343]/25 motion-reduce:animate-none" aria-hidden="true" />}
        <Medallion name={university} size={74} state={state} country={country} current={current} logo={logo} />
        <span className={`absolute -bottom-0.5 -left-0.5 flex size-6 items-center justify-center rounded-full border-2 border-[#0d1b33] text-[11px] font-bold ${state === 'locked' ? 'bg-[#4b5468] text-white/80' : 'bg-[#f6c343] text-[#1a1300]'}`}>{number}</span>
        {state === 'done' && (
          <span className="absolute -right-0.5 -top-0.5 flex size-6 items-center justify-center rounded-full border-2 border-[#0d1b33] bg-[#22c55e] text-white">
            <Check size={13} strokeWidth={3} aria-hidden="true" />
          </span>
        )}
        {state === 'locked' && (
          <span className="absolute -right-0.5 -top-0.5 flex size-6 items-center justify-center rounded-full border-2 border-[#0d1b33] bg-[#4b5468] text-white/85">
            <Lock size={11} aria-hidden="true" />
          </span>
        )}
        {badge}
      </span>
      <span className={`mt-2 w-max max-w-[170px] rounded-[10px] border px-3 py-1.5 text-center shadow-lg backdrop-blur transition-colors ${state === 'locked' ? 'border-white/10 bg-[#0b1426]/70' : 'border-white/15 bg-[#0b1426]/90 group-hover:border-[#f6c343]/60'}`}>
        <span className={`block text-[13px] font-bold leading-4 ${state === 'locked' ? 'text-white/60' : 'text-white'}`}>{title}</span>
        <span className={`mt-0.5 block text-[11px] leading-[14px] ${state === 'locked' ? 'text-white/40' : 'text-white/70'}`}>{university}</span>
      </span>
    </button>
  );
}

/**
 * A test on the path (the Foundation course's month test): a gold trophy
 * shield, smaller than a stop, with its name and where it stands under it.
 */
export function TestNode({ x, y, title, detail, state, label, onOpen }: { x: number; y: number; title: string; detail: string; state: NodeState; label: string; onOpen: () => void }) {
  return (
    <button type="button" onClick={onOpen} className="group absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center outline-offset-4" style={{ left: x, top: y }} aria-label={label}>
      <span className="relative">
        <span
          className={`flex size-[54px] rotate-45 items-center justify-center rounded-[14px] border-[3px] ${state === 'locked' ? 'border-[#5b6478] bg-[radial-gradient(circle_at_35%_30%,#6b7489,#3c4456)] text-white/60' : 'border-[#ffe08a] bg-[radial-gradient(circle_at_35%_30%,#ffd85e,#c8901a)] text-[#3a2600]'} ${state === 'done' ? 'shadow-[0_0_22px_rgba(246,195,67,0.6)]' : ''}`}
          aria-hidden="true">
          <Trophy size={24} className="-rotate-45" />
        </span>
        {state === 'done' && (
          <span className="absolute -right-2 -top-2 flex size-6 items-center justify-center rounded-full border-2 border-[#0d1b33] bg-[#22c55e] text-white">
            <Check size={13} strokeWidth={3} aria-hidden="true" />
          </span>
        )}
        {state === 'locked' && (
          <span className="absolute -right-2 -top-2 flex size-6 items-center justify-center rounded-full border-2 border-[#0d1b33] bg-[#4b5468] text-white/85">
            <Lock size={11} aria-hidden="true" />
          </span>
        )}
      </span>
      <span className={`mt-3 w-max max-w-[170px] rounded-[10px] border px-3 py-1.5 text-center shadow-lg backdrop-blur transition-colors ${state === 'locked' ? 'border-[#f6c343]/15 bg-[#0b1426]/70' : 'border-[#f6c343]/40 bg-[#1f1803]/90 group-hover:border-[#f6c343]/80'}`}>
        <span className={`block text-[13px] font-bold leading-4 ${state === 'locked' ? 'text-[#f6c343]/60' : 'text-[#f6c343]'}`}>{title}</span>
        <span className={`mt-0.5 block text-[11px] leading-[14px] ${state === 'locked' ? 'text-white/40' : 'text-white/75'}`}>{detail}</span>
      </span>
    </button>
  );
}

/**
 * An extra stop on the path (spec 42.5): a revision stop a teacher added
 * after a lesson, smaller than a university stop, a teal coin with the
 * review arrow, its name and where it stands under it. The current one
 * glows like the current stop.
 */
export function ExtraNode({ x, y, title, detail, state, current, label, onOpen }: { x: number; y: number; title: string; detail: string; state: NodeState; current: boolean; label: string; onOpen: () => void }) {
  const ring = state === 'done' ? '#f6c343' : state === 'open' ? '#ffffff' : '#5b6478';
  return (
    <button type="button" onClick={onOpen} className="group absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center outline-offset-4" style={{ left: x, top: y }} aria-label={label}>
      <span className="relative">
        {current && <span className="absolute -inset-2 animate-ping rounded-full bg-[#5eead4]/25 motion-reduce:animate-none" aria-hidden="true" />}
        <span
          className={`flex size-[46px] items-center justify-center rounded-full ${state === 'locked' ? 'bg-[radial-gradient(circle_at_35%_30%,#6b7489,#3c4456)] text-white/60' : 'bg-[radial-gradient(circle_at_35%_30%,#5eead4,#0f766e)] text-white'}`}
          style={{ boxShadow: `0 0 0 3px ${ring}${current ? ', 0 0 24px rgba(94,234,212,0.7)' : state === 'done' ? ', 0 0 16px rgba(246,195,67,0.45)' : ''}` }}
          aria-hidden="true">
          <RotateCcw size={20} strokeWidth={2.6} />
        </span>
        {state === 'done' && (
          <span className="absolute -right-1.5 -top-1.5 flex size-5 items-center justify-center rounded-full border-2 border-[#0d1b33] bg-[#22c55e] text-white" aria-hidden="true">
            <Check size={11} strokeWidth={3} />
          </span>
        )}
        {state === 'locked' && (
          <span className="absolute -right-1.5 -top-1.5 flex size-5 items-center justify-center rounded-full border-2 border-[#0d1b33] bg-[#4b5468] text-white/85" aria-hidden="true">
            <Lock size={10} />
          </span>
        )}
      </span>
      <span className={`mt-2 w-max max-w-[170px] rounded-[10px] border px-2.5 py-1 text-center shadow-lg backdrop-blur transition-colors ${state === 'locked' ? 'border-[#5eead4]/15 bg-[#0b1426]/70' : 'border-[#5eead4]/40 bg-[#062a2a]/90 group-hover:border-[#5eead4]/80'}`}>
        <span className={`block text-[12.5px] font-bold leading-4 ${state === 'locked' ? 'text-[#5eead4]/60' : 'text-[#5eead4]'}`}>{title}</span>
        <span className={`mt-0.5 block text-[11px] leading-[14px] ${state === 'locked' ? 'text-white/40' : 'text-white/75'}`}>{detail}</span>
      </span>
    </button>
  );
}

const MEDAL = ['#2b5ea7', '#5b3fb8', '#9b2f5f', '#1f7a6e', '#8a6d1a', '#3f7a2e'];

/**
 * A university's medallion: its logo on a white coin (used with the
 * universities' permission; the files live on the server, never in the
 * repo), or its letters when there's no logo.
 */
export function Medallion({ name, size, state, country, current = false, logo = null }: { name: string; size: number; state: NodeState; country: number; current?: boolean; logo?: string | null }) {
  const letters = initials(name);
  const base = MEDAL[country % MEDAL.length]!;
  const ring = state === 'done' ? '#f6c343' : state === 'open' ? '#ffffff' : '#5b6478';
  const glow = `0 0 0 ${Math.max(3, size / 18)}px ${ring}${current ? ', 0 0 28px rgba(246,195,67,0.7)' : state === 'done' ? ', 0 0 18px rgba(246,195,67,0.45)' : ''}`;
  if (logo)
    return (
      <span className="relative flex items-center justify-center overflow-hidden rounded-full bg-white" style={{ width: size, height: size, boxShadow: glow }} aria-hidden="true">
        <img src={logo} alt="" draggable={false} className={`h-[78%] w-[78%] object-contain ${state === 'locked' ? 'opacity-55 grayscale' : ''}`} />
      </span>
    );
  return (
    <span
      className="relative flex items-center justify-center rounded-full font-black tracking-[-0.02em]"
      style={{
        width: size,
        height: size,
        background: state === 'locked' ? 'radial-gradient(circle at 35% 30%, #6b7489, #3c4456)' : `radial-gradient(circle at 35% 30%, ${lighten(base)}, ${base})`,
        boxShadow: glow,
        color: state === 'locked' ? 'rgba(255,255,255,0.55)' : '#ffffff',
        fontSize: size * (letters.length > 3 ? 0.24 : 0.3),
      }}
      aria-hidden="true">
      <span className="absolute inset-[9%] rounded-full border border-dashed border-white/35" />
      {letters}
    </span>
  );
}

function shade(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  const f = (v: number) => Math.max(0, Math.round(v * 0.72));
  return `rgb(${f(n >> 16)}, ${f((n >> 8) & 255)}, ${f(n & 255)})`;
}
function lighten(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  const f = (v: number) => Math.min(255, Math.round(v + (255 - v) * 0.35));
  return `rgb(${f(n >> 16)}, ${f((n >> 8) & 255)}, ${f(n & 255)})`;
}
