// The landing page's markup, written once for every language: render(lang)
// gives the whole page for 'en', 'uz' or 'ru'. vite.config.js calls it for
// index.html, uz/index.html and ru/index.html. The words are in ./i18n, the
// facts that don't change with the language in ./data.js.
//
// Words from the dictionaries are our own and may hold a little markup (<em>,
// <a>); everything else that goes into the page is escaped.

import {
  APP, BRANCHES, CONTACT, DECREE, HERO, LANGS, OCTOBER, PRICES, RESULTS, SAT_DATES, SAT_REGISTRATION, SIGN_IN, SIGN_UP, SITE, STORIES, TEACHERS,
} from './data.js';
import en from './i18n/en.js';
import ru from './i18n/ru.js';
import uz from './i18n/uz.js';

const WORDS = { en, uz, ru };
// Locales for numbers and dates: day-first dates in English too (Uzbekistan
// writes 13 March, not March 13).
const NUM = { en: 'en-US', uz: 'uz-UZ', ru: 'ru-RU' };
const DAY = { en: 'en-GB', uz: 'uz-UZ', ru: 'ru-RU' };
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
const fill = (s, vars) => s.replace(/\{(\w+)\}/g, (_, k) => (k in vars ? vars[k] : `{${k}}`));
// Words that change with a count: a string, or one form per plural category.
const counted = (w, n, lang) => (typeof w === 'string' ? w : w[new Intl.PluralRules(lang).select(n)] || w.other);

// The SATMAKON shield (app/src/components/brand/shield.ts), in currentColor.
let clipN = 0;
function shield(cls = '') {
  const id = `shield-clip-${++clipN}`;
  return `<svg class="shield ${cls}" viewBox="0 0 1669 2000" aria-hidden="true" focusable="false"><defs><clipPath id="${id}"><path d="M140 0H1529V1170C1529 1555 1220 1860 835 1860C450 1860 140 1555 140 1170Z"/></clipPath></defs><g fill="currentColor"><path fill-rule="evenodd" d="M58 0H1611Q1669 0 1669 58V1170C1669 1640 1295 2000 835 2000C375 2000 0 1640 0 1170V58Q0 0 58 0ZM65 65V1170C65 1600 410 1935 835 1935C1260 1935 1604 1600 1604 1170V65Z"/><path fill-rule="evenodd" d="M140 125H534V270H392V225H285V520H534V899L140 1082V871H290V903L392 857V621H140ZM637 125H1032V667L886 735V481H783V783L637 851Z M783 225V380H886V225ZM1135 125H1529V225H1383V503L1280 551V225H1135Z"/><path fill-rule="evenodd" clip-path="url(#${id})" d="M140 1193L783 894V2000H140ZM509 1185L466 1321L322 1320L439 1403L394 1538L509 1453L624 1538L578 1403L696 1320L552 1321ZM886 845L1032 777V2000H886ZM1135 730L1280 662V2000H1135ZM1383 613L1529 546V2000H1383Z"/></g></svg>`;
}

const arrow = '<svg class="arr" viewBox="0 0 20 20" aria-hidden="true" focusable="false"><path d="M3.5 10h12M11 5.5l4.5 4.5-4.5 4.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const out = '<svg class="arr" viewBox="0 0 20 20" aria-hidden="true" focusable="false"><path d="M6 14 14 6M7.5 6H14v6.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const tick = '<svg class="tick" viewBox="0 0 20 20" aria-hidden="true" focusable="false"><path d="m4.5 10.5 3.5 3.5 7.5-8" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>';

function brand(t, home) {
  return `<a class="brand" href="${home}" aria-label="SATMAKON, ${esc(t.nav.home)}">${shield()}<span class="brand-name">SATMAKON</span></a>`;
}

function langLinks(lang, cls) {
  return `<ul class="${cls}">${LANGS.map((l) => `<li><a href="${l.path}" hreflang="${l.code}" lang="${l.code}"${l.code === lang ? ' aria-current="page"' : ''} title="${esc(l.name)}">${l.label}</a></li>`).join('')}</ul>`;
}

