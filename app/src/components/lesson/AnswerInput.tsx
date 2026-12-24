import { AlertCircle, Check, CircleHelp, X } from 'lucide-react';
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { flushSync } from 'react-dom';

import { ApiError } from '@/api/client';
import { previewAnswer, type AnswerForm, type FoundationItem, type InputKind, type InputPart, type MarkPart, type MarkResult } from '@/api/foundation';

import { Tex } from './Math';

// The answer field of the Foundation course (the curriculum's
// docs/marking.md, sections 2 and 3): one text field per answer part, in the
// line syntax (`(x+3)(x-3)`, `x^2`, `sqrt(5)`, `3/4`, `x>=2`), a row of maths
// keys chosen by the part's kind (and the exercise's letters), the words
// "No solution", "All real numbers" or "Infinitely many" as buttons, a short
// help line, and a live preview under each field of how the server reads it.
// The browser never marks: Check goes to the server. A sign is chosen from
// three buttons, yes or no from two, a multiple choice letter (`mcq`, spec
// 42.2) from the exercise's choices; a grid-in is one number; a `self` part
// has no field at all (the student compares with the answer and says
// whether they got it).

/** The fields of an exercise; none for an old course without them. */
export const fieldsOf = (it: FoundationItem | undefined): InputPart[] => it?.input?.parts ?? [];
/** An exercise a person marks (a drawing, an explanation): the student compares with the answer. */
export const isSelfItem = (it: FoundationItem | undefined) => {
  const parts = fieldsOf(it);
  return parts.length === 1 && parts[0]!.kind === 'self';
};
/** One empty string per field. */
export const blankParts = (it: FoundationItem | undefined) => fieldsOf(it).map(() => '');
/** Every field has something in it. */
export const filled = (parts: string[]) => parts.length > 0 && parts.every((p) => p.trim() !== '');

type Key = { label: string; text: string; wrap?: [string, string]; name: string };

const K = {
  pow: { label: 'x²', text: '^', name: 'Power' },
  root: { label: '√', text: '√', wrap: ['√(', ')'], name: 'Square root' },
  frac: { label: 'a/b', text: '/', name: 'Fraction bar' },
  open: { label: '(', text: '(', name: 'Open bracket' },
  close: { label: ')', text: ')', name: 'Close bracket' },
  sqOpen: { label: '[', text: '[', name: 'Open square bracket' },
  sqClose: { label: ']', text: ']', name: 'Close square bracket' },
  pm: { label: '±', text: '±', name: 'Plus or minus' },
  le: { label: '≤', text: '≤', name: 'Less than or equal' },
  ge: { label: '≥', text: '≥', name: 'Greater than or equal' },
  lt: { label: '<', text: '<', name: 'Less than' },
  gt: { label: '>', text: '>', name: 'Greater than' },
  ne: { label: '≠', text: '≠', name: 'Not equal' },
  eq: { label: '=', text: '=', name: 'Equals' },
  inf: { label: '∞', text: '∞', name: 'Infinity' },
  cup: { label: '∪', text: ' ∪ ', name: 'Union' },
  semi: { label: ';', text: '; ', name: 'Semicolon, between answers' },
  minus: { label: '−', text: '-', name: 'Minus' },
} satisfies Record<string, Key>;

const KEYS: Record<Exclude<InputKind, 'sign' | 'yesno' | 'self' | 'mcq'>, Key[]> = {
  number: [K.minus, K.frac, K.root, K.pow, K.open, K.close],
  expression: [K.pow, K.root, K.frac, K.open, K.close, K.minus],
  solutions: [K.semi, K.pm, K.root, K.frac, K.pow, K.open, K.close, K.eq],
  interval: [K.open, K.close, K.sqOpen, K.sqClose, K.semi, K.inf, K.cup, K.minus, K.lt, K.gt, K.le, K.ge, K.root, K.frac],
  pairs: [K.open, K.close, K.semi, K.minus, K.frac, K.root],
  values: [K.semi, K.pm, K.minus, K.frac, K.root, K.lt, K.gt, K.le, K.ge, K.ne],
  line: [K.eq, K.minus, K.frac, K.open, K.close, K.pow],
  points: [K.open, K.close, K.semi, K.minus, K.frac, K.root],
  grid_in: [K.minus, K.frac],
};

/** The words a kind takes, typed by a button. */
const WORDS: Partial<Record<InputKind, string[]>> = {
  solutions: ['No solution', 'All real numbers'],
  interval: ['No solution', 'All real numbers'],
  values: ['No solution', 'All real numbers'],
  pairs: ['No solution', 'Infinitely many'],
};

