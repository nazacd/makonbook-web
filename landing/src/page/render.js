// The landing page's markup, written once for every language: render(lang)
// gives the whole page for 'en', 'uz' or 'ru'. vite.config.js calls it for
// index.html, uz/index.html and ru/index.html. The words are in ./i18n, the
// facts that don't change with the language in ./data.js.
//
// Words from the dictionaries are our own and may hold a little markup (<em>,
// <a>); everything else that goes into the page is escaped.

import { APP, LANGS, SIGN_IN, SIGN_UP, SITE } from './data.js';
import en from './i18n/en.js';
import ru from './i18n/ru.js';
import uz from './i18n/uz.js';

const WORDS = { en, uz, ru };
// Locales for numbers and dates: day-first dates in English too (Uzbekistan
// writes 13 March, not March 13).
const NUM = { en: 'en-US', uz: 'uz-UZ', ru: 'ru-RU' };
// Chrome carries no Uzbek locale data: there the page's script formats
// numbers as Russian does, which Uzbek shares (a space between thousands, a
// decimal comma), and names countries from REGIONS, written here by Node,
// which has every locale.
const NUM_ALT = { uz: 'ru-RU' };
function regions(lang) {
  if (lang !== 'uz') return undefined;
  const names = new Intl.DisplayNames([lang], { type: 'region', fallback: 'none' });
  const out = {};
  for (let a = 65; a <= 90; a++) {
    for (let b = 65; b <= 90; b++) {
      const code = String.fromCharCode(a, b);
      const name = names.of(code);
      if (name) out[code] = name.replace(/[‘’]/g, (c) => (c === '‘' ? 'ʻ' : 'ʼ'));
    }
  }
  return out;
}

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
// The SATMAKON shield (app/src/components/brand/shield.ts), in currentColor.
let clipN = 0;
function shield(cls = '') {
  const id = `shield-clip-${++clipN}`;
  return `<svg class="shield ${cls}" viewBox="0 0 1669 2000" aria-hidden="true" focusable="false"><defs><clipPath id="${id}"><path d="M140 0H1529V1170C1529 1555 1220 1860 835 1860C450 1860 140 1555 140 1170Z"/></clipPath></defs><g fill="currentColor"><path fill-rule="evenodd" d="M58 0H1611Q1669 0 1669 58V1170C1669 1640 1295 2000 835 2000C375 2000 0 1640 0 1170V58Q0 0 58 0ZM65 65V1170C65 1600 410 1935 835 1935C1260 1935 1604 1600 1604 1170V65Z"/><path fill-rule="evenodd" d="M140 125H534V270H392V225H285V520H534V899L140 1082V871H290V903L392 857V621H140ZM637 125H1032V667L886 735V481H783V783L637 851Z M783 225V380H886V225ZM1135 125H1529V225H1383V503L1280 551V225H1135Z"/><path fill-rule="evenodd" clip-path="url(#${id})" d="M140 1193L783 894V2000H140ZM509 1185L466 1321L322 1320L439 1403L394 1538L509 1453L624 1538L578 1403L696 1320L552 1321ZM886 845L1032 777V2000H886ZM1135 730L1280 662V2000H1135ZM1383 613L1529 546V2000H1383Z"/></g></svg>`;
}

const arrow =
  '<svg class="arr" viewBox="0 0 20 20" aria-hidden="true" focusable="false"><path d="M3.5 10h12M11 5.5l4.5 4.5-4.5 4.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
function brand(t, home) {
  return `<a class="brand" href="${home}" aria-label="SATMAKON, ${esc(t.nav.home)}">${shield()}<span class="brand-name">SATMAKON</span></a>`;
}

function langLinks(lang, cls) {
  return `<ul class="${cls}">${LANGS.map((l) => `<li><a href="${l.path}" hreflang="${l.code}" lang="${l.code}"${l.code === lang ? ' aria-current="page"' : ''} title="${esc(l.name)}">${l.label}</a></li>`).join('')}</ul>`;
}

