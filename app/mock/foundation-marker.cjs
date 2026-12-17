// The mock's stand-in for the Foundation marker (the curriculum's private
// SymPy service, docs/marking.md): it reads the line syntax students type
// well enough to draw a preview and to mark the made-up course. A small
// parser (numbers, letters, + - * / ^, brackets, sqrt, ±), equivalence by
// trying numbers, a few form rules, and lists split at ";". The real marking
// is on the server; this only has to behave like it on simple answers.

const WORDS = { 'no solution': '\\text{no solution}', 'no solutions': '\\text{no solution}', 'all real numbers': '\\text{all real numbers}', 'any number': '\\text{all real numbers}', r: '\\mathbb{R}', 'ℝ': '\\mathbb{R}', 'infinitely many': '\\text{infinitely many}', yes: '\\text{yes}', no: '\\text{no}', none: '\\text{none}', '∅': '\\varnothing' };
const LIST_KINDS = new Set(['solutions', 'interval', 'pairs', 'values', 'points']);

class Unreadable extends Error {}

/** The typed line in a plain form: one minus sign, ^ for powers, sqrt for roots. */
function clean(src, kind) {
  let s = String(src).trim();
  s = s.replace(/[−–]/g, '-').replace(/\*\*/g, '^').replace(/²/g, '^2').replace(/³/g, '^3').replace(/[·×]/g, '*').replace(/[÷:]/g, '/');
  s = s.replace(/√/g, 'sqrt').replace(/π/g, 'pi').replace(/\+-/g, '±').replace(/≤/g, '<=').replace(/≥/g, '>=').replace(/≠/g, '!=').replace(/∞/g, 'oo').replace(/∪/g, ' U ');
  if (LIST_KINDS.has(kind) && /\d,\d/.test(s)) throw new Unreadable('Use ; between answers and a point in decimals.');
  if (!LIST_KINDS.has(kind)) s = s.replace(/(\d),(\d)/g, '$1.$2');
  const bad = /[^0-9a-zA-Zα-ωΑ-Ω+\-*/^()[\]{}.,;<>=!±|\s_₁₂]/.exec(s);
  if (bad) throw new Unreadable(`This sign can’t be read: ${bad[0]}`);
  let depth = 0;
  for (const c of s) {
    depth += '([{'.includes(c) ? 1 : ')]}'.includes(c) ? -1 : 0;
    if (depth < 0) break;
  }
  if (depth !== 0 && kind !== 'interval') throw new Unreadable('A bracket is not closed. Check the brackets.');
  return s;
}

// --- An expression: tokens, a tree, TeX and a value ---------------------
function tokens(s) {
  const out = [];
  let i = 0;
  while (i < s.length) {
    const c = s[i];
    if (/\s/.test(c)) { i++; continue; }
    const mixed = /^(\d+)\s+(\d+)\/(\d+)/.exec(s.slice(i));
    if (mixed) { out.push({ t: 'mixed', v: mixed.slice(1) }); i += mixed[0].length; continue; }
    const num = /^\d+(\.\d*\(\d+\)|\.\d+)?/.exec(s.slice(i));
    if (num) { out.push({ t: 'num', v: num[0] }); i += num[0].length; continue; }
    const fn = /^(sqrt|cbrt|abs|pi)/.exec(s.slice(i));
    if (fn) { out.push(fn[1] === 'pi' ? { t: 'var', v: 'pi' } : { t: 'fn', v: fn[1] }); i += fn[0].length; continue; }
    const name = /^[a-zA-Z](_?\d|[₁₂])?/.exec(s.slice(i));
    if (name) { out.push({ t: 'var', v: name[0] }); i += name[0].length; continue; }
    if ('+-*/^()[]±|'.includes(c)) { out.push({ t: c === '[' ? '(' : c === ']' ? ')' : c }); i++; continue; }
    throw new Unreadable(`This sign can’t be read here: ${c}`);
  }
  return out;
}

