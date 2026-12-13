import { Flower2, Leaf, type LucideIcon, Snowflake, Sun } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';

import { Particles, recipe } from '@/components/season/particles';
import { SEASON_META, type Season, useReducedMotion, useSeason, useSeasonFx } from '@/lib/season';

// The grades page's hero (spec 35 and 40): the season's picture of a cap on
// answer sheets (public/grades/hero-<season>.webp, made with Higgsfield),
// drifting slowly, with the season's own particles falling or floating over
// it, and the figures that matter most in glass on the left.

const ICON: Record<Season, LucideIcon> = { winter: Snowflake, spring: Flower2, summer: Sun, autumn: Leaf };

/** Counts up to a figure once it is known; at once for reduced motion. */
export function useCountUp(target: number, ms = 900): number {
  const reduce = useReducedMotion();
  const [shown, setShown] = useState(0);
  const from = useRef(0);
  useEffect(() => {
    if (reduce) return;
    const start = performance.now();
    const a = from.current;
    let raf = 0;
    const step = (t: number) => {
      const k = Math.min(1, (t - start) / ms);
      const x = a + (target - a) * (1 - (1 - k) ** 3);
      from.current = x;
      setShown(x);
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target, ms, reduce]);
  return reduce ? target : shown;
}

/** The season's particles on the hero's own canvas, running only while it is on screen. */
function HeroParticles({ season }: { season: Season }) {
  const { holiday } = useSeason();
  const canvas = useRef<HTMLCanvasElement>(null);
  const holidayKey = holiday?.key ?? null;
  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    const p = new Particles({ back: el, front: null, dense: true });
    // The picture is night-dark in both themes: the dark mix (white snow, fireflies).
    p.setRecipe(recipe(season, holiday, true));
    let seen = true;
    const sync = () => p.setRunning(seen && !document.hidden);
    const io = new IntersectionObserver(([e]) => {
      seen = !!e?.isIntersecting;
      sync();
    });
    io.observe(el);
    document.addEventListener('visibilitychange', sync);
    sync();
    return () => {
      io.disconnect();
      document.removeEventListener('visibilitychange', sync);
      p.destroy();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the holiday object changes with its key
  }, [season, holidayKey]);
  return <canvas ref={canvas} className="gr-particles -z-10" aria-hidden="true" />;
}

export type HeroFigure = { value: ReactNode; label: string; sub?: string };

export function GradesHero({ year, line, figures }: { year: string | null; line: string; figures: HeroFigure[] }) {
  const { season } = useSeason();
  const [fx] = useSeasonFx();
  const reduce = useReducedMotion();
  const I = ICON[season];
  return (
    <section className="gr-hero mb-snowrim relative min-h-[330px] overflow-hidden rounded-[22px] text-white shadow-[0_18px_40px_-24px_rgba(40,8,110,.75)] sm:min-h-[272px]">
      <img src={`/grades/hero-${season}.webp`} alt="" className="absolute inset-0 -z-10 size-full object-cover object-[90%_center] sm:object-right" />
      <div className="gr-veil absolute inset-0 -z-10" aria-hidden="true" />
      {fx && !reduce && <HeroParticles season={season} />}
      <div className="flex min-h-[inherit] flex-col justify-end gap-3.5 p-5 sm:max-w-[64%] sm:justify-center sm:p-8">
        <p className="t-micro inline-flex items-center gap-1.5 text-white/75">
          <I size={13} aria-hidden="true" />
          {SEASON_META[season].label}
          {year ? `, school year ${year}` : ''}
        </p>
        <div>
          <h1 className="text-[34px] font-semibold leading-[1.05] tracking-[-0.03em] md:text-[40px]">Grades</h1>
          <p className="t-subhead mt-1.5 max-w-[440px] text-white/80">{line}</p>
        </div>
        {figures.length > 0 && (
          <ul className="mt-1 grid grid-cols-3 gap-2 sm:flex sm:flex-wrap sm:gap-2.5">
            {figures.map((f) => (
              <li key={f.label} className="gr-glass min-w-0 rounded-[14px] px-3 py-2.5 sm:min-w-[112px] sm:px-4">
                <p className="t-number truncate text-[22px] leading-none sm:text-[26px]">{f.value}</p>
                <p className="t-caption mt-1.5 truncate font-semibold text-white/85">{f.label}</p>
                {f.sub && <p className="t-caption truncate text-white/60">{f.sub}</p>}
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
