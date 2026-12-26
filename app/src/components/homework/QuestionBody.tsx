import { Check } from 'lucide-react';

import type { Images, SetQuestion } from '@/api/homeworkSets';
import { useRichImages } from '@/components/assignments/QuestionView';
import { RichContent } from '@/components/practice/RichContent';
import { Segmented } from '@/components/ui';

const LETTERS = ['A', 'B', 'C', 'D'];

/** A question of a teacher's set, drawn as students see it, with the right answer marked. With `onChoose` a choice is a button. */
export function QuestionBody({ passage, stem, choices, correct, answer, images, onChoose }: { passage?: string | null; stem: string; choices: Record<string, string> | null; correct?: string | null; /** A typed question's answer. */ answer?: string | null; images: Images; onChoose?: (letter: string) => void }) {
  const img = useRichImages(images);
  return (
    <div className="flex min-w-0 flex-col gap-3.5">
      {passage && (
        <div className="max-h-72 overflow-y-auto rounded-control border border-line bg-surface-2 px-3.5 py-3">
          <RichContent text={passage} images={img.images} links={img.links} className="rich rich-sm text-ink" />
        </div>
      )}
      <RichContent text={stem} images={img.images} links={img.links} className="rich text-ink" />
      {choices && (
        <ul className="flex flex-col gap-2">
          {LETTERS.filter((l) => choices[l] != null).map((l) => {
            const right = l === correct;
            const look = `flex w-full items-center gap-3 rounded-control border px-3.5 py-2.5 text-left ${right ? 'border-good bg-good-tint/60' : 'border-line bg-surface'}`;
            const circle = `flex size-7 shrink-0 items-center justify-center rounded-full border text-[13px] font-bold ${right ? 'border-good bg-good text-brand' : 'border-line-strong text-ink-2'}`;
            // A picture is a button of its own (it opens large), so there only the letter chooses.
            const apart = onChoose && choices[l]!.includes('![');
            const inside = (
              <>
                {apart ? (
                  <button type="button" onClick={() => onChoose(l)} aria-label={`${l} is the answer`} aria-pressed={right} className={`${circle} hover:border-primary`}>
                    {l}
                  </button>
                ) : (
                  <span className={circle}>{l}</span>
                )}
                <span className="min-w-0 flex-1">
                  <RichContent text={choices[l]!} images={img.images} links={img.links} displayMath className="rich rich-sm text-ink" />
                </span>
                {right && <Check size={17} strokeWidth={3} className="shrink-0 text-good" aria-label="The answer" />}
              </>
            );
            return (
              <li key={l}>
                {onChoose && !apart ? (
                  <button type="button" onClick={() => onChoose(l)} aria-label={`${l} is the answer`} aria-pressed={right} className={`${look} ${right ? '' : 'hover:border-line-strong hover:bg-surface-2'}`}>
                    {inside}
                  </button>
                ) : (
                  <div className={look}>{inside}</div>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {!choices && answer !== undefined && (
        <p className="t-subhead text-ink-2">
          The answer: {answer ? <b className="font-mono text-[16px] text-good">{answer}</b> : <span className="font-semibold text-watch">none yet</span>}
        </p>
      )}
    </div>
  );
}

/** How a typed answer will be marked, under it: an answer that is read wrongly (2,125 as 2125) shows itself here. */
export function Counts({ counts }: { counts: NonNullable<SetQuestion['counts']> }) {
  return (
    <div className="mt-2.5 rounded-control bg-surface-2 px-3.5 py-2.5">
      <p className="t-footnote flex flex-wrap items-center gap-x-1.5 gap-y-1 text-ink-2">
        Counts as right:
        {counts.examples.map((x) => (
          <code key={x} className="whitespace-pre-wrap break-all rounded-[6px] border border-line bg-surface px-1.5 font-mono text-[13px] text-ink">
            {x}
          </code>
        ))}
      </p>
      {counts.note && <p className="t-footnote mt-1.5 text-ink-2">{counts.note}</p>}
    </div>
  );
}

export type ListOrder = 'any' | 'ordered';

/** An answer of several values: whether they are right in any order, with one press to change it. Named ones (x = 2; y = 3) go by their names. */
export function OrderSwitch({ order, busy, onChange }: { order: NonNullable<SetQuestion['list_order']>; busy: boolean; /** Without it, only said. */ onChange?: (to: ListOrder) => void }) {
  if (order === 'named') return <p className="t-footnote mt-2.5 text-ink-2">Each value goes by its name.</p>;
  if (!onChange) return <p className="t-footnote mt-2.5 text-ink-2">{order === 'any' ? 'The values count in any order.' : 'The values count only in this order.'}</p>;
  return (
    <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1.5">
      <span className="t-footnote text-ink-2">The values count</span>
      <span className={busy ? 'pointer-events-none opacity-60' : ''}>
        <Segmented<ListOrder>
          label="The order of the values"
          value={order}
          onChange={onChange}
          options={[
            { value: 'any', label: 'In any order' },
            { value: 'ordered', label: 'Only in this order' },
          ]}
        />
      </span>
    </div>
  );
}
