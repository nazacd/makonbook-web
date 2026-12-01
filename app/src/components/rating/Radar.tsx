import { CRITERIA, points, type RatingScores } from '@/api/rating';

// The five things as a five-sided chart: one corner each, 0 at the centre
// and 10 at the edge. A picture of the shape; the numbers are beside it in
// the list, so nothing is said here alone.

const R = 74;
const CX = 140;
const CY = 96;
const corner = (i: number, r: number): [number, number] => {
  const a = -Math.PI / 2 + (i * 2 * Math.PI) / 5;
  return [CX + r * Math.cos(a), CY + r * Math.sin(a)];
};
const ring = (r: number) => CRITERIA.map((_, i) => corner(i, r).map((n) => n.toFixed(1)).join(',')).join(' ');

export function Radar({ scores, className = '' }: { scores: RatingScores; className?: string }) {
  const shape = CRITERIA.map((c, i) => corner(i, (R * Math.max(0, Math.min(10, scores[c.key]))) / 10).map((n) => n.toFixed(1)).join(',')).join(' ');
  return (
    <svg viewBox="0 0 280 196" className={className} role="img" aria-label={`The month by criterion: ${CRITERIA.map((c) => `${c.label} ${points(scores[c.key])}`).join(', ')}`}>
      {[0.25, 0.5, 0.75, 1].map((f) => (
        <polygon key={f} points={ring(R * f)} fill="none" stroke="var(--color-line)" strokeWidth="1" />
      ))}
      {CRITERIA.map((c, i) => {
        const [x, y] = corner(i, R);
        return <line key={c.key} x1={CX} y1={CY} x2={x} y2={y} stroke="var(--color-line)" strokeWidth="1" />;
      })}
      <polygon points={shape} fill="color-mix(in srgb, var(--color-primary) 22%, transparent)" stroke="var(--color-primary)" strokeWidth="2" strokeLinejoin="round" />
      {CRITERIA.map((c, i) => {
        const [x, y] = corner(i, (R * Math.max(0, Math.min(10, scores[c.key]))) / 10);
        const [lx, ly] = corner(i, R + 15);
        return (
          <g key={c.key}>
            <circle cx={x} cy={y} r="3" fill="var(--color-primary)" />
            <text x={lx} y={ly} textAnchor={Math.abs(lx - CX) < 4 ? 'middle' : lx > CX ? 'start' : 'end'} dominantBaseline="middle" fontSize="10.5" fontWeight="700" fill="var(--color-ink-2)" aria-hidden="true">
              {c.label}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