const KIND_HELP: Record<InputKind, string> = {
  number: 'One number, like -3/4, 0.25, 2 1/3 or 2√3.',
  expression: 'Type it as you write it, like (x+3)(x-3) or x^2 - 9.',
  solutions: 'Separate the roots with ; like 2; -3',
  interval: 'An interval like (2; ∞) or [-1; 3), or an inequality like x > 2.',
  pairs: 'Each pair in brackets, like (1; 2). Separate pairs with ;',
  values: 'Separate the values with ; like -2; 3',
  line: 'An equation in x and y, like y = 2x + 3.',
  points: 'Name each point, like A(1; 4), B(-5; 3).',
  sign: 'Choose <, > or =.',
  yesno: 'Choose yes or no.',
  self: '',
  mcq: 'Choose one answer.',
  grid_in: 'One number: a whole number, a decimal like 3.5, or a fraction like 7/2.',
};

const FORM_HELP: Partial<Record<AnswerForm, string>> = {
  value: 'Give one number in simplest form.',
  expand: 'Open all the brackets.',
  factor: 'Write it as a product.',
  reduce: 'Reduce the fraction fully.',
  simplify: 'Make it as short as you can.',
};

/** The help line of a field: what the exercise asks for, then how to type it. */
export function helpOf(kind: InputKind, form: AnswerForm | undefined, first: boolean): string {
  return [first && form ? FORM_HELP[form] : undefined, KIND_HELP[kind]].filter(Boolean).join(' ');
}

/**
 * The fields of one exercise. `value` holds one string per part; Enter in a
 * field calls onEnter (Check, or the next exercise in a test).
 */
export function AnswerInput({
  parts,
  form,
  value,
  onChange,
  onEnter,
  disabled = false,
  name = 'Your answer',
  autoFocus = false,
  choices,
}: {
  parts: InputPart[];
  /** A multiple choice exercise's options: one button per letter. */
  choices?: { letter: string }[];
  form?: AnswerForm;
  value: string[];
  onChange: (value: string[]) => void;
  onEnter?: () => void;
  disabled?: boolean;
  /** What the fields are called for screen readers ("Your answer to exercise 3"). */
  name?: string;
  autoFocus?: boolean;
}) {
  const set = (i: number, v: string) => onChange(parts.map((_, k) => (k === i ? v : (value[k] ?? ''))));
  return (
    <div className="flex min-w-0 flex-col gap-3">
      {parts.map((p, i) =>
        p.kind === 'self' ? null : (
          <Field key={i} part={p} letters={(choices ?? []).map((c) => c.letter)} first={i === 0} form={form} value={value[i] ?? ''} onChange={(v) => set(i, v)} onEnter={onEnter} disabled={disabled} name={parts.length > 1 ? `${name}, ${p.label ?? `part ${i + 1}`}` : name} showLabel={parts.length > 1} autoFocus={autoFocus && i === 0} />
        ),
      )}
    </div>
  );
}

