// Draws the climb's formulas and symbols (src/climb.js: FORMULAS and SYMS)
// with MathJax, once, when the page is built, into src/formulas.json
// (git-ignored): { tex: { svg, w, h } }, white SVG sized in pixels. The page
// used to load MathJax (2 MB) in the browser to do the same.
import { readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const code = await readFile(join(root, 'src', 'climb.js'), 'utf8');

// The two lists, read from the scene's own source so they can't drift apart.
function array(start, end) {
  const i = code.indexOf(start);
  const j = code.indexOf(end, i);
  if (i < 0 || j < 0) throw new Error(`formulas: can't find ${start} in src/climb.js`);
  return new Function(`return ${code.slice(i + start.length - 1, j + end.indexOf(']') + 1)}`)();
}
const formulas = array('var FORMULAS = [', '].map(').map((f) => f[0]);
const symbols = array('var SYMS = [', '\n  ];').filter((s) => s[4]).map((s) => s[4]);

const require = createRequire(import.meta.url);
const MJ = await require('mathjax').init({ loader: { load: ['input/tex', 'output/svg'] }, svg: { fontCache: 'none' } });
const adaptor = MJ.startup.adaptor;

// MathJax sizes in ex; the scene drew them at 26 px to the ex.
const PX = 26;
const out = {};
for (const tex of [...new Set([...formulas, ...symbols])]) {
  const svg = adaptor.innerHTML(MJ.tex2svg(tex, { display: false }));
  if (svg.includes('data-mml-node="merror"')) throw new Error(`formulas: MathJax can't read ${tex}`);
  const w = parseFloat(/ width="([\d.]+)ex"/.exec(svg)?.[1]);
  const h = parseFloat(/ height="([\d.]+)ex"/.exec(svg)?.[1]);
  if (!w || !h) throw new Error(`formulas: no size for ${tex}`);
  let s = svg
    .replace(/ width="[\d.]+ex"/, ` width="${(w * PX).toFixed(1)}px"`)
    .replace(/ height="[\d.]+ex"/, ` height="${(h * PX).toFixed(1)}px"`)
    .replace(/ style="[^"]*"/, '')
    .replace(/currentColor/g, '#fff')
    .replace(/ (data-[a-z-]+|role|focusable)="[^"]*"/g, '');
  if (!/xmlns="http:\/\/www\.w3\.org\/2000\/svg"/.test(s)) s = s.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
  out[tex] = { svg: s, w: Math.round(w * PX * 10) / 10, h: Math.round(h * PX * 10) / 10 };
}
await writeFile(join(root, 'src', 'formulas.json'), `${JSON.stringify(out)}\n`);
console.log(`formulas: ${Object.keys(out).length} drawn into src/formulas.json`);
