import { Bold, Check, Crop as CropIcon, ImagePlus, Italic, Trash2, Underline, Upload } from 'lucide-react';
import { useRef, useState, type RefObject } from 'react';

import { describeError } from '@/api/errors';
import { usePatchQuestion, useQuestionPicture, type Images, type QuestionPatch, type SetChanged, type SetQuestion } from '@/api/homeworkSets';
import { Segmented } from '@/components/ui';
import { smallPicture } from '@/lib/homework/picture';

import { Counts, OrderSwitch, QuestionBody, type ListOrder } from './QuestionBody';

// A question's text, choices, answer and pictures. Each field saves itself
// when it is left; the question as students see it stands above and follows
// the typing. A new question (`AddQuestion`) is saved whole.

const LETTERS = ['A', 'B', 'C', 'D'] as const;
export type Draft = { type: 'mcq' | 'grid_in'; passage: string; stem: string; choices: Record<string, string>; correct: string | null; accepted: string; explanation: string; difficulty: SetQuestion['difficulty'] };
export const BLANK: Draft = { type: 'mcq', passage: '', stem: '', choices: { A: '', B: '', C: '', D: '' }, correct: null, accepted: '', explanation: '', difficulty: null };

const draftOf = (q: SetQuestion): Draft => ({ type: q.type, passage: q.passage ?? '', stem: q.stem, choices: { ...BLANK.choices, ...(q.choices ?? {}) }, correct: q.correct, accepted: (q.accepted ?? []).join('\n'), explanation: q.explanation ?? '', difficulty: q.difficulty });
/** The forms of a typed answer, one a line: ten at most, as the API takes them. */
const forms = (text: string) => [...new Set(text.split('\n').map((x) => x.trim().slice(0, 100)).filter(Boolean))].slice(0, 10);
const choicesOf = (d: Draft) => Object.fromEntries(LETTERS.filter((l) => d.choices[l]?.trim()).map((l) => [l, d.choices[l]!.trim()]));
/** What an answer needs before it can be saved; null when it is whole. */
export function answerGap(d: Draft): string | null {
  if (d.type === 'grid_in') return forms(d.accepted).length ? null : 'Write the answer.';
  const c = choicesOf(d);
  if (Object.keys(c).length < 2) return 'Write at least two choices.';
  return d.correct && c[d.correct] ? null : 'Mark the right choice.';
}
export const answerPatch = (d: Draft): QuestionPatch => (d.type === 'mcq' ? { type: 'mcq', choices: choicesOf(d), ...(d.correct ? { correct: d.correct } : {}) } : { type: 'grid_in', accepted: forms(d.accepted) });

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