function header(t, lang, home) {
  const links = [
    ['#how', t.nav.how], ['#universities', t.nav.universities], ['#test-day', t.nav.test], ['#results', t.nav.results], ['#classes', t.nav.classes],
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

function hero(t) {
  const video = HERO.video
    ? `<video class="hero-video" muted playsinline loop preload="none" poster="${HERO.poster}" data-hero-video aria-hidden="true">${HERO.sources.map((s) => `<source src="${s.src}" type="${s.type}"${s.media ? ` media="${s.media}"` : ''}>`).join('')}</video>`
    : '';
  const poster = HERO.poster ? `<img class="hero-poster" src="${HERO.poster}" alt="" width="1920" height="1080" fetchpriority="high" decoding="async">` : '';
  return `
<section class="hero on-night" aria-labelledby="hero-title">
  <div class="hero-media" aria-hidden="true">${poster}${video}</div>
  <div class="hero-in wrap">
    <h1 class="hero-title" id="hero-title">${t.hero.title} <em>${t.hero.em}</em></h1>
    <p class="hero-sub">${t.hero.sub}</p>
    <div class="hero-actions">
      <a class="btn btn-light btn-lg" href="${SIGN_UP}">${t.hero.start}${arrow}</a>
      <a class="hero-link" href="#universities">${t.hero.find}</a>
    </div>
    <p class="hero-note">${t.hero.note}</p>
  </div>
  <div class="hero-index wrap" data-index hidden>
    <div class="index-in">
      <p class="index-label" id="index-label">${t.hero.indexLabel}</p>
      <ul class="index-list" aria-labelledby="index-label" data-index-list></ul>
    </div>
  </div>
</section>`;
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
      <div class="finder-box">
        <label class="finder-label" for="uni-q">${L.label}</label>
        <div class="finder-field">
          <svg class="finder-glass" viewBox="0 0 20 20" aria-hidden="true" focusable="false"><circle cx="8.5" cy="8.5" r="5.5" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="m13 13 4 4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>
          <input id="uni-q" class="finder-input" type="text" inputmode="search" enterkeyhint="search" autocomplete="off" autocapitalize="off" spellcheck="false"
            role="combobox" aria-expanded="false" aria-controls="uni-list" aria-autocomplete="list" placeholder="${esc(L.placeholder)}" data-finder-input>
          <ul class="finder-list" id="uni-list" role="listbox" aria-label="${esc(L.label)}" hidden data-finder-list></ul>
        </div>
        <p class="finder-picks" data-finder-picks hidden><span class="finder-picks-label">${L.try}</span></p>
        <p class="finder-status" role="status" data-finder-status></p>
      </div>
      <article class="uni" data-uni hidden aria-live="polite"></article>
    </div>
  </div>
</section>`;
}

function how(t) {
  const H = t.how;
  const shots = ['dream', 'roadmap', 'lesson', 'test'];
  const steps = H.steps.map((s, i) => `
      <li class="step">
        <figure class="shot"><img src="/shots/${shots[i]}.webp" alt="${esc(s.alt)}" width="1600" height="1000" loading="lazy" decoding="async"></figure>
        <div class="step-text">
          <p class="step-n" aria-hidden="true">${i + 1}</p>
          <h3>${s.t}</h3>
          <p>${s.b}</p>
        </div>
      </li>`).join('');
  return `
<section class="sec how" id="how" aria-labelledby="how-title">
  <div class="wrap">
    <header class="sec-head">
      <p class="kicker">${H.kicker}</p>
      <h2 id="how-title">${H.title}</h2>
    </header>
    <ol class="steps">${steps}
    </ol>
  </div>
</section>`;
}

function dates(t, lang) {
  const today = new Date().toISOString().slice(0, 10);
  const fmt = new Intl.DateTimeFormat(DAY[lang], { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  return SAT_DATES.filter((d) => d >= today)
    .map((d) => `<li data-date="${d}"><time datetime="${d}">${esc(t.test.dateFormat ? t.test.dateFormat(d) : fmt.format(new Date(`${d}T00:00:00Z`)))}</time><span class="dates-in" data-days></span></li>`)
    .join('');
}

function tryQuestion(t) {
  const T = t.test.try;
  const choices = (q) => q.choices.map((c, i) => {
    const letter = 'ABCD'[i];
    return `<li><button class="bb-choice" type="button" data-choice="${letter}" aria-pressed="false"><span class="bb-letter" aria-hidden="true">${letter}</span><span class="bb-text"><span class="sr">${letter}. </span>${c}</span></button></li>`;
  }).join('');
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
                <p class="bb-more">${T.more} <a href="${SIGN_UP}">${T.moreCta}</a></p>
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

function test(t, lang) {
  const T = t.test;
  const rows = T.table.rows.map((r) => `<tr><th scope="row">${r[0]}</th><td>${r[1]}</td><td>${r[2]}</td></tr>`).join('');
  return `
<section class="sec sec-tint test" id="test-day" aria-labelledby="test-title">
  <div class="wrap">
    <header class="sec-head">
      <p class="kicker">${T.kicker}</p>
      <h2 id="test-title">${T.title}</h2>
      <p class="lede">${T.lede}</p>
    </header>
    <div class="test-grid">
      <div class="test-facts">
        <table class="fmt">
          <thead><tr><td></td><th scope="col">${T.table.rw}</th><th scope="col">${T.table.math}</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
        <p class="fmt-foot">${T.total}</p>
        <p class="fmt-tools">${T.tools}</p>
        <div class="dates" data-dates>
          <h3>${T.datesTitle}</h3>
          <ul class="dates-list">${dates(t, lang)}</ul>
          <p class="dates-reg"><a href="${SAT_REGISTRATION}" rel="noopener" target="_blank">${T.register}${out}</a></p>
        </div>
      </div>
      ${tryQuestion(t)}
    </div>
  </div>
</section>`;
}

function bank(t) {
  const B = t.bank;
  return `
<section class="sec bank" id="practice" aria-labelledby="bank-title">
  <div class="wrap bank-grid">
    <div class="bank-copy">
      <header class="sec-head">
        <p class="kicker">${B.kicker}</p>
        <h2 id="bank-title">${B.title}</h2>
        <p class="lede">${B.lede}</p>
      </header>
      <ul class="points">${B.points.map((p) => `<li>${p}</li>`).join('')}</ul>
      <p class="aside">${B.note}</p>
    </div>
    <figure class="shot shot-tall"><img src="/shots/analytics.webp" alt="${esc(B.alt)}" width="1200" height="1224" loading="lazy" decoding="async"></figure>
  </div>
</section>`;
}

function inside(t) {
  const I = t.inside;
  const item = (k) => `<li class="feat"><h3>${I.items[k].t}</h3><p>${I.items[k].b}</p></li>`;
  return `
<section class="sec inside on-night" aria-labelledby="inside-title">
  <div class="wrap">
    <header class="sec-head">
      <p class="kicker">${I.kicker}</p>
      <h2 id="inside-title">${I.title}</h2>
    </header>
    <div class="inside-grid">
      <figure class="shot shot-dark inside-arena"><img src="/shots/arena.webp" alt="${esc(I.arenaAlt)}" width="1600" height="1000" loading="lazy" decoding="async"></figure>
      <ul class="feats">${['arena', 'words', 'competitions', 'library', 'universities', 'progress'].map(item).join('')}</ul>
    </div>
  </div>
</section>`;
}

function free(t) {
  const F = t.free;
  const cell = (v) => (v === true ? `<span class="yes">${tick}<span class="sr">${F.yes}</span></span>` : v === false ? `<span class="no" aria-hidden="true"></span><span class="sr">${F.no}</span>` : v);
  const rows = F.rows.map((r) => `<tr><th scope="row">${r[0]}</th><td>${cell(r[1])}</td><td>${cell(r[2])}</td></tr>`).join('');
  return `
<section class="sec free" id="free" aria-labelledby="free-title">
  <div class="wrap">
    <header class="sec-head">
      <p class="kicker">${F.kicker}</p>
      <h2 id="free-title">${F.title}</h2>
      <p class="lede">${F.lede}</p>
    </header>
    <div class="plans-wrap">
      <table class="plans">
        <thead><tr><td></td><th scope="col"><span class="plan-name">${F.cols[0]}</span><span class="plan-price">${F.prices[0]}</span></th><th scope="col" class="plan-school"><span class="plan-name">${F.cols[1]}</span><span class="plan-price">${F.prices[1]}</span></th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
    </div>
    <p class="aside">${F.note}</p>
    <div class="actions">
      <a class="btn btn-solid" href="${SIGN_UP}">${F.start}${arrow}</a>
      <a class="btn btn-line" href="#classes">${F.school}</a>
    </div>
  </div>
</section>`;
}

function school(t, lang) {
  const S = t.school;
  const num = new Intl.NumberFormat(NUM[lang]);
  const board = OCTOBER.map(([name, score]) => `<li><span class="board-name">${esc(name)}</span><span class="board-score">${score}</span></li>`).join('');
  const stories = STORIES.map((s) => `
        <li class="story">
          <p class="story-jump"><span class="story-from" aria-hidden="true">${s.from}</span><span class="story-to-mark" aria-hidden="true">${arrow}</span><span class="story-to" aria-hidden="true">${s.to}</span><span class="sr">${fill(S.storyJump, { from: s.from, to: s.to })}</span></p>
          <blockquote><p>${t.stories[s.key]}</p></blockquote>
          <p class="story-by"><span>${esc(s.name)}</span><span class="story-uni">${esc(s.uni)}</span></p>
        </li>`).join('');
  const results = RESULTS.map((r) => `<li><img src="/school/results/${r.file}.webp" alt="${esc(fill(S.resultAlt, { name: r.name, score: r.score }))}" width="480" height="600" loading="lazy" decoding="async"></li>`).join('');
  const score = (p) => {
    const parts = [];
    if (p.total) parts.push(`<span class="t-total">${p.total}</span>`);
    if (p.math) parts.push(fill(S.math, { n: p.math }));
    if (p.english) parts.push(fill(S.english, { n: p.english }));
    return parts.join('<span class="t-sep" aria-hidden="true"></span><span class="sr">, </span>');
  };
  const teachers = TEACHERS.map((p) => `
        <li class="teacher">
          <img src="/school/teachers/${p.file}.webp" alt="" width="400" height="500" loading="lazy" decoding="async">
          <p class="t-name">${esc(p.name)}</p>
          <p class="t-score">${score(p)}</p>
          ${p.role ? `<p class="t-role">${S.roles[p.role]}</p>` : ''}
        </li>`).join('');
  return `
<section class="school on-school" id="school" aria-labelledby="school-title">
  <div class="wrap">
    <header class="sec-head">
      <p class="kicker">${S.kicker}</p>
      <h2 id="school-title">${S.title}</h2>
      <p class="lede">${S.lede}</p>
    </header>

    <div class="october" id="results">
      <div class="october-head">
        <p class="october-date">${S.october.date}</p>
        <p class="october-big"><span class="october-n">${num.format(OCTOBER.length)}</span><span class="october-text">${counted(S.october.text, OCTOBER.length, lang)}</span></p>
      </div>
      <ol class="board">${board}</ol>
    </div>

    <div class="stories-block">
      <h3 class="sub-title">${S.storiesTitle}</h3>
      <ul class="stories">${stories}
      </ul>
    </div>

    <div class="wall-block">
      <div class="wall-head">
        <h3 class="sub-title">${S.wallTitle}</h3>
        <div class="wall-nav" data-wall-nav hidden>
          <button type="button" class="round" data-wall="-1" aria-label="${esc(S.prev)}"><svg viewBox="0 0 20 20" aria-hidden="true" focusable="false"><path d="M12.5 4.5 7 10l5.5 5.5" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
          <button type="button" class="round" data-wall="1" aria-label="${esc(S.next)}"><svg viewBox="0 0 20 20" aria-hidden="true" focusable="false"><path d="M7.5 4.5 13 10l-5.5 5.5" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
        </div>
      </div>
      <ul class="wall" data-wall-list tabindex="0" aria-label="${esc(S.wallTitle)}">${results}</ul>
    </div>

    <div class="teachers-block" id="teachers">
      <header class="teachers-head">
        <h3 class="sub-title">${S.teachersTitle}</h3>
        <p>${S.teachersLede}</p>
      </header>
      <ul class="faculty">${teachers}
      </ul>
    </div>

    <div class="uzb" id="uzbekistan">
      <h3 class="sub-title">${S.uzb.title}</h3>
      <ol class="uzb-list">${S.uzb.items.map((x) => `<li>${x}</li>`).join('')}</ol>
      <p class="uzb-link"><a href="${DECREE}" rel="noopener" target="_blank">${S.uzb.link}${out}</a></p>
    </div>
  </div>
</section>`;
}

function classes(t, lang) {
  const C = t.classes;
  const num = new Intl.NumberFormat(NUM[lang]);
  const formats = PRICES.map((f) => `
        <li class="format">
          <h3>${C.formats[f.key].name}</h3>
          <p class="format-sub">${C.formats[f.key].sub}</p>
          <ul class="tiers">${f.tiers.map((x) => `
            <li${x.popular ? ' class="tier-popular"' : ''}><span class="tier-name">${C.formats[f.key].tiers[x.key]}${x.popular ? ` <span class="tag">${C.popular}</span>` : ''}</span><span class="tier-price"><span class="tier-n">${num.format(x.price)}</span> ${C.perMonth}</span></li>`).join('')}
          </ul>
        </li>`).join('');
  const branches = BRANCHES.map((b) => `<li><span>${t.branches[b.key]}</span><a href="${b.map}" rel="noopener" target="_blank">${C.map}${out}</a></li>`).join('');
  return `
<section class="sec sec-tint classes" id="classes" aria-labelledby="classes-title">
  <div class="wrap">
    <header class="sec-head">
      <p class="kicker">${C.kicker}</p>
      <h2 id="classes-title">${C.title}</h2>
      <p class="lede">${C.lede}</p>
    </header>
    <ul class="formats">${formats}
    </ul>
    <div class="classes-notes">
      <p><strong>${C.guaranteeTitle}</strong> ${C.guarantee}</p>
      <p><strong>${C.payTitle}</strong> ${C.pay}</p>
    </div>
    <div class="visit">
      <div class="visit-where">
        <h3>${C.whereTitle}</h3>
        <ul class="branches">${branches}<li><span>${C.online}</span></li></ul>
      </div>
      <div class="visit-contact">
        <h3>${C.contactTitle}</h3>
        <p>${fill(C.contact, { bot: `<a href="${CONTACT.bot.url}" rel="noopener" target="_blank">${CONTACT.bot.handle}</a>`, phone: `<a href="tel:${CONTACT.tel}">${CONTACT.phone}</a>` })}</p>
        <div class="actions">
          <a class="btn btn-solid" href="${CONTACT.bot.url}" rel="noopener" target="_blank">${C.write}${out}</a>
          <a class="btn btn-line" href="tel:${CONTACT.tel}">${C.call}</a>
        </div>
      </div>
    </div>
  </div>
</section>`;
}

function faq(t) {
  const items = t.faq.items.map((x) => `
      <details class="qa"><summary><span>${x.q}</span><span class="qa-mark" aria-hidden="true"></span></summary><div class="qa-a">${x.a}</div></details>`).join('');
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

function climb(t) {
  const C = t.climb;
  return `
<section class="climb" id="climb" aria-labelledby="climb-title" data-climb>
  <div class="climb-stage" data-climb-stage>
    <canvas class="climb-canvas" aria-hidden="true" data-climb-canvas></canvas>
    <div class="climb-intro" data-climb-intro>
      <h2 id="climb-title">${C.title}</h2>
      <p class="climb-hint" data-climb-hint>${C.hint}</p>
    </div>
    <div class="climb-end" data-climb-end>
      <p class="climb-brand" data-climb-brand>${shield()}<span>SATMAKON</span></p>
      <a class="btn btn-light btn-lg" href="${SIGN_UP}">${C.cta}${arrow}</a>
      <p class="climb-note">${C.note}</p>
    </div>
  </div>
</section>`;
}

function footer(t, lang, home) {
  const F = t.footer;
  return `
<footer class="foot on-night">
  <div class="wrap foot-grid">
    <div class="foot-brand">
      ${brand(t, home)}
      <p>${F.tagline}</p>
    </div>
    <nav class="foot-col" aria-label="${esc(F.platform)}">
      <h2>${F.platform}</h2>
      <ul><li><a href="${SIGN_UP}">${t.nav.start}</a></li><li><a href="${SIGN_IN}">${t.nav.signIn}</a></li><li><a href="#universities">${t.nav.universities}</a></li><li><a href="#test-day">${t.nav.test}</a></li></ul>
    </nav>
    <nav class="foot-col" aria-label="${esc(F.school)}">
      <h2>${F.school}</h2>
      <ul><li><a href="#classes">${t.nav.classes}</a></li><li><a href="#results">${t.nav.results}</a></li><li><a href="#teachers">${F.teachers}</a></li><li><a href="${CONTACT.site.url}" rel="noopener" target="_blank">${CONTACT.site.label}</a></li></ul>
    </nav>
    <div class="foot-col">
      <h2>${F.contact}</h2>
      <ul>
        <li><a href="tel:${CONTACT.tel}">${CONTACT.phone}</a></li>
        <li><a href="${CONTACT.bot.url}" rel="noopener" target="_blank">Telegram ${CONTACT.bot.handle}</a></li>
        <li><a href="${CONTACT.telegram.url}" rel="noopener" target="_blank">${F.channel} ${CONTACT.telegram.handle}</a></li>
        <li><a href="${CONTACT.instagram.url}" rel="noopener" target="_blank">Instagram</a></li>
        <li><a href="${CONTACT.youtube.url}" rel="noopener" target="_blank">YouTube</a></li>
      </ul>
    </div>
  </div>
  <div class="wrap foot-legal">
    <p>${F.legal}</p>
    <div class="foot-end"><p>© ${new Date().getUTCFullYear()} SATMAKON</p><nav aria-label="${esc(t.nav.langLabel)}">${langLinks(lang, 'langs')}</nav></div>
  </div>
</footer>`;
}

// Words the page's script needs (the lookup, the countdown, the question):
// read from this JSON block, which the CSP lets through because it never runs.
function runtime(t, lang) {
  return JSON.stringify({ lang, num: NUM[lang], numAlt: NUM_ALT[lang], regions: regions(lang), app: APP, signUp: SIGN_UP, ...t.runtime }).replace(/</g, '\\u003c');
}

export function render(lang) {
  const t = WORDS[lang];
  if (!t) throw new Error(`no words for ${lang}`);
  clipN = 0;
  const me = LANGS.find((l) => l.code === lang);
  const home = me.path;
  const alternates = LANGS.map((l) => `<link rel="alternate" hreflang="${l.code}" href="${SITE}${l.path}">`).join('\n') + `\n<link rel="alternate" hreflang="x-default" href="${SITE}/">`;
  return `<!doctype html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="color-scheme" content="light dark">
<meta name="theme-color" content="#0b0916">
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
${how(t)}
${test(t, lang)}
${bank(t)}
${inside(t)}
${free(t)}
${school(t, lang)}
${classes(t, lang)}
${faq(t)}
${climb(t)}
</main>
${footer(t, lang, home)}
<script type="application/json" id="words">${runtime(t, lang)}</script>
</body>
</html>
`;
}