function Field({ part, letters, first, form, value, onChange, onEnter, disabled, name, showLabel, autoFocus }: { part: InputPart; letters: string[]; first: boolean; form?: AnswerForm; value: string; onChange: (v: string) => void; onEnter?: () => void; disabled: boolean; name: string; showLabel: boolean; autoFocus: boolean }) {
  const id = useId();
  const ref = useRef<HTMLInputElement>(null);
  const help = helpOf(part.kind, form, first);
  const label = showLabel ? (part.label ?? 'Answer') : null;

  if (part.kind === 'sign' || part.kind === 'yesno' || part.kind === 'mcq') {
    const options =
      part.kind === 'mcq'
        ? (letters.length ? letters : ['A', 'B', 'C', 'D']).map((l) => [l, l])
        : part.kind === 'sign'
          ? [
              ['<', '<'],
              ['>', '>'],
              ['=', '='],
            ]
          : [
              ['yes', 'Yes'],
              ['no', 'No'],
            ];
    return (
      <div className="flex flex-col gap-1.5">
        {label && <p className="t-footnote font-bold text-ink-2">{label}</p>}
        <div role="radiogroup" aria-label={name} className="flex flex-wrap gap-2">
          {options.map(([v, text]) => {
            const on = value === v;
            return (
              <button
                key={v}
                type="button"
                role="radio"
                aria-checked={on}
                disabled={disabled}
                onClick={() => onChange(on ? '' : v!)}
                className={`flex h-12 min-w-14 items-center justify-center rounded-control border-[1.5px] px-4 text-[18px] font-bold transition-colors disabled:opacity-60 ${on ? 'border-primary bg-accent-tint text-accent' : 'border-line-strong bg-surface text-ink hover:bg-surface-2'}`}>
                {text}
              </button>
            );
          })}
        </div>
        <p className="t-footnote text-ink-3">{help}</p>
      </div>
    );
  }

  const keys: Key[] = [...(KEYS[part.kind as keyof typeof KEYS] ?? []), ...(part.vars ?? []).filter((v) => v.length <= 3).map((v) => ({ label: v, text: v, name: `The letter ${v}` }))];
  const words = WORDS[part.kind] ?? [];

  const insert = (k: Key) => {
    const el = ref.current;
    const start = el?.selectionStart ?? value.length;
    const end = el?.selectionEnd ?? value.length;
    const picked = value.slice(start, end);
    const text = k.wrap ? `${k.wrap[0]}${picked}${k.wrap[1]}` : k.text;
    const next = (value.slice(0, start) + text + value.slice(end)).slice(0, 200);
    const caret = Math.min(next.length, start + (k.wrap ? k.wrap[0].length + picked.length : text.length));
    // The new text is in the field at once, so the caret goes right after the key's text (or inside its brackets).
    flushSync(() => onChange(next));
    el?.focus();
    el?.setSelectionRange(caret, caret);
  };

  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      {label && (
        <label htmlFor={id} className="t-footnote font-bold text-ink-2">
          {label}
        </label>
      )}
      <input
        ref={ref}
        id={id}
        type="text"
        inputMode="text"
        enterKeyHint="go"
        autoCapitalize="off"
        autoCorrect="off"
        autoComplete="off"
        spellCheck={false}
        autoFocus={autoFocus}
        maxLength={200}
        disabled={disabled}
        value={value}
        aria-label={name}
        aria-describedby={`${id}-help ${id}-read`}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
            e.preventDefault();
            onEnter?.();
          }
        }}
        placeholder="Type your answer"
        className="h-12 w-full min-w-0 rounded-control border-[1.5px] border-line-strong bg-surface px-3.5 font-mono text-[17px] text-ink outline-none transition-colors placeholder:font-sans placeholder:text-[15px] placeholder:text-ink-3 focus:border-primary disabled:opacity-60"
      />
      {!disabled && (
        <div className="no-scrollbar -mx-0.5 flex gap-1.5 overflow-x-auto px-0.5 py-0.5" role="group" aria-label="Maths keys">
          {keys.map((k) => (
            <button
              key={k.name}
              type="button"
              aria-label={k.name}
              title={k.name}
              // Keeps the field focused (and a phone's keyboard up) while a key is pressed.
              onPointerDown={(e) => e.preventDefault()}
              onClick={() => insert(k)}
              className="flex h-9 min-w-10 shrink-0 items-center justify-center rounded-[10px] border border-line bg-surface-2 px-2.5 font-mono text-[16px] font-semibold text-ink transition-colors hover:border-line-strong hover:bg-surface active:scale-95 motion-reduce:active:scale-100">
              {k.label}
            </button>
          ))}
          {words.map((w) => {
            const on = value.trim().toLowerCase() === w.toLowerCase();
            return (
              <button
                key={w}
                type="button"
                aria-pressed={on}
                onPointerDown={(e) => e.preventDefault()}
                onClick={() => onChange(on ? '' : w.toLowerCase())}
                className={`flex h-9 shrink-0 items-center whitespace-nowrap rounded-[10px] border px-3 text-[13.5px] font-bold transition-colors ${on ? 'border-primary bg-accent-tint text-accent' : 'border-line bg-surface-2 text-ink hover:border-line-strong hover:bg-surface'}`}>
                {w}
              </button>
            );
          })}
        </div>
      )}
      <p id={`${id}-help`} className="t-footnote text-ink-3">
        {help}
      </p>
      <Preview id={`${id}-read`} kind={part.kind} text={value} enabled={!disabled} />
    </div>
  );
}

// Previews share the server's per-person limit with the checks (60 marks a
// minute that reach the marker): after a 429 they wait out its Retry-After,
// so a Check still goes through. A preview that can't come (too many, the
// marker down, no connection) shows nothing; the answer can still be checked.
let previewsPausedUntil = 0;
const PREVIEW_DELAY_MS = 350;