export function QuestionEditor({ setId, q, images, onDone, onCrop, onMarkedAgain, givenTimes }: { setId: string; q: SetQuestion; images: Images; onDone: () => void; /** Cut a picture from the PDF: for this figure, or a new one. */ onCrop: (key: string | null) => void; onMarkedAgain: (r: SetChanged) => void; givenTimes: number }) {
  const [d, setD] = useState<Draft>(() => draftOf(q));
  const patch = usePatchQuestion(setId);
  const gap = answerGap(d);
  const send = (body: QuestionPatch) => patch.mutate({ qid: q.id, body }, { onSuccess: onMarkedAgain });
  const now = draftOf(q);
  /** A field was left: save what changed. The answer goes whole, once it is whole. */
  const leave = (part: 'passage' | 'stem' | 'explanation' | 'answer', next: Draft = d) => {
    if (part === 'answer') {
      const body = answerPatch(next);
      if (!answerGap(next) && !same(body, answerPatch(now))) send(body);
      return;
    }
    const text = next[part].trim();
    if (text === now[part].trim() || (part === 'stem' && !text)) return;
    send({ [part]: text });
  };
  // How it is marked is known of the saved answer only.
  const saved = d.type === 'grid_in' && q.type === 'grid_in' && same(forms(d.accepted), q.accepted ?? []);
  return (
    <div className="flex flex-col gap-4">
      <div className="rounded-card border border-line bg-surface p-4">
        <p className="t-micro mb-2 text-ink-3">As students see it</p>
        <QuestionBody passage={d.passage} stem={d.stem} choices={d.type === 'mcq' ? choicesOf(d) : null} correct={d.type === 'mcq' ? d.correct : null} answer={d.type === 'grid_in' ? (forms(d.accepted)[0] ?? null) : null} images={images} />
      </div>
      {givenTimes > 0 && <p className="t-footnote rounded-control bg-info-tint px-3.5 py-2.5 text-ink">This set was given before. A corrected answer marks the finished homework again.</p>}
      <Fields d={d} onChange={setD} onLeave={leave} hasPassage={!!q.passage} counts={saved ? q.counts : null} order={saved ? q.list_order : null} busy={patch.isPending} onOrder={(list_order) => list_order !== q.list_order && send({ list_order })} />
      <Pictures setId={setId} q={q} images={images} onCrop={onCrop} />
      <div className="sticky bottom-0 -mx-4 flex items-center gap-3 border-t border-line bg-paper px-4 py-3 md:-mx-5 md:px-5">
        <p className="t-footnote min-w-0 flex-1 text-ink-2" role="status">
          {patch.isError ? <span className="font-semibold text-bad">{describeError(patch.error)}</span> : gap ? <span className="font-semibold text-watch">{gap}</span> : patch.isPending ? 'Saving…' : patch.isSuccess ? 'Saved' : 'Each change is saved when you leave its field.'}
        </p>
        <button type="button" onClick={onDone} className="lift t-subhead flex h-10 items-center gap-1.5 rounded-full bg-primary px-5 font-semibold text-on-primary hover:bg-primary-hover">
          <Check size={16} aria-hidden="true" /> Done
        </button>
      </div>
    </div>
  );
}

const AREA = 'w-full rounded-control border border-line-strong bg-surface px-3 py-2 text-[15px] leading-6 text-ink outline-none placeholder:text-ink-3 focus:border-accent';

/** The fields themselves, for a question there is and for a new one. */
export function Fields({ d, onChange, onLeave, hasPassage, counts, order, busy = false, onOrder }: { d: Draft; onChange: (d: Draft) => void; onLeave?: (part: 'passage' | 'stem' | 'explanation' | 'answer', next?: Draft) => void; hasPassage: boolean; /** How the saved answer is marked. */ counts?: SetQuestion['counts']; /** Of a saved list. */ order?: SetQuestion['list_order']; busy?: boolean; onOrder?: (to: ListOrder) => void }) {
  const [passage, setPassage] = useState(hasPassage);
  const last = useRef<HTMLTextAreaElement | HTMLInputElement | null>(null);
  const focus = (e: { currentTarget: HTMLTextAreaElement | HTMLInputElement }) => {
    last.current = e.currentTarget;
  };
  const set = (to: Partial<Draft>) => onChange({ ...d, ...to });
  const label = 't-footnote mb-1 block font-semibold text-ink-2';
  return (
    <div className="flex flex-col gap-4">
      <TextTools field={last} />
      {passage ? (
        <label className="block">
          <span className={label}>Text to read</span>
          <textarea value={d.passage} aria-label="Text to read" onFocus={focus} onChange={(e) => set({ passage: e.target.value })} onBlur={() => onLeave?.('passage')} rows={4} className={AREA} />
        </label>
      ) : (
        <button type="button" onClick={() => setPassage(true)} className="t-footnote self-start font-semibold text-accent hover:underline">
          Add a text to read
        </button>
      )}
      <label className="block">
        <span className={label}>Question</span>
        <textarea value={d.stem} aria-label="Question" onFocus={focus} onChange={(e) => set({ stem: e.target.value })} onBlur={() => onLeave?.('stem')} rows={Math.min(9, Math.max(3, Math.ceil(d.stem.length / 70)))} className={AREA} />
        {d.stem.includes('](r2:') && <span className="t-caption mt-1 block font-medium text-ink-3">The line with ![…](r2:…) is where the picture stands.</span>}
      </label>
      <fieldset>
        <legend className={label}>Answer</legend>
        <div className="mb-2.5">
          <Segmented
            label="How students answer"
            value={d.type}
            onChange={(type) => {
              const next = { ...d, type };
              onChange(next);
              onLeave?.('answer', next);
            }}
            options={[
              { value: 'mcq', label: 'They choose' },
              { value: 'grid_in', label: 'They type' },
            ]}
          />
        </div>
        {d.type === 'mcq' ? (
          <ul className="flex flex-col gap-2">
            {LETTERS.map((l) => (
              <li key={l} className="flex items-center gap-2.5">
                <label className="flex cursor-pointer items-center gap-2" title={`${l} is right`}>
                  <input
                    type="radio"
                    name="right-choice"
                    checked={d.correct === l}
                    onChange={() => {
                      const next = { ...d, correct: l };
                      onChange(next);
                      onLeave?.('answer', next);
                    }}
                    aria-label={`${l} is right`}
                    className="size-5 accent-[var(--color-good)]"
                  />
                  <b className="t-subhead w-4 text-ink">{l}</b>
                </label>
                <input value={d.choices[l] ?? ''} onFocus={focus} onChange={(e) => set({ choices: { ...d.choices, [l]: e.target.value } })} onBlur={() => onLeave?.('answer')} aria-label={`Choice ${l}`} className={`${AREA} h-10 py-0`} />
              </li>
            ))}
          </ul>
        ) : (
          <>
            <label className="block">
              <textarea value={d.accepted} onFocus={focus} onChange={(e) => set({ accepted: e.target.value })} onBlur={() => onLeave?.('answer')} rows={3} aria-label="Answers that count as right" placeholder={'3/4\n0.75'} className={`${AREA} font-mono`} />
              <span className="t-caption mt-1 block font-medium text-ink-3">Every form that counts as right, one on a line. The first is shown as the answer.</span>
            </label>
            {counts && <Counts counts={counts} />}
            {order && <OrderSwitch order={order} busy={busy} onChange={onOrder} />}
          </>
        )}
      </fieldset>
      <label className="block">
        <span className={label}>Explanation (optional)</span>
        <textarea value={d.explanation} aria-label="Explanation (optional)" onFocus={focus} onChange={(e) => set({ explanation: e.target.value })} onBlur={() => onLeave?.('explanation')} rows={3} className={AREA} />
      </label>
    </div>
  );
}

