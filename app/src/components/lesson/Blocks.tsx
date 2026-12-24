import { Check, ChevronsDown, Lightbulb, ListOrdered, Maximize2, PencilLine, X } from 'lucide-react';
import { createContext, use, useState, type ReactNode } from 'react';

import { describeError } from '@/api/errors';
import { checkTry, isMarkerDown, useReveal, type Block, type ExampleLine, type FoundationItem, type LessonDetail, type SolutionLine, type TryResult } from '@/api/foundation';
import { Spinner } from '@/components/Button';
import { Pill } from '@/components/ui';
import { useDialog } from '@/lib/dialog';
import { inlineOnly } from '@/lib/lesson/tex';

import { AnswerInput, blankParts, fieldsOf, filled, isSelfItem, MarkNote } from './AnswerInput';
import { Chain, Paras, Rich } from './Math';

// The blocks of a lesson's step (the curriculum's docs/lesson-format.md):
// text, list, rule, figure, example, try and mistake. A block of a type this
// app doesn't know draws nothing, so new content never needs a release. The
// same blocks serve the student's reader (examples line by line, "your turn"
// help asked for one item at a time) and the teacher's view (everything open).

type LessonCtx = { d: LessonDetail; lessonId: string; teacher: boolean };

const Ctx = createContext<LessonCtx | null>(null);

export function LessonProvider({ value, children }: { value: LessonCtx; children: ReactNode }) {
  return <Ctx value={value}>{children}</Ctx>;
}

export function useLessonCtx(): LessonCtx {
  const ctx = use(Ctx);
  if (!ctx) throw new Error('useLessonCtx outside LessonProvider');
  return ctx;
}

/** A step's blocks in order; figures that follow each other stand side by side on wide screens. */
export function Blocks({ blocks }: { blocks: Block[] }) {
  const out: ReactNode[] = [];
  let row: Extract<Block, { type: 'figure' }>[] = [];
  const flush = (k: number) => {
    if (row.length > 1)
      out.push(
        <div key={`row-${k}`} className="grid gap-3 sm:grid-cols-2">
          {row.map((f, i) => (
            <FigureBlock key={i} b={f} />
          ))}
        </div>,
      );
    else if (row.length === 1) out.push(<FigureBlock key={`fig-${k}`} b={row[0]!} />);
    row = [];
  };
  blocks.forEach((b, i) => {
    if (b.type === 'figure') return void row.push(b);
    flush(i);
    out.push(<BlockView key={i} b={b} />);
  });
  flush(blocks.length);
  return <div className="flex flex-col gap-4">{out}</div>;
}

function BlockView({ b }: { b: Block }) {
  switch (b.type) {
    case 'text':
      return <Paras body={b.body} className="lx" />;
    case 'list':
      return <ListBlock b={b} />;
    case 'rule':
      return <RuleBlock b={b} />;
    case 'figure':
      return <FigureBlock b={b} />;
    case 'example':
      return <ExampleBlock b={b} />;
    case 'try':
      return <TryBlock b={b} />;
    case 'mistake':
      return <MistakeBlock b={b} />;
    default:
      return null;
  }
}