function parse(src) {
  const ts = tokens(src);
  let k = 0;
  const peek = () => ts[k];
  const take = (t) => (ts[k]?.t === t ? ts[k++] : null);
  const starts = (x) => x && (x.t === 'num' || x.t === 'mixed' || x.t === 'var' || x.t === 'fn' || x.t === '(');
  function expr() {
    let left = unary();
    for (;;) {
      if (take('+')) left = { op: '+', a: left, b: unary() };
      else if (take('-')) left = { op: '-', a: left, b: unary() };
      else return left;
    }
  }
  function unary() {
    if (take('-')) return { op: 'neg', a: unary() };
    if (take('+')) return unary();
    if (take('±')) return { op: 'pm', a: unary() };
    return term();
  }
  function term() {
    let left = power();
    for (;;) {
      if (take('*')) left = { op: '*', a: left, b: power() };
      else if (take('/')) left = { op: '/', a: left, b: power() };
      else if (starts(peek())) left = { op: '*', a: left, b: power(), implicit: true };
      else return left;
    }
  }
  function power() {
    const base = primary();
    if (take('^')) return { op: '^', a: base, b: take('-') ? { op: 'neg', a: primary() } : primary() };
    return base;
  }
  function primary() {
    const x = ts[k++];
    if (!x) throw new Unreadable('Something is missing at the end.');
    if (x.t === 'num') return { op: 'num', v: x.v };
    if (x.t === 'mixed') return { op: 'mixed', v: x.v };
    if (x.t === 'var') return { op: 'var', v: x.v };
    if (x.t === 'fn') {
      if (take('(')) {
        const a = expr();
        if (!take(')')) throw new Unreadable('A bracket is not closed. Check the brackets.');
        return { op: x.v, a };
      }
      return { op: x.v, a: power() };
    }
    if (x.t === '(') {
      const a = expr();
      if (!take(')')) throw new Unreadable('A bracket is not closed. Check the brackets.');
      return { op: 'group', a };
    }
    if (x.t === '|') {
      const a = expr();
      if (!take('|')) throw new Unreadable('Close the absolute value with |.');
      return { op: 'abs', a };
    }
    throw new Unreadable(`Something is missing before ${x.t}.`);
  }
  if (!ts.length) throw new Unreadable('Type an answer.');
  const tree = expr();
  if (k < ts.length) throw new Unreadable(`This can’t be read after ${ts[k - 1]?.v ?? ts[k - 1]?.t ?? 'the start'}.`);
  return tree;
}

function tex(n) {
  switch (n.op) {
    case 'num': {
      const rep = /^(\d+)\.(\d*)\((\d+)\)$/.exec(n.v);
      return rep ? `${rep[1]}.${rep[2]}\\overline{${rep[3]}}` : n.v;
    }
    case 'mixed': return `${n.v[0]}\\frac{${n.v[1]}}{${n.v[2]}}`;
    case 'var': return n.v === 'pi' ? '\\pi' : n.v.replace(/_?(\d)$/, '_{$1}').replace('₁', '_{1}').replace('₂', '_{2}');
    case 'group': return `\\left(${tex(n.a)}\\right)`;
    case 'neg': return `-${tex(n.a)}`;
    case 'pm': return `\\pm ${tex(n.a)}`;
    case '+': return `${tex(n.a)} + ${tex(n.b)}`;
    case '-': return `${tex(n.a)} - ${tex(n.b)}`;
    case '*': return n.implicit && n.b.op !== 'num' ? `${tex(n.a)}${tex(n.b)}` : `${tex(n.a)} \\cdot ${tex(n.b)}`;
    case '/': return `\\frac{${tex(n.a.op === 'group' ? n.a.a : n.a)}}{${tex(n.b.op === 'group' ? n.b.a : n.b)}}`;
    case '^': return `{${tex(n.a)}}^{${tex(n.b.op === 'group' ? n.b.a : n.b)}}`;
    case 'sqrt': return `\\sqrt{${tex(n.a.op === 'group' ? n.a.a : n.a)}}`;
    case 'cbrt': return `\\sqrt[3]{${tex(n.a.op === 'group' ? n.a.a : n.a)}}`;
    case 'abs': return `\\left|${tex(n.a.op === 'group' ? n.a.a : n.a)}\\right|`;
    default: return '';
  }
}

function value(n, env, sign = 1) {
  switch (n.op) {
    case 'num': {
      const rep = /^(\d+)\.(\d*)\((\d+)\)$/.exec(n.v);
      if (!rep) return Number(n.v);
      const [, w, f, r] = rep;
      return Number(w) + (Number(`${f}${r}`) - Number(f || 0)) / (10 ** f.length * (10 ** r.length - 1));
    }
    case 'mixed': return Number(n.v[0]) + Number(n.v[1]) / Number(n.v[2]);
    case 'var': return n.v === 'pi' ? Math.PI : env[n.v] ?? NaN;
    case 'group': return value(n.a, env, sign);
    case 'neg': return -value(n.a, env, sign);
    case 'pm': return sign * value(n.a, env, sign);
    case '+': return value(n.a, env, sign) + value(n.b, env, sign);
    case '-': return value(n.a, env, sign) - value(n.b, env, sign);
    case '*': return value(n.a, env, sign) * value(n.b, env, sign);
    case '/': return value(n.a, env, sign) / value(n.b, env, sign);
    case '^': return value(n.a, env, sign) ** value(n.b, env, sign);
    case 'sqrt': return Math.sqrt(value(n.a, env, sign));
    case 'cbrt': return Math.cbrt(value(n.a, env, sign));
    case 'abs': return Math.abs(value(n.a, env, sign));
    default: return NaN;
  }
}