const MATHS: { label: string; name: string; around: [string, string] }[] = [
  { label: 'x²', name: 'Power', around: ['\\(', '^{2}\\)'] },
  { label: 'a/b', name: 'Fraction', around: ['\\(\\frac{', '}{}\\)'] },
  { label: '√', name: 'Square root', around: ['\\(\\sqrt{', '}\\)'] },
];

/** Marks the text picked in the last field, or puts the marks where the caret is. */
function TextTools({ field }: { field: RefObject<HTMLTextAreaElement | HTMLInputElement | null> }) {
  const wrap = ([before, after]: [string, string]) => {
    const el = field.current;
    if (!el?.isConnected) return;
    const start = el.selectionStart ?? el.value.length;
    const end = el.selectionEnd ?? start;
    const picked = el.value.slice(start, end);
    el.focus();
    // As if typed: React hears it, and the browser can undo it.
    el.setRangeText(`${before}${picked}${after}`, start, end, 'end');
    el.setSelectionRange(start + before.length, start + before.length + picked.length);
    el.dispatchEvent(new Event('input', { bubbles: true }));
  };
  const button = 'flex h-9 min-w-9 items-center justify-center rounded-chip border border-line bg-surface px-2 text-[14px] font-semibold text-ink hover:bg-surface-2';
  const keep = (e: { preventDefault: () => void }) => e.preventDefault();
  return (
    <div role="group" aria-label="Text and formulas" className="flex flex-wrap items-center gap-1.5">
      <button type="button" onPointerDown={keep} onClick={() => wrap(['\\(', '\\)'])} className={button} title="Formula: between \( and \)">
        Formula
      </button>
      {MATHS.map((m) => (
        <button key={m.name} type="button" onPointerDown={keep} onClick={() => wrap(m.around)} className={button} aria-label={m.name} title={m.name}>
          {m.label}
        </button>
      ))}
      <button type="button" onPointerDown={keep} onClick={() => wrap(['**', '**'])} className={button} aria-label="Bold" title="Bold">
        <Bold size={15} aria-hidden="true" />
      </button>
      <button type="button" onPointerDown={keep} onClick={() => wrap(['*', '*'])} className={button} aria-label="Italic" title="Italic">
        <Italic size={15} aria-hidden="true" />
      </button>
      <button type="button" onPointerDown={keep} onClick={() => wrap(['<u>', '</u>'])} className={button} aria-label="Underline" title="Underline">
        <Underline size={15} aria-hidden="true" />
      </button>
    </div>
  );
}