/** How the server reads the field, a moment after typing stops. */
function Preview({ id, kind, text, enabled }: { id: string; kind: InputKind; text: string; enabled: boolean }) {
  const [out, setOut] = useState<{ text: string; read?: string; message?: string } | null>(null);
  useEffect(() => {
    if (!enabled || !text.trim()) return;
    const ctl = new AbortController();
    const timer = setTimeout(() => {
      if (Date.now() < previewsPausedUntil) return;
      previewAnswer(kind, text, ctl.signal).then(
        (r) => setOut({ text, read: r.read, message: r.message }),
        (e: unknown) => {
          if (e instanceof ApiError && e.status === 429) previewsPausedUntil = Date.now() + (e.retryAfter ?? 60) * 1000;
        },
      );
    }, PREVIEW_DELAY_MS);
    return () => {
      clearTimeout(timer);
      ctl.abort();
    };
  }, [kind, text, enabled]);
  const shown = text.trim() && out ? out : null;
  const stale = shown && shown.text !== text;
  return (
    <div id={id} aria-live="polite" className={`min-h-6 transition-opacity ${stale ? 'opacity-50' : ''}`}>
      {shown?.message ? (
        <p className="t-footnote flex items-start gap-1.5 text-ink-2">
          <AlertCircle size={15} className="mt-0.5 shrink-0 text-watch" aria-hidden="true" />
          <span>{shown.message}</span>
        </p>
      ) : shown?.read ? (
        <p className="flex min-w-0 items-baseline gap-2">
          <span className="t-micro shrink-0 text-ink-3">We read</span>
          <span className="lx min-w-0 overflow-x-auto text-[16px] text-ink">
            <Tex tex={shown.read} />
          </span>
        </p>
      ) : null}
    </div>
  );
}

const PART_WORD: Record<string, string> = { right: 'right', form: 'not in the asked form', wrong: 'not right', unreadable: 'can’t be read', blank: 'no answer' };

/**
 * What a check said: right; right but not in the asked form (what is asked);
 * wrong (and the tries left); or unreadable (why). Form and unreadable never
 * use a try. A two-part answer says how each part went.
 */
export function MarkNote({ result, marks, parts, mode, triesLeft }: { result: MarkResult | 'blank' | null | undefined; marks: MarkPart[]; parts: InputPart[]; mode: 'try' | 'own' | 'test'; triesLeft?: number }) {
  if (!result) return null;
  const messages = [...new Set(marks.map((m) => m.message).filter((m): m is string => !!m))];
  const many = parts.length > 1;
  const look = { right: 'bg-good-tint text-good', form: 'bg-watch-tint text-watch', wrong: 'bg-bad-tint text-bad', unreadable: 'bg-info-tint text-info', blank: 'bg-surface-2 text-ink-2' }[result];
  const Icon = result === 'right' ? Check : result === 'wrong' ? X : result === 'blank' ? CircleHelp : AlertCircle;
  let title: string;
  let note: ReactNode = null;
  switch (result) {
    case 'right':
      title = 'Right!';
      break;
    case 'form':
      title = 'Equal to the answer, but not in the asked form.';
      note = mode !== 'test' ? 'This doesn’t use a try. Change it and check again.' : null;
      break;
    case 'wrong':
      title = 'Not right.';
      note = mode === 'try' ? 'Try again, or open the hint.' : mode === 'own' && triesLeft === 1 ? 'You have one more try.' : null;
      break;
    case 'unreadable':
      title = 'We can’t read this answer.';
      note = mode !== 'test' ? 'This doesn’t use a try. Change it and check again.' : null;
      break;
    default:
      title = 'No answer.';
  }
  return (
    <div role="status" className={`flex items-start gap-2.5 rounded-control px-3.5 py-2.5 ${look}`}>
      <Icon size={18} strokeWidth={2.6} className="mt-0.5 shrink-0" aria-hidden="true" />
      <div className="min-w-0 flex-1 text-ink">
        <p className="t-subhead font-bold">{title}</p>
        {messages.map((m) => (
          <p key={m} className="t-subhead">
            {m}
          </p>
        ))}
        {many && (
          <ul className="mt-1 flex flex-col gap-0.5">
            {marks.map((m, i) => (
              <li key={i} className="t-footnote flex flex-wrap items-baseline gap-x-1.5">
                <span className="font-bold">{parts[i]?.label ?? `Part ${i + 1}`}:</span>
                {m.read ? (
                  <span className="lx">
                    <Tex tex={m.read} />
                  </span>
                ) : null}
                <span className="text-ink-2">({PART_WORD[m.result] ?? m.result})</span>
              </li>
            ))}
          </ul>
        )}
        {!many && result === 'wrong' && marks[0]?.read && (
          <p className="t-footnote text-ink-2">
            Your answer:{' '}
            <span className="lx text-ink">
              <Tex tex={marks[0].read} />
            </span>
          </p>
        )}
        {note && <p className="t-footnote text-ink-2">{note}</p>}
      </div>
    </div>
  );
}