function header(t, lang, home) {
  const links = [
    ['#universities', t.nav.universities],
    ['#practice', t.copy.practice],
    ['#plan', t.copy.road],
    ['#test-day', t.copy.mock],
  ];
  const nav = links.map(([href, label]) => `<li><a href="${href}">${label}</a></li>`).join('');
  return `
<header class="top" data-top data-tone="over">
  <div class="top-in wrap">
    ${brand(t, home)}
    <nav class="nav" aria-label="${esc(t.nav.label)}"><ul>${nav}</ul></nav>
    <div class="top-end">
      <nav aria-label="${esc(t.nav.langLabel)}">${langLinks(lang, 'langs')}</nav>
      <a class="signin" href="${SIGN_IN}">${t.nav.signIn}</a>
      <a class="btn btn-solid btn-sm" href="${SIGN_UP}">${t.nav.start}</a>
      <button class="menu-btn" type="button" aria-expanded="false" aria-controls="menu" data-menu-btn><span class="menu-bars" aria-hidden="true"></span><span class="sr">${t.nav.menu}</span></button>
    </div>
  </div>
  <div class="menu" id="menu" hidden data-menu>
    <nav aria-label="${esc(t.nav.label)}"><ul class="menu-links">${nav}<li><a href="#faq">${t.nav.faq}</a></li></ul></nav>
    <div class="menu-foot">
      <a class="btn btn-solid" href="${SIGN_UP}">${t.nav.start}</a>
      <a class="btn btn-line" href="${SIGN_IN}">${t.nav.signIn}</a>
      <nav aria-label="${esc(t.nav.langLabel)}">${langLinks(lang, 'langs langs-menu')}</nav>
    </div>
  </div>
</header>`;
}

function hero({ copy: c, runtime }) {
  return `<section class="hero on-night">
    <video muted playsinline loop preload="none" poster="/hero/morning.webp" data-hero-video aria-hidden="true"></video>
    <div class="wrap">
      <h1>${c.title} <em>${c.em}</em></h1>
      <p>${c.intro}</p>
      <div class="actions"><a class="btn" href="#practice">${c.start} ${arrow}</a>
        <a href="#universities">${c.explore} <span aria-hidden="true">↓</span></a></div>
    </div>
    <button id="film" aria-label="${runtime.play}" hidden><svg viewBox="0 0 24 24" width="20" aria-hidden="true"><path fill="currentColor" d="M7 4L20 12 7 20Z"/></svg></button>
  </section>`;
}

function slider(id, label, value) {
  return `<label class="score">${label}<output for="${id}">${value}</output>
    <input id="${id}" type="range" min="400" max="1600" step="10" value="${value}"></label>`;
}

function demos(t) {
  const c = t.copy;
  const heading = (label, title, body) => `<header><p class="kicker">${label}</p><h2>${title}</h2><p class="lede">${body}</p></header>`;
  const preview = (shot, label) =>
    `<button class="preview" data-shot aria-label="${c.zoom}: ${label}"><img loading="lazy" width="${shot === 'test' ? 1600 : 1200}" height="${shot === 'test' ? 1000 : 1224}" src="/shots/${shot}.webp" alt="${label}"><span>${c.zoom} ↗</span></button>`;
  return `
    <section class="sec sec-tint" id="practice"><div class="wrap pair">
      ${heading(c.practice, c.tryTitle, c.tryBody)}${tryQuestion(t)}
    </div></section>
    <section class="sec on-night" id="plan"><div class="wrap pair">
      <div>${heading(c.road, c.plan, c.planBody)}
        ${slider('current', c.now, 1000)}${slider('target', c.goal, 1400)}
      </div>
      <div class="route"><p id="level"></p><ol id="steps" aria-live="polite"></ol></div>
    </div></section>
    <section class="sec" id="test-day"><div class="wrap pair">
      <div>${heading(c.mock, c.testTitle, c.testBody)}<a id="trial" class="btn btn-solid" href="${APP}/level-check">${c.trial} ${arrow}</a></div>${preview('test', c.mock)}
    </div></section>
    <section class="words sec-tint"><div class="wrap pair">
      <img width="4" height="5" src="/hero/words.webp" loading="lazy" alt="">
      <div><p class="kicker">${c.words}</p><h2>${c.wordTitle}</h2>
        <div class="flash" lang="en" aria-live="polite"><small id="number"></small><h3 id="term"></h3>
          <p id="example"></p><p id="meaning" hidden></p></div>
        <div class="grades"><button class="btn btn-solid" id="reveal">${c.reveal}</button>
        <button class="btn btn-line" id="again" hidden>${c.again}</button>
        <button class="btn btn-solid" id="known" hidden>${c.known}</button>
        <button class="btn btn-solid" id="reset" hidden>${c.reset}</button></div>
      </div>
    </div></section>
    <section class="sec"><div class="wrap pair">
      ${heading(c.progress, c.results, c.insight)}${preview('analytics', c.progress)}
    </div></section>
    <dialog id="zoom"><button autofocus aria-label="${c.close}">×</button><img alt=""></dialog>`;
}

