import { ArrowRight, BarChart3, CircleCheck, CircleX, Target } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';

import { ShieldMark } from '@/components/brand/Logo';
import type { Score, Subject } from '@/lib/practice/types';

import { REF, SECTION_LABEL } from './format';

// The results page's top: the score first (the total of 1600, each section's
// of 800), then how many were right and wrong; the "Next step" card that
// sends the questions missed to the Training Hall; and the screen a finished
// test lands on, which also leads with the score.

export type SectionScore = { subject: Subject; score: Score | undefined };

const SUBJECT_COLOR: Record<Subject, string> = { english: 'var(--color-english)', math: 'var(--color-math)' };

/** A score as its number, or a dash while it isn't known. */
const value = (n: number | null | undefined) => (n == null ? '–' : n);

/** Where a score falls on its scale (200 to 800 a section, 400 to 1600 in all), as a bar. */
function ScaleBar({ score, min, max, color, className = '' }: { score: number | null | undefined; min: number; max: number; color: string; className?: string }) {
  const f = score == null ? 0 : Math.max(0, Math.min(1, (score - min) / (max - min)));
  return (
    <div aria-hidden="true" className={`h-2 overflow-hidden rounded-full ${className}`} style={{ background: `color-mix(in srgb, ${color} 16%, transparent)` }}>
      <div className="h-full rounded-full transition-[width] duration-700" style={{ width: `${f * 100}%`, background: color }} />
    </div>
  );
}

/** The score, first thing on the results page: the total (or the one section
 *  taken) large, each section beside it, then the right and wrong counts. */
