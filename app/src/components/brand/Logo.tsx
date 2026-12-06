import { useId } from 'react';

import { isFestive, useSeason } from '@/lib/season';
import { SHIELD_INNER, SHIELD_LETTERS, SHIELD_LOWER, SHIELD_RING, SHIELD_VIEWBOX } from './shield';

/** The shield alone, in the current text colour. */
export function ShieldMark({ size = 32, className = '', title }: { size?: number; className?: string; title?: string }) {
  const clip = useId();
  return (
    <svg viewBox={SHIELD_VIEWBOX} height={size} width={(size * 1669) / 2000} className={className} role={title ? 'img' : undefined} aria-label={title} aria-hidden={title ? undefined : true}>
      <defs>
        <clipPath id={clip}>
          <path d={SHIELD_INNER} />
        </clipPath>
      </defs>
      <g fill="currentColor">
        <path fillRule="evenodd" d={SHIELD_RING} />
        <path fillRule="evenodd" d={SHIELD_LETTERS} />
        <path fillRule="evenodd" clipPath={`url(#${clip})`} d={SHIELD_LOWER} />
      </g>
    </svg>
  );
}

export const BRAND = 'SATMAKON';
export const TAGLINE = 'Your road to 1600';

/** The shield as the season dresses it (frozen in ice with snow and icicles,
 *  blossom, sun, chinar leaves):
 *  pictures made from the logo itself (public/brand), deep purple by day and
 *  the brighter purple at night. Each is the shield with a fifth of its height
 *  around it for the decoration, so the shield sits exactly where the plain one
 *  would and keeps its size whatever the season. */
export function SeasonShield({ size = 34 }: { size?: number }) {
  const state = useSeason();
  const { season } = state;
  const pad = size * 0.2;
  const style = { height: size + 2 * pad, margin: -pad, maxWidth: 'none' } as const;
  return (
    <span className="relative flex" style={{ width: (size * 1669) / 2000, height: size }}>
      <img src={`/brand/shield-${season}-light.webp`} alt="" aria-hidden="true" style={style} className="theme-light-only pointer-events-none" />
      <img src={`/brand/shield-${season}-dark.webp`} alt="" aria-hidden="true" style={style} className="theme-dark-only pointer-events-none" />
      {/* The festive weeks: a hat on the shield's corner (made with Higgsfield, public/brand/hat.webp). */}
      {isFestive(state) && (
        <img
          src="/brand/hat.webp"
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute max-w-none drop-shadow-[0_1px_1.5px_rgba(20,10,40,.35)]"
          style={{ width: size * 0.84, left: -size * 0.12, top: -size * 0.3, transform: 'rotate(-20deg)' }}
        />
      )}
    </span>
  );
}

/** The shield, the name and the tagline, as at the top of the sidebar. */
export function Wordmark({ compact = false }: { compact?: boolean }) {
  return (
    <span className="flex items-center gap-2.5 text-primary">
      <SeasonShield size={compact ? 30 : 34} />
      {!compact && (
        <span className="flex flex-col leading-none">
          <span className="text-[21px] font-extrabold tracking-[-0.03em]">{BRAND}</span>
          <span className="mt-1 text-[9.5px] font-bold tracking-[0.02em] text-ink-2">{TAGLINE}</span>
        </span>
      )}
    </span>
  );
}