function finish(t, lang, home) {
  return `<section class="finish on-night sec"><img src="/hero/library.webp" loading="lazy" alt=""><div class="wrap">
    <h2>${t.copy.finish}</h2><a class="btn" href="${SIGN_UP}">${t.nav.start} ${arrow}</a>
    </div></section></main>
    <footer class="on-night"><div class="wrap">${brand(t, home)}
    ${langLinks(lang, 'langs')}<a href="${SIGN_IN}">${t.nav.signIn}</a>
    <a href="https://sat-makon.uz">sat-makon.uz ↗</a></div></footer>`;
}
function lookup(t) {
  const L = t.lookup;
  return `
<section class="sec lookup" id="universities" aria-labelledby="universities-title">
  <div class="wrap">
    <header class="sec-head">
      <p class="kicker">${L.kicker}</p>
      <h2 id="universities-title">${L.title}</h2>
      <p class="lede" data-lookup-lede>${L.lede}</p>
    </header>
    <div class="finder" data-finder>
      <div class="finder-box"><canvas id="earth" width="720" height="720" aria-hidden="true"></canvas><div class="search">
        <label class="finder-label" for="uni-q">${L.label}</label>
        <div class="finder-field">
          <svg class="finder-glass" viewBox="0 0 20 20" aria-hidden="true" focusable="false"><circle cx="8.5" cy="8.5" r="5.5" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="m13 13 4 4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>
          <input id="uni-q" class="finder-input" type="text" inputmode="search" enterkeyhint="search" autocomplete="off" autocapitalize="off" spellcheck="false"
            role="combobox" aria-expanded="false" aria-controls="uni-list" aria-autocomplete="list" placeholder="${esc(L.placeholder)}" data-finder-input>
          <ul class="finder-list" id="uni-list" role="listbox" aria-label="${esc(L.label)}" hidden data-finder-list></ul>
        </div>
        <p class="finder-picks" data-finder-picks hidden></p>
        <p class="finder-status" role="status" data-finder-status></p></div>
      </div>
      <article class="uni" data-uni hidden aria-live="polite"></article>
    </div>
  </div>
</section>`;
}