export function ScoreHero({ total, sections, questions, correct }: { total: number | null; sections: SectionScore[]; questions: number; correct: number }) {
  const full = total != null;
  const main = full ? total : sections[0]?.score?.score;
  const label = full ? 'Total score' : `${SECTION_LABEL[sections[0]!.subject]} score`;
  return (
    <section aria-label={`${label}: ${main ?? 'not known'} of ${full ? 1600 : 800}`} className="relative overflow-hidden rounded-card border border-line bg-surface p-5 md:p-7">
      <ShieldMark size={180} className="pointer-events-none absolute -bottom-10 -right-6 text-primary opacity-[0.06]" />
      <div className={`relative grid gap-6 ${full ? 'md:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] md:items-center' : ''}`}>
        <div>
          <p className="text-[12px] font-bold uppercase tracking-[0.1em] text-ink-2">{label}</p>
          <p className="mt-1 flex items-baseline gap-2.5">
            <span className="text-[68px] font-extrabold leading-none tracking-[-0.045em] text-primary tabular md:text-[84px]">{value(main)}</span>
            <span className="text-[18px] font-bold text-ink-3 md:text-[20px]">of {full ? 1600 : 800}</span>
          </p>
          <ScaleBar score={main} min={full ? 400 : 200} max={full ? 1600 : 800} color="var(--color-primary)" className="mt-4 max-w-[360px]" />
          <p className="mt-4 flex flex-wrap items-center gap-2">
            <Count icon={CircleCheck} value={correct} word="right" color={REF.green} />
            <Count icon={CircleX} value={questions - correct} word="wrong or blank" color={REF.redText} />
            <span className="text-[13px] text-ink-3">of {questions} questions</span>
          </p>
        </div>
        {full && (
          <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
            {sections.map(({ subject, score }) => (
              <div key={subject} className="min-w-0 rounded-control border border-line bg-surface-2 p-3 sm:p-4" aria-label={`${SECTION_LABEL[subject]}: ${score?.score ?? 'not known'} of 800`}>
                <p className="truncate text-[13px] font-semibold text-ink-2">{SECTION_LABEL[subject]}</p>
                <p className="mt-1 flex items-baseline gap-1.5">
                  <span className="text-[32px] font-extrabold leading-none tracking-[-0.03em] text-ink tabular sm:text-[40px]">{value(score?.score)}</span>
                  <span className="text-[13px] font-bold text-ink-3 sm:text-[14px]">of 800</span>
                </p>
                <ScaleBar score={score?.score} min={200} max={800} color={SUBJECT_COLOR[subject]} className="mt-3" />
                {score && (
                  <p className="mt-2 text-[12px] font-medium text-ink-3 tabular">
                    {score.raw} of {score.questions} right
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

function Count({ icon: I, value: n, word, color }: { icon: typeof CircleCheck; value: number; word: string; color: string }) {
  return (
    <span className="inline-flex h-7 items-center gap-1.5 rounded-full border border-line bg-surface px-2.5 text-[12.5px] font-medium text-ink-2">
      <I size={14} strokeWidth={2.2} aria-hidden="true" style={{ color }} />
      <span className="font-extrabold tabular" style={{ color }}>
        {n}
      </span>
      {word}
    </span>
  );
}

export function ScoreHeroSkeleton() {
  return <div aria-hidden="true" className="shimmer h-[260px] rounded-card md:h-[220px]" />;
}

/** "200 / 800" or "Correct 1" in a small bordered chip, as over each results table. */
export function Chip({ children, label }: { children: ReactNode; label?: string }) {
  return (
    <span aria-label={label} className="inline-flex h-[34px] items-center gap-1 whitespace-nowrap rounded-[8px] border border-line bg-surface px-2.5 text-[14px] font-semibold text-ink tabular">
      {children}
    </span>
  );
}

/** The questions to try again: a purple card with the weakest skills and the way to the Training Hall. */
export function NextStep({ repair, skills, onLater }: { repair: number; skills: { skill: string; count: number }[]; onLater?: () => void }) {
  return (
    <section
      className="relative flex flex-col gap-3 overflow-hidden rounded-[14px] p-4 text-white shadow-[0_10px_30px_-12px_color-mix(in_srgb,var(--color-primary)_70%,transparent)] sm:flex-row sm:items-center sm:gap-5 sm:px-5"
      style={{ background: 'linear-gradient(120deg, var(--color-primary) 0%, var(--color-primary-deep) 100%)' }}
      aria-label="Next step">
      <div className="relative min-w-0 flex-1">
        <p className="flex items-center gap-1.5 text-[10.5px] font-bold uppercase tracking-[0.1em] text-white/80">
          <Target size={13} strokeWidth={2.2} aria-hidden="true" />
          Next step
        </p>
        <p className="mt-1.5 text-[17px] font-bold leading-6">
          <span className="text-[21px] font-extrabold tabular">{repair}</span> {repair === 1 ? 'question' : 'questions'} to try again
        </p>
        <p className="mt-1 text-[12.5px] font-medium leading-[18px] text-white/85">The same questions, one after another, like a test. This result stays as it is.</p>
        {skills.length > 0 && (
          <ul className="mt-2.5 flex flex-wrap gap-1.5" aria-label="Weakest skills">
            {skills.map((s) => (
              <li key={s.skill} className="inline-flex h-[22px] max-w-full items-center gap-1.5 rounded-full border border-white/35 bg-white/10 px-2.5 text-[11.5px] font-semibold">
                <span className="truncate">{s.skill}</span>
                <span className="font-bold tabular">{s.count}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="relative flex shrink-0 flex-col items-center gap-1.5">
        <Link to="/training-hall/drill" className="lift inline-flex h-10 items-center justify-center gap-1.5 rounded-full bg-white px-5 text-[14px] font-bold text-primary">
          Start practice
          <ArrowRight size={15} strokeWidth={2.2} aria-hidden="true" />
        </Link>
        {onLater && (
          <button type="button" onClick={onLater} className="h-7 rounded-full px-3 text-[12.5px] font-semibold text-white/85 hover:text-white">
            Later
          </button>
        )}
      </div>
    </section>
  );
}

const VERDICTS: [number, string][] = [
  [0.9, 'Outstanding'],
  [0.75, 'Great work'],
  [0.5, 'Solid progress'],
  [0, 'Room to grow'],
];

/** Where a finished test lands: the score, the verdict and the counts, the
 *  next step, and the way to the details. */
export function Completion({ name, total, correct, score, sections, repair, skills, onDetails, onLater, showNext }: { name: string; total: number; correct: number; score: number | null; sections: SectionScore[]; repair: number; skills: { skill: string; count: number }[]; onDetails: () => void; onLater: () => void; showNext: boolean }) {
  const share = total ? correct / total : 0;
  const verdict = VERDICTS.find(([at]) => share >= at)![1];
  const full = score != null;
  const main = full ? score : sections[0]?.score?.score;
  return (
    <div className="rise mx-auto flex w-full max-w-[640px] flex-col items-center pt-6 text-center md:pt-14">
      <p className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-ink-2">Test complete</p>
      <h1 className="mt-1 text-[15px] font-medium text-ink-2">{name}</h1>
      <p className="mt-3 flex items-baseline gap-2" aria-label={`Score ${main ?? 'not known'} of ${full ? 1600 : 800}`}>
        <span className="text-[76px] font-extrabold leading-none tracking-[-0.045em] text-primary tabular">{value(main)}</span>
        <span className="text-[20px] font-bold text-ink-3">of {full ? 1600 : 800}</span>
      </p>
      {full && (
        <p className="mt-3 flex flex-wrap justify-center gap-2">
          {sections.map(({ subject, score: s }) => (
            <span key={subject} className="inline-flex h-8 items-center gap-1.5 rounded-full border border-line bg-surface px-3 text-[13px] font-medium text-ink-2">
              {SECTION_LABEL[subject]}
              <b className="font-extrabold text-ink tabular">{value(s?.score)}</b>
            </span>
          ))}
        </p>
      )}
      <p className="mt-4 text-[15px] font-bold text-primary">{verdict}</p>
      <p className="mt-4 flex flex-wrap justify-center gap-2">
        <CountPill value={total} word="total" color="var(--color-ink)" />
        <CountPill value={correct} word="correct" color={REF.green} />
        <CountPill value={total - correct} word="incorrect" color={REF.redText} />
      </p>
      {showNext && repair > 0 && (
        <div className="mt-6 w-full text-left">
          <NextStep repair={repair} skills={skills} onLater={onLater} />
        </div>
      )}
      <div className="mt-4 flex flex-wrap justify-center gap-2.5">
        <button type="button" onClick={onDetails} className="inline-flex h-10 min-w-[150px] items-center justify-center gap-2 rounded-control border border-line-strong bg-surface px-4 text-[14px] font-semibold text-ink transition-colors duration-150 hover:bg-surface-2">
          <BarChart3 size={16} strokeWidth={2} aria-hidden="true" />
          View details
        </button>
        <Link to="/practice" className="inline-flex h-10 min-w-[150px] items-center justify-center rounded-control border border-line-strong bg-surface px-4 text-[14px] font-semibold text-ink transition-colors duration-150 hover:bg-surface-2">
          Back to mock tests
        </Link>
      </div>
    </div>
  );
}

function CountPill({ value, word, color }: { value: number; word: string; color: string }) {
  return (
    <span className="inline-flex h-7 items-center gap-1 rounded-full border border-line bg-surface px-3 text-[12px] font-medium text-ink-2">
      <span className="text-[13px] font-extrabold tabular" style={{ color }}>
        {value}
      </span>
      {word}
    </span>
  );
}
