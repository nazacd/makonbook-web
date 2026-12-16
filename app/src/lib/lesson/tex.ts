import katex from 'katex';

// The Foundation lessons' maths, drawn with KaTeX (the engine the course is
// checked with in the curriculum repository). Only the lesson reader loads
// this file; the SAT screens stay on MathJax (lib/mathjax.ts).
//
// The macros come with every response. \hla and \hlb (the first and the
// second term, blue and orange) are drawn here as classes, so their colours
// are tokens with dark values (--color-hl-a, --color-hl-b in styles.css);
// KaTeX's `trust` lets through \htmlClass and nothing else.

const CLASSED: Record<string, string> = { '\\hla': 'hl-a', '\\hlb': 'hl-b' };

export type Macros = Record<string, string>;

/** The response's macros, with the highlights turned into classes. */
export function katexMacros(macros: Macros | undefined): Macros {
  const out: Macros = {};
  for (const [name, def] of Object.entries(macros ?? {})) out[name] = CLASSED[name] ? `\\htmlClass{${CLASSED[name]}}{#1}` : def;
  for (const [name, cls] of Object.entries(CLASSED)) out[name] ??= `\\htmlClass{${cls}}{#1}`;
  return out;
}

const cache = new Map<string, string>();

function options(display: boolean, macros: Macros, throwOnError: boolean): katex.KatexOptions {
  return {
    displayMode: display,
    throwOnError,
    // KaTeX adds what a macro defines to the object it is given: a copy each time.
    macros: { ...macros },
    trust: (ctx) => ctx.command === '\\htmlClass',
    strict: 'ignore',
    output: 'htmlAndMathml',
  };
}

/** One formula as HTML; a formula KaTeX can't read comes back as its error span (.katex-error), never thrown. */
export function texHtml(tex: string, display: boolean, macros: Macros): string {
  const k = `${display ? 'D' : 'I'}\u0000${JSON.stringify(macros)}\u0000${tex}`;
  let html = cache.get(k);
  if (html === undefined) {
    html = katex.renderToString(tex, options(display, macros, false));
    if (cache.size > 4000) cache.clear();
    cache.set(k, html);
  }
  return html;
}

/** Whether KaTeX reads the formula. */
export function texOk(tex: string, macros: Macros): boolean {
  try {
    katex.renderToString(tex, options(false, macros, true));
    return true;
  } catch {
    return false;
  }
}

/**
 * A chain `A = B = C` as `['A', '= B', '= C']`, so a narrow screen can wrap
 * it before each `=` (only at signs outside braces). A line that joins
 * relations with `\text{ or }` / `\text{ and }` wraps before those words
 * instead, keeping each pair whole; a `\begin…` block stays one piece.
 * Ported from the curriculum's tools/build_preview.py (split_chain).
 */
export function splitChain(tex: string): string[] {
  if (tex.includes('\\begin')) return [tex];
  for (const word of ['or', 'and']) {
    const pieces = tex.split(new RegExp(`(?=\\\\text\\{\\s*${word}\\s*\\})`)).map((p) => p.trim()).filter(Boolean);
    if (pieces.length > 1) return pieces;
  }
  const parts: string[] = [];
  let depth = 0;
  let cur = '';
  let i = 0;
  while (i < tex.length) {
    const m = /^\\([a-zA-Z]+|.)/.exec(tex.slice(i));
    if (m) {
      // A command: copied whole.
      cur += m[0];
      i += m[0].length;
      continue;
    }
    const c = tex[i]!;
    depth += (c === '{' ? 1 : 0) - (c === '}' ? 1 : 0);
    if (c === '=' && depth === 0 && cur.trim()) {
      parts.push(cur.trim());
      cur = '=';
    } else cur += c;
    i++;
  }
  return [...parts, cur.trim()];
}

/** Text with `\( \)` and `\[ \]` maths and `**bold**`, as pieces in order. */
export type Piece = { kind: 'text'; text: string; bold: boolean } | { kind: 'math'; tex: string; display: boolean; bold: boolean; tail: string };

const SEGMENT = /(\\\([\s\S]*?\\\)|\\\[[\s\S]*?\\\]|\*\*)/;

export function pieces(src: string): Piece[] {
  const out: Piece[] = [];
  let bold = false;
  src.split(SEGMENT).forEach((part, i) => {
    if (!part) return;
    if (i % 2 === 0) {
      // Text. Punctuation right after a short inline formula stays on its line (below).
      const last = out[out.length - 1];
      const m = /^[.,;:!?)]+/.exec(part);
      if (last?.kind === 'math' && !last.display && m) {
        last.tail = m[0];
        part = part.slice(m[0].length);
        if (!part) return;
      }
      out.push({ kind: 'text', text: part, bold });
    } else if (part === '**') bold = !bold;
    else out.push({ kind: 'math', tex: part.slice(2, -2).trim(), display: part.startsWith('\\['), bold, tail: '' });
  });
  return out;
}

/** A paragraph that is one displayed formula `\[ … \]`. */
export function displayOnly(src: string): string | null {
  const m = /^\\\[([\s\S]*)\\\]$/.exec(src.trim());
  return m && !m[1]!.includes('\\]') ? m[1]!.trim() : null;
}

/** A worked line's `math`, one `\( … \)`: its TeX, or null when it is text. */
export function inlineOnly(src: string): string | null {
  const m = /^\\\(([\s\S]*)\\\)$/.exec(src.trim());
  return m && !m[1]!.includes('\\)') ? m[1]!.trim() : null;
}