const letters = (n, out = new Set()) => {
  if (n.op === 'var' && n.v !== 'pi') out.add(n.v);
  if (n.a) letters(n.a, out);
  if (n.b) letters(n.b, out);
  return out;
};
const has = (n, op) => n.op === op || (n.a && has(n.a, op)) || (n.b && has(n.b, op));
const size = (n) => 1 + (n.a ? size(n.a) : 0) + (n.b ? size(n.b) : 0);

/** Whether two trees are the same function of their letters (tried at a few points). */
function same(a, b) {
  const names = [...new Set([...letters(a), ...letters(b)])];
  for (let t = 0; t < 4; t++) {
    const env = Object.fromEntries(names.map((v, i) => [v, 1.37 + t * 0.91 + i * 0.53]));
    const x = value(a, env);
    const y = value(b, env);
    if (!Number.isFinite(x) || !Number.isFinite(y) || Math.abs(x - y) > 1e-7 * Math.max(1, Math.abs(x))) return false;
  }
  return true;
}

// --- The pieces of a line: relations and lists --------------------------
const REL = /(<=|>=|!=|=|<|>)/;
const REL_TEX = { '<=': '\\le', '>=': '\\ge', '!=': '\\ne', '=': '=', '<': '<', '>': '>' };

/** One piece (no ";"): a word, or expressions joined by relations. */
function pieceTex(p, kind) {
  const word = p.trim().toLowerCase();
  if (WORDS[word]) return WORDS[word];
  if (kind === 'interval' || kind === 'pairs' || kind === 'points') return looseTex(p);
  return p
    .split(REL)
    .map((x, i) => (i % 2 ? REL_TEX[x] : tex(parse(x))))
    .join(' ');
}

/** Intervals, pairs and points: drawn sign by sign (the real marker reads them properly). */
function looseTex(p) {
  return p
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\bU\b|\bor\b/g, ' \\cup ')
    .replace(/\boo\b|\binf\b/g, '\\infty')
    .replace(/<=/g, '\\le ')
    .replace(/>=/g, '\\ge ')
    .replace(/sqrt\(([^()]*)\)/g, '\\sqrt{$1}')
    .replace(/sqrt(\d+)/g, '\\sqrt{$1}')
    .replace(/\^(\d+)/g, '^{$1}')
    .replace(/;/g, ';\\,')
    .replace(/\{/g, '\\{')
    .replace(/\}/g, '\\}');
}

const split = (s) => {
  const out = [];
  let depth = 0;
  let cur = '';
  for (const c of s) {
    depth += '([{'.includes(c) ? 1 : ')]}'.includes(c) ? -1 : 0;
    if (c === ';' && depth === 0) out.push(cur), (cur = '');
    else cur += c;
  }
  return [...out, cur].map((x) => x.trim()).filter(Boolean);
};

/** The preview of a typed part: { read } or { message }. */
function read(kind, text) {
  if (!String(text).trim()) return { read: '' };
  try {
    const s = clean(text, kind);
    if (kind === 'sign' || kind === 'yesno') return /^(<|>|=|yes|no)$/i.test(s) ? { read: pieceTex(s.toLowerCase(), 'free').replace(/^<$/, '<') } : { message: kind === 'sign' ? 'Choose <, > or =.' : 'Choose yes or no.' };
    if (LIST_KINDS.has(kind)) return { read: split(s).map((p) => pieceTex(p, kind)).join(';\\ ') };
    return { read: pieceTex(s, kind) };
  } catch (e) {
    if (e instanceof Unreadable) return { message: e.message };
    throw e;
  }
}

// --- Marking -------------------------------------------------------------
/** A book answer in TeX, as a student would type it. */
function lineOf(src) {
  let s = String(src).replace(/\\\(|\\\)|\\\[|\\\]/g, '');
  for (let i = 0; i < 4; i++) s = s.replace(/\\frac\{([^{}]*)\}\{([^{}]*)\}/g, '($1)/($2)').replace(/\\sqrt\{([^{}]*)\}/g, 'sqrt($1)');
  return s.replace(/\\text\{([^{}]*)\}/g, '$1').replace(/\\cdot/g, '*').replace(/\\le\b/g, '<=').replace(/\\ge\b/g, '>=').replace(/\\pm\s*/g, '±').replace(/\\infty/g, 'oo').replace(/\\left|\\right|\\,|\\;|\\ /g, '').replace(/[{}]/g, '').trim();
}