function tryQuestion(t) {
  const T = t.test.try;
  const choices = (q) =>
    q.choices
      .map((c, i) => {
        const letter = 'ABCD'[i];
        return `<li><button class="bb-choice" type="button" data-choice="${letter}" aria-pressed="false"><span class="bb-letter" aria-hidden="true">${letter}</span><span class="bb-text"><span class="sr">${letter}. </span>${c}</span></button></li>`;
      })
      .join('');
  const q = (key, part) => `
        <div class="bb-q" data-q="${key}" data-answer="${part.answer}"${key === 'math' ? '' : ' hidden'} role="tabpanel" id="try-${key}" aria-labelledby="try-tab-${key}">
          <div class="bb-bar"><span>${part.module}</span><span class="bb-tools" aria-hidden="true">${part.tools}</span></div>
          <div class="bb-body${part.passage ? ' bb-split' : ''}">
            ${part.passage ? `<div class="bb-passage"><p>${part.passage}</p></div>` : ''}
            <div class="bb-main">
              <div class="bb-qhead"><span class="bb-num">${part.number}</span><span class="bb-mark"><svg viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path d="M4 2.5h8v11l-4-3-4 3z" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/></svg>${T.mark}</span></div>
              <p class="bb-stem">${part.stem}</p>
              <ul class="bb-choices">${choices(part)}</ul>
              <div class="bb-explain" data-explain hidden>
                <p class="bb-verdict" data-verdict></p>
                <p class="bb-why" data-why></p>

              </div>
              <template data-why-for>${part.why.map((w, i) => `<p data-for="${'ABCD'[i]}">${w}</p>`).join('')}</template>
            </div>
          </div>
        </div>`;
  return `
    <div class="try" data-try>
      <div class="try-head">
        <h3>${T.title}</h3>
        <div class="try-tabs" role="tablist" aria-label="${esc(T.title)}">
          <button type="button" role="tab" id="try-tab-math" aria-controls="try-math" aria-selected="true" data-tab="math">${T.tabs.math}</button>
          <button type="button" role="tab" id="try-tab-rw" aria-controls="try-rw" aria-selected="false" tabindex="-1" data-tab="rw">${T.tabs.rw}</button>
        </div>
      </div>
      <div class="bb">${q('math', T.math)}${q('rw', T.rw)}
      </div>
      <p class="sr" role="status" data-try-status></p>
    </div>`;
}

function faq(t) {
  const items = t.faq.items
    .map(
      (x) => `
      <details class="qa"><summary><span>${x.q}</span><span class="qa-mark" aria-hidden="true"></span></summary><div class="qa-a">${x.a}</div></details>`,
    )
    .join('');
  return `
<section class="sec faq" id="faq" aria-labelledby="faq-title">
  <div class="wrap faq-grid">
    <header class="sec-head">
      <p class="kicker">${t.faq.kicker}</p>
      <h2 id="faq-title">${t.faq.title}</h2>
    </header>
    <div class="qas">${items}
    </div>
  </div>
</section>`;
}

function runtime(t, lang) {
  return JSON.stringify({ lang, num: NUM[lang], numAlt: NUM_ALT[lang], regions: regions(lang), app: APP, signUp: SIGN_UP, ...t.runtime }).replace(
    /</g,
    '\\u003c',
  );
}

export function render(lang) {
  const t = WORDS[lang];
  if (!t) throw new Error(`no words for ${lang}`);
  clipN = 0;
  const me = LANGS.find((l) => l.code === lang);
  const home = me.path;
  const alternates =
    LANGS.map((l) => `<link rel="alternate" hreflang="${l.code}" href="${SITE}${l.path}">`).join('\n') +
    `\n<link rel="alternate" hreflang="x-default" href="${SITE}/">`;
  return `<!doctype html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="color-scheme" content="light dark">
<meta name="theme-color" content="#20094a">
<title>${esc(t.meta.title)}</title>
<meta name="description" content="${esc(t.meta.description)}">
<link rel="canonical" href="${SITE}${home}">
${alternates}
<meta property="og:type" content="website">
<meta property="og:site_name" content="SATMAKON">
<meta property="og:title" content="${esc(t.meta.title)}">
<meta property="og:description" content="${esc(t.meta.description)}">
<meta property="og:url" content="${SITE}${home}">
<meta property="og:image" content="${SITE}/og.jpg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:locale" content="${me.og}">
<meta name="twitter:card" content="summary_large_image">
<link rel="preload" as="image" href="/hero/morning.webp">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="icon" href="/favicon.png" type="image/png" sizes="64x64">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Geist:wght@400..700&family=Source+Serif+4:ital,opsz,wght@0,8..60,400..700;1,8..60,400..600&display=swap">
<link rel="stylesheet" href="/src/styles.css">
<script type="module" src="/src/main.js"></script>
</head>
<body>
<a class="skip" href="#main">${t.skip}</a>
${header(t, lang, home)}
<main id="main">
${hero(t)}
${lookup(t)}

${demos(t)}
${faq(t)}
${finish(t, lang, home)}
<script type="application/json" id="words">${runtime(t, lang)}</script>
</body>
</html>
`;
}
