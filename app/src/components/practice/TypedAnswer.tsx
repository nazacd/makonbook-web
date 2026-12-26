import type { Schemas } from '@/api/client';
import type { InputKind } from '@/api/foundation';
import { AnswerInput } from '@/components/lesson/AnswerInput';

// The answer of a teacher's own question that isn't a number: an expression,
// a list, an equation or a word. The courses' field: letters, the maths keys
// and how the server reads what is typed. (Loaded only for such a question:
// it brings the courses' maths with it.)

const KIND: Partial<Record<Schemas['AnswerKind'], InputKind>> = { expression: 'expression', list: 'solutions', equation: 'line' };
const MOST = 100;

export function TypedAnswer({ kind, value, onChange, disabled = false }: { kind: Schemas['AnswerKind']; value: string; onChange: (v: string) => void; disabled?: boolean }) {
  const maths = KIND[kind];
  if (!maths)
    return (
      <label className="block">
        <input
          type="text"
          value={value}
          maxLength={MOST}
          disabled={disabled}
          onChange={(e) => onChange(e.target.value)}
          autoComplete="off"
          autoCapitalize="off"
          placeholder="Type your answer"
          aria-label="Your answer"
          className="h-12 w-full rounded-control border-[1.5px] border-line-strong bg-surface px-3.5 text-[17px] text-ink outline-none placeholder:text-[15px] placeholder:text-ink-3 focus:border-primary disabled:opacity-60"
        />
        <span className="t-footnote mt-1.5 block text-ink-3">A word or two. Capital letters don’t matter.</span>
      </label>
    );
  return <AnswerInput parts={[{ kind: maths, ...(maths === 'line' ? { vars: ['x', 'y'] } : {}) }]} value={[value]} onChange={([v]) => onChange((v ?? '').slice(0, MOST))} disabled={disabled} />;
}