/** A book answer's parts: its \( \) pieces, as many as the item has fields. */
function answerParts(answer, n) {
  const segs = [...String(answer).matchAll(/\\\(([\s\S]*?)\\\)/g)].map((m) => m[1]);
  if (n > 1 && segs.length === n) return segs.map(lineOf);
  return [lineOf(answer)];
}

const norm = (s) => String(s).toLowerCase().replace(/\s+/g, '').replace(/[−–]/g, '-').replace(/,/g, ';');
const FORM_WORDS = { expand: 'Open all the brackets.', factor: 'Write it as a product of factors.', reduce: 'Reduce the fraction.', simplify: 'Simplify it more.', value: 'Give the value as one number in simplest form.' };
const gcd = (a, b) => (b ? gcd(b, a % b) : Math.abs(a));

/** One part: right, form (with what is asked), wrong or unreadable (with why). */
function markPart(kind, form, typed, expected, accept, problem) {
  let s;
  try {
    s = clean(typed, kind);
  } catch (e) {
    if (e instanceof Unreadable) return { result: 'unreadable', message: e.message };
    throw e;
  }
  const shown = read(kind, typed);
  if (shown.message) return { result: 'unreadable', message: shown.message };
  const out = (result, message) => ({ result, read: shown.read, ...(message ? { message } : {}) });
  if (accept?.length) return out(accept.some((a) => norm(a) === norm(s)) ? 'right' : 'wrong');
  if (kind === 'sign' || kind === 'yesno' || kind === 'points' || kind === 'interval' || kind === 'pairs' || kind === 'line') return out(norm(s) === norm(expected) ? 'right' : 'wrong');
  if (kind === 'solutions' || kind === 'values') {
    const values = (line) => {
      const w = line.trim().toLowerCase();
      if (WORDS[w]) return [WORDS[w]];
      return split(line).flatMap((p) => {
        const rhs = p.split('=').pop();
        const tree = parse(rhs);
        return has(tree, 'pm') ? [value(tree, {}, 1), value(tree, {}, -1)] : [value(tree, {})];
      });
    };
    try {
      const a = values(s).map(String).sort();
      const b = values(expected).map(String).sort();
      return out(a.length === b.length && a.every((x, i) => (Number.isFinite(Number(x)) ? Math.abs(Number(x) - Number(b[i])) < 1e-9 : x === b[i])) ? 'right' : 'wrong');
    } catch {
      return { result: 'unreadable', message: 'This can’t be read. Separate the answers with ;' };
    }
  }
  // number and expression
  let mine;
  let want;
  try {
    mine = parse(s.replace(/^[a-z]\s*=/, ''));
    want = parse(clean(expected, kind).replace(/^[a-z]\s*=/, ''));
  } catch (e) {
    if (e instanceof Unreadable) return { result: 'unreadable', message: e.message };
    throw e;
  }
  if (!same(mine, want)) return out('wrong');
  if (form && form !== 'free' && problem && norm(s) === norm(lineOf(problem))) return out('form', FORM_WORDS[form] ?? 'Write it in the asked form.');
  if (kind === 'number') {
    const f = /^(-?\d+)\s*\/\s*(\d+)$/.exec(s.trim());
    if (f && (gcd(Number(f[1]), Number(f[2])) > 1 || Number(f[2]) === 1)) return out('form', 'Reduce the fraction.');
    return out('right');
  }
  if (form === 'expand' && has(mine, 'group')) return out('form', FORM_WORDS.expand);
  if (form === 'factor' && !has(mine, 'group') && has(want, 'group')) return out('form', FORM_WORDS.factor);
  if (form === 'simplify' && size(mine) > size(want) + 2) return out('form', FORM_WORDS.simplify);
  return out('right');
}

/** Marks an item: one mark per part, and the item's result (contract section 4). */
function mark(item, parts) {
  const fields = item.input?.parts ?? [{ kind: 'expression' }];
  const expected = answerParts(item.answer_corrected || item.answer || '', fields.length);
  const marks = fields.map((f, i) => markPart(f.kind, item.form, parts[i] ?? '', expected[i] ?? expected[0] ?? '', fields.length === 1 ? item.accept : null, fields.length === 1 ? item.problem : null));
  const results = marks.map((m) => m.result);
  const result = results.every((r) => r === 'right') ? 'right' : results.includes('unreadable') ? 'unreadable' : results.includes('form') ? 'form' : 'wrong';
  return { result, parts: marks };
}

module.exports = { read, mark, lineOf, answerParts };