function Pictures({ setId, q, images, onCrop }: { setId: string; q: SetQuestion; images: Images; onCrop: (key: string | null) => void }) {
  const picture = useQuestionPicture(setId);
  const patch = usePatchQuestion(setId);
  const file = useRef<HTMLInputElement>(null);
  const target = useRef<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const choose = (key: string | null) => {
    target.current = key;
    file.current?.click();
  };
  const take = async (f: File | undefined) => {
    setProblem(null);
    if (!f) return;
    try {
      picture.mutate({ qid: q.id, picture: await smallPicture(f), key: target.current });
    } catch {
      setProblem('That file isn’t a picture we can use. Try a JPEG or PNG.');
    }
  };
  const small = 't-footnote inline-flex h-8 items-center gap-1.5 rounded-full border border-line-strong px-3 font-semibold text-ink hover:bg-surface-2 disabled:opacity-50';
  const busy = picture.isPending || patch.isPending;
  const error = problem ?? (picture.isError ? describeError(picture.error) : patch.isError ? describeError(patch.error) : null);
  return (
    <section aria-label="Pictures">
      <p className="t-footnote mb-1.5 font-semibold text-ink-2">Pictures</p>
      {q.figures.length > 0 && (
        <ul className="mb-2.5 flex flex-col gap-2.5">
          {q.figures.map((f) => (
            <li key={f.key} className="flex flex-wrap items-center gap-3 rounded-control border border-line p-3">
              {images[f.key] && <img src={images[f.key]!.url} alt={f.alt} className="h-20 w-28 shrink-0 rounded-[6px] border border-line bg-white object-contain" />}
              <div className="flex min-w-0 flex-1 basis-56 flex-col gap-2">
                <input defaultValue={f.alt} key={f.alt} onBlur={(e) => e.target.value.trim() && e.target.value.trim() !== f.alt && patch.mutate({ qid: q.id, body: { figures: q.figures.map((x) => ({ key: x.key, alt: x.key === f.key ? e.target.value.trim() : x.alt })) } })} aria-label="What the picture shows" className="h-9 w-full rounded-chip border border-line bg-surface px-2.5 text-[14px] text-ink outline-none focus:border-accent" />
                <span className="flex flex-wrap gap-1.5">
                  <button type="button" disabled={busy} onClick={() => onCrop(f.key)} className={small}>
                    <CropIcon size={14} aria-hidden="true" /> Cut it again
                  </button>
                  <button type="button" disabled={busy} onClick={() => choose(f.key)} className={small}>
                    <Upload size={14} aria-hidden="true" /> Another file
                  </button>
                  <button type="button" disabled={busy} onClick={() => patch.mutate({ qid: q.id, body: { figures: q.figures.filter((x) => x.key !== f.key).map((x) => ({ key: x.key, alt: x.alt })) } })} className={small} aria-label={`Take out the picture: ${f.alt}`}>
                    <Trash2 size={14} aria-hidden="true" /> Take out
                  </button>
                </span>
              </div>
            </li>
          ))}
        </ul>
      )}
      <span className="flex flex-wrap gap-1.5">
        <button type="button" disabled={busy} onClick={() => onCrop(null)} className={small}>
          <CropIcon size={14} aria-hidden="true" /> Cut one from the PDF
        </button>
        <button type="button" disabled={busy} onClick={() => choose(null)} className={small}>
          <ImagePlus size={14} aria-hidden="true" /> Add a file
        </button>
      </span>
      {error && <p role="alert" className="t-footnote mt-2 font-semibold text-bad">{error}</p>}
      <input
        ref={file}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        hidden
        onChange={(e) => {
          void take(e.target.files?.[0]);
          e.target.value = '';
        }}
      />
    </section>
  );
}
