import { History, Lock, RotateCcw } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';

import { Skeleton } from '@/components/States';
import { formatDay } from '@/components/practice/results/format';
import type { LocalAttempt, Run } from '@/lib/practice/local';
import type { CatalogTest } from '@/lib/practice/types';

import type { ModuleRow } from './modules';

// A mock test as a card: a cover picture, the day's name over it with one
// line under it, a chip saying where the student stands, and the action.
// Every mock test is the same full Digital SAT, so a card doesn't list
// modules or counts: a test in progress shows how far it is as a bar along
// the cover's foot, a finished one its score. The covers (public/covers,
// SATMAKON's own, made with Higgsfield) rotate by the test's code, so a test
// keeps its picture. A test not open yet is the same card, greyed.

const testPath = (code: string) => `/practice/test/${encodeURIComponent(code)}`;

const PRIMARY = 'lift flex h-10 flex-1 items-center justify-center gap-2 rounded-control bg-primary px-4 text-[14px] font-bold text-on-primary hover:bg-primary-hover';
const OUTLINE = 'flex h-10 flex-1 items-center justify-center gap-2 rounded-control border border-line bg-surface px-4 text-[14px] font-bold text-ink transition-colors duration-150 hover:border-accent hover:text-accent';
const ICON_BUTTON = 'flex size-10 shrink-0 items-center justify-center rounded-control border border-line text-ink-2 transition-colors duration-150 hover:border-accent hover:text-accent';

const COVERS = 8;
/** The test's cover, the same one every time. */
export function coverOf(code: string): string {
  let h = 0;
  for (const c of code) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return `/covers/test-${(h % COVERS) + 1}.webp`;
}

type Chip = { text: ReactNode; tone: 'new' | 'due' | 'run' | 'done' | 'locked' };
const CHIP: Record<Chip['tone'], string> = {
  new: 'bg-white/95 text-primary',
  due: 'bg-[#b02440] text-white',
  run: 'bg-primary text-white',
  done: 'bg-[#15803d] text-white',
  locked: 'bg-black/55 text-white backdrop-blur-sm',
};

function Card({ code, name, line, chip, figure, progress, locked = false, index, children }: {
  code: string;
  name: string;
  line: ReactNode;
  chip: Chip;
  figure?: ReactNode;
  progress?: number;
  locked?: boolean;
  index: number;
  children: ReactNode;
}) {
  return (
    <article id={`test-${code}`} aria-label={name} className="rise group flex scroll-mt-24 flex-col overflow-hidden rounded-card border border-line bg-surface" style={{ animationDelay: `${Math.min(index, 8) * 40}ms` }}>
      <div className={`relative aspect-[16/9] overflow-hidden bg-primary-deep ${locked ? 'grayscale-[.85]' : ''}`}>
        <img src={coverOf(code)} alt="" aria-hidden="true" loading="lazy" className="absolute inset-0 size-full object-cover transition-transform duration-500 group-hover:scale-[1.03]" />
        <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/10 to-transparent" />
        <span className={`absolute left-3 top-3 inline-flex h-6 items-center gap-1 rounded-full px-2.5 text-[12px] font-bold ${CHIP[chip.tone]}`}>{chip.text}</span>
        <div className="absolute inset-x-4 bottom-3.5 flex items-end justify-between gap-3 text-white">
          <div className="min-w-0">
            <h2 className="truncate text-[22px] font-extrabold leading-7 tracking-[-0.02em]">{name}</h2>
            <p className="truncate text-[13px] font-medium text-white/80">{line}</p>
          </div>
          {figure}
        </div>
        {progress != null && (
          <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-1 bg-white/25">
            <div className="h-full bg-white transition-[width] duration-500" style={{ width: `${Math.max(0, Math.min(1, progress)) * 100}%` }} />
          </div>
        )}
      </div>
      <div className="flex items-center gap-2 p-3">{children}</div>
    </article>
  );
}

export function NewTestCard({ test, name, index, due }: { test: CatalogTest; name: string; rows?: ModuleRow[]; index: number; due?: string | null }) {
  return (
    <Card code={test.code} name={name} index={index} line={formatDay(test.published_at)} chip={due ? { text: `Due ${formatDay(due)}`, tone: 'due' } : { text: 'New', tone: 'new' }}>
      <Link to={testPath(test.code)} className={PRIMARY} aria-label={`Start ${name}`}>
        Start
      </Link>
    </Card>
  );
}

