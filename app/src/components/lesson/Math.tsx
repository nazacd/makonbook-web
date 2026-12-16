import 'katex/dist/katex.min.css';

import { createContext, Fragment, memo, use, useMemo, type ReactNode } from 'react';

import { displayOnly, katexMacros, pieces, splitChain, texHtml, texOk, type Macros } from '@/lib/lesson/tex';

// The lesson reader's text: plain English with maths in \( \) and \[ \] and
// **bold**, nothing else (the curriculum's docs/lesson-format.md). Formulas
// are KaTeX's HTML (with MathML for screen readers), made from the lesson's
// own TeX only. Long formulas wrap before each "=" (Chain); a piece still
// wider than the column scrolls sideways inside its own box, never the page.

const MacrosContext = createContext<Macros>(katexMacros(undefined));

/** The lesson's macros (from the response) for every formula inside. */
export function MathProvider({ macros, children }: { macros: Record<string, string> | undefined; children: ReactNode }) {
  const value = useMemo(() => katexMacros(macros), [macros]);
  return <MacrosContext value={value}>{children}</MacrosContext>;
}

/** One formula, inline. */
export const Tex = memo(function Tex({ tex, display = false, className = '' }: { tex: string; display?: boolean; className?: string }) {
  const macros = use(MacrosContext);
  const html = useMemo(() => texHtml(tex, display, macros), [tex, display, macros]);
  return <span className={className} dangerouslySetInnerHTML={{ __html: html }} />;
});

/** A formula shown on its own: in pieces that wrap before each "=", each piece at display size. */
export const Chain = memo(function Chain({ tex, center = false, className = '' }: { tex: string; center?: boolean; className?: string }) {
  const macros = use(MacrosContext);
  const parts = useMemo(() => {
    const split = splitChain(tex);
    // A piece KaTeX can't read alone (a bracket split in two): the whole formula in one piece.
    return split.length > 1 && split.every((p) => texOk(p, macros)) ? split : [tex];
  }, [tex, macros]);
  return (
    <span className={`lx-chain ${center ? 'lx-center' : ''} ${className}`}>
      {parts.map((p, i) => (
        <Fragment key={i}>
          <Tex tex={`\\displaystyle ${p}`} className="lx-part" />{' '}
        </Fragment>
      ))}
    </span>
  );
});

/** A line of text with its maths. `big`: inline formulas at display size (an exercise's problem). */
export const Rich = memo(function Rich({ text, big = false }: { text: string; big?: boolean }) {
  const list = useMemo(() => pieces(text), [text]);
  return (
    <>
      {list.map((p, i) => {
        if (p.kind === 'text') return p.bold ? <strong key={i}>{p.text}</strong> : <Fragment key={i}>{p.text}</Fragment>;
        if (p.display) return <Chain key={i} tex={p.tex} center />;
        const tex = big ? `\\displaystyle ${p.tex}` : p.tex;
        // A short formula keeps its full stop with it.
        const node = p.tex.length <= 28 ? (
          <span className="whitespace-nowrap">
            <Tex tex={tex} />
            {p.tail}
          </span>
        ) : (
          <>
            <Tex tex={tex} className="lx-inline" />
            {p.tail}
          </>
        );
        return p.bold ? <strong key={i}>{node}</strong> : <Fragment key={i}>{node}</Fragment>;
      })}
    </>
  );
});

/** Paragraphs: one per string; a paragraph that is one \[ \] is a displayed formula. */
export function Paras({ body, className = '' }: { body: string[] | undefined; className?: string }) {
  if (!body?.length) return null;
  return (
    <div className={`lx-paras ${className}`}>
      {body.map((p, i) => {
        const display = displayOnly(p);
        return display != null ? (
          <div key={i} className="lx-display">
            <Chain tex={display} center />
          </div>
        ) : (
          <p key={i}>
            <Rich text={p} />
          </p>
        );
      })}
    </div>
  );
}