function ListBlock({ b }: { b: Extract<Block, { type: 'list' }> }) {
  return (
    <div className="lx">
      {b.title && (
        <p className="mb-2 font-bold text-ink">
          <Rich text={b.title} />
        </p>
      )}
      {b.style === 'steps' ? (
        <ol className="flex flex-col gap-2">
          {b.items.map((x, i) => (
            <li key={i} className="flex items-baseline gap-2.5">
              <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-accent-tint text-[12.5px] font-extrabold text-accent">{i + 1}</span>
              <span className="min-w-0">
                <Rich text={x} />
              </span>
            </li>
          ))}
        </ol>
      ) : (
        <ul className="flex flex-col gap-1.5">
          {b.items.map((x, i) => (
            <li key={i} className="flex items-baseline gap-2.5">
              <span className="relative top-[-2px] size-1.5 shrink-0 rounded-full bg-primary" aria-hidden="true" />
              <span className="min-w-0">
                <Rich text={x} />
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function RuleBlock({ b }: { b: Extract<Block, { type: 'rule' }> }) {
  return (
    <aside className="lx rounded-card border-l-4 border-primary bg-accent-tint px-4 py-3.5 md:px-5">
      <p className="t-micro text-accent">Rule</p>
      <h4 className="t-title3 mt-0.5 text-ink">
        <Rich text={b.title} />
      </h4>
      {b.formula && <Paras body={[b.formula]} className="lx-formula mt-1.5" />}
      <Paras body={b.body} className="mt-1.5" />
    </aside>
  );
}

const svgUrl = (svg: string) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;

/** An SVG figure: shown as an image (a data URL), never inserted as markup; a white card in both themes; a press shows it larger. */
export function SvgFigure({ svg, alt, className = '' }: { svg: string | undefined; alt: string; className?: string }) {
  const [open, setOpen] = useState(false);
  if (!svg) return <p className="t-footnote text-ink-3">[{alt || 'Figure'}]</p>;
  const src = svgUrl(svg);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} aria-label={`${alt || 'Figure'}. Shows it larger`} className={`group relative block w-full rounded-control border border-line bg-white p-3 ${className}`}>
        <img src={src} alt={alt} className="mx-auto block h-auto max-h-[380px] w-full max-w-[440px] object-contain" />
        <span className="absolute right-2 top-2 flex size-7 items-center justify-center rounded-full bg-black/45 text-white opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100" aria-hidden="true">
          <Maximize2 size={14} />
        </span>
      </button>
      {open && <Lightbox src={src} alt={alt} onClose={() => setOpen(false)} />}
    </>
  );
}

function Lightbox({ src, alt, onClose }: { src: string; alt: string; onClose: () => void }) {
  const dialog = useDialog<HTMLDivElement>(onClose);
  return (
    <div ref={dialog} tabIndex={-1} role="dialog" aria-modal="true" aria-label={alt || 'Figure'} className="fade fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 outline-none backdrop-blur-[6px]" onClick={onClose}>
      <img src={src} alt={alt} className="pop max-h-full w-full max-w-[900px] rounded-card bg-white object-contain p-4" />
      <button type="button" onClick={onClose} aria-label="Close" className="absolute right-4 top-4 flex size-10 items-center justify-center rounded-full bg-surface text-ink">
        <X size={19} />
      </button>
    </div>
  );
}

function FigureBlock({ b }: { b: Extract<Block, { type: 'figure' }> }) {
  const { d } = useLessonCtx();
  return (
    <figure className="flex min-w-0 flex-col gap-2">
      <SvgFigure svg={d.figures[b.src]} alt={b.alt} />
      {b.caption && (
        <figcaption className="t-subhead px-1 text-ink-2">
          <Rich text={b.caption} />
        </figcaption>
      )}
    </figure>
  );
}

/** Where an exercise is in the books: "Book 2, page 12, exercise 7". */
function useSource(it: FoundationItem | undefined): string {
  const { d } = useLessonCtx();
  if (!it) return '';
  const book = d.sets[it.set]?.book;
  return `${book ? `${book}, ` : ''}page ${it.page}, exercise ${it.number}`;
}

/** An exercise as printed: its set's instruction, then the problem (words, maths, figure). */
export function Task({ id, compact = false }: { id: string; compact?: boolean }) {
  const { d } = useLessonCtx();
  const it = d.items[id];
  if (!it) return null;
  const set = d.sets[it.set];
  return (
    <div className={`lx min-w-0 ${compact ? '' : 'rounded-control bg-surface-2 px-4 py-3'}`}>
      {set && !compact && (
        <p className="t-subhead text-ink-2">
          <Rich text={set.instruction} />
        </p>
      )}
      <Problem it={it} />
    </div>
  );
}

/** An exercise's words, maths and figure. Outside a lesson (a practice run), pass the figures it came with. */
export function Problem({ it, figures }: { it: FoundationItem; figures?: Record<string, string> }) {
  const ctx = use(Ctx);
  const figs = figures ?? ctx?.d.figures ?? {};
  return (
    <div className="lx-problem min-w-0">
      {it.text && (
        <p>
          <Rich text={it.text} />
        </p>
      )}
      {it.problem && (
        <p className="text-[1.06em]">
          <Rich text={it.problem} big />
        </p>
      )}
      {it.figure && <SvgFigure svg={figs[it.figure]} alt="The exercise's figure" className="mt-2 max-w-[460px]" />}
      {it.choices && it.choices.length > 0 && (
        <ol className="mt-2.5 flex flex-col gap-1.5" aria-label="Choices">
          {it.choices.map((c) => (
            <li key={c.letter} className="flex items-baseline gap-2.5">
              <span className="flex size-7 shrink-0 items-center justify-center rounded-full border-[1.5px] border-line-strong text-[13px] font-bold text-ink">{c.letter}</span>
              <span className="min-w-0">
                <Rich text={c.text} />
                {c.figure && <SvgFigure svg={figs[c.figure]} alt={`Choice ${c.letter}'s figure`} className="mt-1 max-w-[300px]" />}
              </span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

/** A worked line's or a mistake's maths: one formula in pieces, or text. */
function MathLine({ src }: { src: string }) {
  const tex = inlineOnly(src);
  return tex != null ? (
    <Chain tex={tex} />
  ) : (
    <span className="lx block">
      <Rich text={src} />
    </span>
  );
}

/** The answer of an exercise: the book's (or the corrected one), or its figure. */
export function AnswerOf({ answer, corrected, figure, teacher = false }: { answer: string | undefined; corrected?: string; figure?: string | null; teacher?: boolean }) {
  const shown = corrected || answer;
  return (
    <div className="lx min-w-0">
      {shown ? <Rich text={shown} big /> : null}
      {figure && <SvgFigure svg={figure} alt="The answer's figure" className="mt-1.5 max-w-[420px]" />}
      {teacher && corrected && answer && (
        <p className="t-footnote mt-1 text-ink-2">
          The book says <Rich text={answer} />, which is wrong.
        </p>
      )}
    </div>
  );
}

export function AnswerBox({ children, label = 'Answer' }: { children: ReactNode; label?: string }) {
  return (
    <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 rounded-control bg-good-tint px-4 py-2.5">
      <span className="t-micro flex items-center gap-1 text-good">
        <Check size={13} strokeWidth={3} aria-hidden="true" /> {label}
      </span>
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

export function Card({ tone, tag, source, children }: { tone: 'info' | 'watch' | 'bad'; tag: string; source?: ReactNode; children: ReactNode }) {
  const border = { info: 'border-info/35', watch: 'border-watch/40', bad: 'border-bad/35' }[tone];
  const head = { info: 'bg-info-tint', watch: 'bg-watch-tint', bad: 'bg-bad-tint' }[tone];
  return (
    <article className={`overflow-hidden rounded-card border-[1.5px] bg-surface ${border}`}>
      <header className={`flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2.5 ${head}`}>
        <Pill tone={tone} className="!bg-surface">
          {tag}
        </Pill>
        {source}
      </header>
      <div className="flex flex-col gap-3 p-4">{children}</div>
    </article>
  );
}

/** Worked lines: numbered; a side calculation set apart; a label where a part of a two-part exercise starts. */
export function Lines({ lines, shown, numbered = true }: { lines: Partial<ExampleLine | SolutionLine>[]; shown: number; numbered?: boolean }) {
  const parts = lines.some((l) => ((l as ExampleLine).part ?? 1) > 1);
  return (
    <ol className="flex flex-col gap-3" aria-live="polite">
      {lines.slice(0, shown).map((l, i) => {
        const line = l as ExampleLine;
        const part = line.part ?? 1;
        const startsPart = parts && (i === 0 || ((lines[i - 1] as ExampleLine).part ?? 1) !== part);
        return (
          <li key={i} className="flex flex-col gap-1.5">
            {startsPart && <p className="t-micro text-accent">Part {part}</p>}
            <div className={`relative ${numbered ? 'pl-9' : ''} ${line.side ? 'rounded-control border border-dashed border-line-strong bg-surface-2 px-3 py-2' : ''}`}>
              {numbered && <span className={`absolute top-0 flex size-6 items-center justify-center rounded-full bg-info-tint text-[12.5px] font-extrabold text-info ${line.side ? 'left-3 top-2' : 'left-0'}`}>{i + 1}</span>}
              {line.side && <p className="t-micro mb-0.5 text-ink-3">On the side</p>}
              {line.do && (
                <p className="t-subhead font-semibold text-ink">
                  <Rich text={line.do} />
                </p>
              )}
              {l.math && (
                <div className="my-0.5 text-[1.04em]">
                  <MathLine src={l.math} />
                </div>
              )}
              {l.why && (
                <p className="t-subhead text-ink-2">
                  <Rich text={l.why} />
                </p>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

function ExampleBlock({ b }: { b: Extract<Block, { type: 'example' }> }) {
  const { d, teacher } = useLessonCtx();
  const it = d.items[b.item];
  const source = useSource(it);
  const [shown, setShown] = useState(teacher ? b.lines.length : Math.min(1, b.lines.length));
  if (!it) return null;
  const all = teacher || shown >= b.lines.length;
  return (
    <Card tone="info" tag="Worked example" source={<span className="t-footnote text-ink-2">{source}</span>}>
      <Task id={b.item} />
      <Lines lines={b.lines} shown={teacher ? b.lines.length : shown} />
      {!all ? (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 print:hidden">
          <button type="button" onClick={() => setShown((n) => n + 1)} className="lift inline-flex h-10 items-center gap-2 rounded-full bg-primary px-4 text-[14px] font-bold text-on-primary hover:bg-primary-hover">
            <ListOrdered size={16} aria-hidden="true" /> Next line
          </button>
          <button type="button" onClick={() => setShown(b.lines.length)} className="t-subhead inline-flex items-center gap-1 font-bold text-accent hover:underline">
            <ChevronsDown size={15} aria-hidden="true" /> Show all
          </button>
          <span className="t-footnote text-ink-3">
            {shown} of {b.lines.length} lines
          </span>
        </div>
      ) : (
        <>
          <AnswerBox>
            <AnswerOf answer={it.answer} corrected={it.answer_corrected} figure={it.answer_figure ? d.figures[it.answer_figure] : null} teacher={teacher} />
          </AnswerBox>
          {b.check && (
            <div className="lx flex flex-wrap items-baseline gap-x-3 gap-y-1 rounded-control bg-surface-2 px-4 py-2.5">
              <span className="t-micro text-ink-2">Check</span>
              <span className="min-w-0 flex-1 text-[15px]">
                <Rich text={b.check} />
              </span>
            </div>
          )}
        </>
      )}
    </Card>
  );
}

function TryBlock({ b }: { b: Extract<Block, { type: 'try' }> }) {
  const { teacher } = useLessonCtx();
  return (
    <Card tone="watch" tag="Your turn" source={<span className="t-footnote text-ink-2">{teacher ? 'Hints and solutions as the students see them.' : 'Do these yourself. Open the hint only if you are stuck.'}</span>}>
      <div className="flex flex-col divide-y divide-line">
        {b.items.map((x, i) => (
          <TryItem key={x.item} id={x.item} first={i === 0} />
        ))}
      </div>
      {!teacher && (
        <p className="t-footnote flex items-center gap-2 text-ink-3 print:hidden">
          <PencilLine size={14} className="shrink-0" aria-hidden="true" /> Work on paper, then type your answer and press Check. Nothing here counts: try as many times as you like.
        </p>
      )}
    </Card>
  );
}

function TryItem({ id, first }: { id: string; first: boolean }) {
  const { d, lessonId, teacher } = useLessonCtx();
  const it = d.items[id];
  const source = useSource(it);
  const [open, setOpen] = useState<{ hint: boolean; solution: boolean }>({ hint: teacher, solution: teacher });
  const reveal = useReveal(lessonId, id, !teacher && (open.hint || open.solution));
  if (!it) return null;
  const help = teacher
    ? { hint: d.reveal?.[id]?.hint ?? null, solution: d.reveal?.[id]?.solution ?? [], answer: it.answer, corrected: it.answer_corrected, figure: it.answer_figure ? d.figures[it.answer_figure] : null }
    : reveal.data
      ? { hint: reveal.data.hint, solution: reveal.data.solution, answer: reveal.data.answer, corrected: reveal.data.answer_corrected, figure: reveal.data.answer_figure_svg }
      : null;
  const toggle = (k: 'hint' | 'solution') => setOpen((o) => ({ ...o, [k]: !o[k] }));
  return (
    <div className={`flex flex-col gap-2.5 ${first ? '' : 'pt-4'} ${first ? 'pb-4' : ''}`}>
      <p className="t-footnote text-ink-3">{source}</p>
      <Task id={id} />
      {!teacher && <TryAnswer lessonId={lessonId} it={it} />}
      {!teacher && (
        <div className="flex flex-wrap gap-2 print:hidden">
          <button type="button" onClick={() => toggle('hint')} aria-expanded={open.hint} className={`inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-[13.5px] font-bold transition-colors ${open.hint ? 'border-watch/50 bg-watch-tint text-ink' : 'border-line-strong bg-surface text-ink hover:bg-surface-2'}`}>
            <Lightbulb size={15} className="text-watch" aria-hidden="true" /> {open.hint ? 'Hide the hint' : 'Hint'}
          </button>
          <button type="button" onClick={() => toggle('solution')} aria-expanded={open.solution} className={`inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-[13.5px] font-bold transition-colors ${open.solution ? 'border-good/50 bg-good-tint text-ink' : 'border-line-strong bg-surface text-ink hover:bg-surface-2'}`}>
            <Check size={15} className="text-good" aria-hidden="true" /> {open.solution ? 'Hide the solution' : 'Show the solution'}
          </button>
        </div>
      )}
      {(open.hint || open.solution) && !help && (
        <div className="t-subhead flex items-center gap-2 text-ink-2" role="status">
          {reveal.isError ? (
            <>
              <span>{describeError(reveal.error)}</span>
              <button type="button" onClick={() => void reveal.refetch()} className="font-bold text-accent hover:underline">
                Try again
              </button>
            </>
          ) : (
            <>
              <Spinner className="size-4" /> Opening…
            </>
          )}
        </div>
      )}
      {help && open.hint && (
        <div className="lx flex items-start gap-2.5 rounded-control bg-watch-tint px-4 py-2.5">
          <Lightbulb size={16} className="mt-1 shrink-0 text-watch" aria-label="Hint" />
          <p className="min-w-0 text-[15px]">{help.hint ? <Rich text={help.hint} /> : 'No hint for this one. Try the first move on paper, then look at the solution.'}</p>
        </div>
      )}
      {help && open.solution && (
        <div className="flex flex-col gap-3 rounded-control border border-line px-4 py-3">
          <p className="t-micro text-ink-2">Solution</p>
          {help.solution.length > 0 ? <Lines lines={help.solution} shown={help.solution.length} numbered={false} /> : null}
          <AnswerBox>
            <AnswerOf answer={help.answer} corrected={help.corrected} figure={help.figure} teacher={teacher} />
          </AnswerBox>
        </div>
      )}
    </div>
  );
}

/**
 * "Your turn": the answer field and Check, as many times as the student
 * likes; nothing counts. A drawing or an explanation is compared with the
 * solution instead.
 */
function TryAnswer({ lessonId, it }: { lessonId: string; it: FoundationItem }) {
  const fields = fieldsOf(it);
  const [parts, setParts] = useState(() => blankParts(it));
  const [mark, setMark] = useState<TryResult | null>(null);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState<unknown>(null);
  if (fields.length === 0) return null;
  if (isSelfItem(it)) return <p className="t-footnote text-ink-2 print:hidden">Do this one on paper, then compare it with the solution.</p>;
  const check = async () => {
    if (!filled(parts) || checking) return;
    setChecking(true);
    setError(null);
    try {
      setMark(await checkTry(lessonId, it.id, parts));
    } catch (e) {
      setError(e);
    } finally {
      setChecking(false);
    }
  };
  return (
    <div className="flex flex-col gap-2.5 rounded-control border border-line bg-surface px-3.5 py-3 print:hidden">
      <AnswerInput parts={fields} choices={it.choices} form={it.form} value={parts} onChange={setParts} onEnter={() => void check()} name={`Your answer to exercise ${it.number}`} />
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" onClick={() => void check()} disabled={!filled(parts) || checking} className="lift inline-flex h-10 items-center gap-1.5 rounded-full bg-ink px-5 text-[14px] font-bold text-surface disabled:opacity-45">
          {checking ? <Spinner className="size-4" /> : <Check size={16} strokeWidth={2.6} aria-hidden="true" />} Check
        </button>
        {!filled(parts) && <span className="t-footnote text-ink-3">{fields.length > 1 ? 'Fill in both fields to check.' : 'Type an answer to check it.'}</span>}
      </div>
      {error ? <p className="t-subhead rounded-control bg-watch-tint px-3.5 py-2.5 text-ink" role="alert">{isMarkerDown(error) ? 'Checking is not available right now. Try again in a minute.' : describeError(error)}</p> : null}
      {mark && !error && <MarkNote result={mark.result} marks={mark.parts} parts={fields} mode="try" />}
    </div>
  );
}

function MistakeBlock({ b }: { b: Extract<Block, { type: 'mistake' }> }) {
  const stack = Math.max(b.wrong.length, b.right.length) > 44;
  return (
    <Card
      tone="bad"
      tag="Common mistake"
      source={
        <strong className="t-subhead text-ink">
          <Rich text={b.title} />
        </strong>
      }>
      {b.from && (
        <div className="rounded-control bg-surface-2 px-3.5 py-2">
          <p className="t-micro text-ink-2">The line before</p>
          <MathLine src={b.from} />
        </div>
      )}
      <div className={`grid gap-2.5 ${stack ? '' : 'sm:grid-cols-2'}`}>
        <div className="min-w-0 rounded-control border border-bad/30 bg-bad-tint px-3.5 py-2">
          <p className="t-micro flex items-center gap-1 text-bad">
            <X size={14} strokeWidth={3} aria-hidden="true" /> Wrong
          </p>
          <MathLine src={b.wrong} />
        </div>
        <div className="min-w-0 rounded-control border border-good/30 bg-good-tint px-3.5 py-2">
          <p className="t-micro flex items-center gap-1 text-good">
            <Check size={14} strokeWidth={3} aria-hidden="true" /> Right
          </p>
          <MathLine src={b.right} />
        </div>
      </div>
      <p className="lx text-[15px] text-ink-2">
        <Rich text={b.why} />
      </p>
    </Card>
  );
}