export function RunTestCard({ code, name, run, rows, index, onDiscard, due }: { code: string; name: string; run: Run; rows: ModuleRow[]; published: string | null; questions: number; index: number; onDiscard: () => void; due?: string | null }) {
  const total = rows.reduce((n, r) => n + r.questions, 0);
  const done = rows.reduce((n, r) => n + (r.status === 'finished' ? r.questions : r.done), 0);
  const at = Math.max(0, rows.findIndex((r) => r.status === 'running')) + 1;
  return (
    <Card
      code={code}
      name={name}
      index={index}
      line={`Started ${formatDay(run.startedAt)}`}
      chip={due ? { text: `Due ${formatDay(due)}`, tone: 'due' } : { text: 'In progress', tone: 'run' }}
      figure={rows.length > 0 && <span className="shrink-0 text-right text-[13px] font-semibold text-white/90">Module {at} of {rows.length}</span>}
      progress={total ? done / total : 0}>
      <Link to={`/practice/run/${encodeURIComponent(code)}`} className={PRIMARY} aria-label={`Continue ${name}`}>
        Continue
      </Link>
      <button type="button" onClick={onDiscard} aria-label={`Discard your progress in ${name}`} title="Discard progress" className={ICON_BUTTON}>
        <RotateCcw size={15} strokeWidth={2} aria-hidden="true" />
      </button>
    </Card>
  );
}

export function PassedTestCard({ code, name, latest, attempts, index }: { code: string; name: string; latest: LocalAttempt; attempts: number; rows?: ModuleRow[]; index: number }) {
  const full = latest.total != null;
  const only = latest.sections[0]!;
  const score = full ? latest.total : latest.scores[only]?.score;
  return (
    <Card
      code={code}
      name={name}
      index={index}
      line={`Taken ${formatDay(latest.finished_at)}${attempts > 1 ? `, ${attempts} tries` : ''}`}
      chip={{ text: 'Done', tone: 'done' }}
      figure={
        <span className="shrink-0 text-right leading-none">
          <span className="block text-[30px] font-extrabold tracking-[-0.03em] tabular">{score ?? '—'}</span>
          <span className="text-[12px] font-semibold text-white/75">of {full ? 1600 : 800}</span>
        </span>
      }>
      <Link to={`/practice/result/${latest.id}`} className={PRIMARY} aria-label={`See the results of ${name}`}>
        See results
      </Link>
      <Link to={testPath(code)} className={OUTLINE} aria-label={`Retake ${name}`}>
        Retake
      </Link>
      <Link to={`/practice/history/${encodeURIComponent(code)}`} aria-label={`History of ${name}, ${attempts} ${attempts === 1 ? 'attempt' : 'attempts'}`} title="History" className={ICON_BUTTON}>
        <History size={15} strokeWidth={2} aria-hidden="true" />
      </Link>
    </Card>
  );
}

export function LockedTestCard({ test, name, index }: { test: CatalogTest; name: string; index: number }) {
  const students = !!test.enrolled_only;
  const checked = test.questions ? Math.min(1, test.approved / test.questions) : 0;
  return (
    <Card
      code={test.code}
      name={name}
      index={index}
      locked
      line={students ? 'For SATMAKON students' : `${test.approved} of ${test.questions} questions checked`}
      chip={{ text: <><Lock size={11} strokeWidth={2.5} aria-hidden="true" /> Locked</>, tone: 'locked' }}
      progress={students ? undefined : checked}>
      <span className="flex h-10 flex-1 items-center justify-center gap-2 rounded-control bg-surface-2 text-[14px] font-bold text-ink-2">
        {students ? 'Enrol at SATMAKON to open it' : 'Opens once every question is checked'}
      </span>
    </Card>
  );
}

export function TestCardSkeleton() {
  return (
    <div className="flex flex-col overflow-hidden rounded-card border border-line bg-surface" aria-hidden="true">
      <div className="shimmer aspect-[16/9]" />
      <div className="p-3">
        <Skeleton height={40} radius={12} />
      </div>
    </div>
  );
}


/** A solid pill: white 12px/600 on a status colour. */
export function SolidPill({ color, children }: { color: string; children: ReactNode }) {
  return (
    <span className="inline-flex h-[21px] w-fit shrink-0 items-center rounded-full px-2.5 text-[12px] font-semibold text-white" style={{ background: color }}>
      {children}
    </span>
  );
}

/** A thin bar in a colour on a 20 % track of it. */
export function ToneBar({ value, color, className = '' }: { value: number; color: string; className?: string }) {
  return (
    <div className={`h-1.5 overflow-hidden rounded-full ${className}`} style={{ background: `color-mix(in srgb, ${color} 20%, transparent)` }} aria-hidden="true">
      <div className="h-full rounded-full transition-[width] duration-500" style={{ width: `${Math.max(0, Math.min(1, value)) * 100}%`, background: color }} />
    </div>
  );
}

/** The modules, each a compact row: its section and number, its count, its
 *  bar in the status colour, its minutes or status. A full test's four rows fit
 *  without scrolling; more than four scroll, and then the panel takes focus so
 *  the keyboard can scroll it. */
