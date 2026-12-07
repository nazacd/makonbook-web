// The university lookup (#universities) and the hero's index of admitted
// ranges. Both read the API's list, GET /v1/universities: on this page's own
// origin, which the edge nginx passes to the API (deploy/nginx-web.conf); in
// development Vite's proxy does (vite.config.js). The figures are the
// app's: satRange, satMinimum and suggestedTarget are copies of
// app/src/api/universities.ts, so the target named here is the one the
// student's onboarding starts from.

const SCALE = [400, 1600];
// The hero's index, by the names people call them; the first four show on
// phones.
const INDEX = [
  ['massachusetts-institute-of-technology', 'MIT'],
  ['harvard-university', 'Harvard'],
  ['university-of-chicago', 'UChicago'],
  ['new-york-university-nyu', 'NYU'],
  ['university-of-michigan', 'Michigan'],
];
// "For example" under the search box.
const PICKS = [
  ['massachusetts-institute-of-technology', 'MIT'],
  ['new-york-university-nyu', 'NYU'],
  ['university-of-cambridge', 'Cambridge'],
  ['university-of-michigan', 'Michigan'],
  ['westminster-international-university-in-tashkent', 'WIUT'],
];
const FIRST = 'massachusetts-institute-of-technology';

function satRange(sat) {
  const t = sat && sat.total;
  if (t && t.p25 != null && t.p75 != null) return { p25: t.p25, p75: t.p75 };
  const m = sat && sat.math;
  const r = sat && sat.rw;
  if (m && r && m.p25 != null && m.p75 != null && r.p25 != null && r.p75 != null) return { p25: m.p25 + r.p25, p75: m.p75 + r.p75 };
  return null;
}
// The year a record covers, as the collectors wrote it ("2024-25", "2027",
// "2027-fall", "2027 intake"): the academic year or the year alone.
function yearText(y) {
  const m = /^(\d{4})(?:-(\d{2}))?(?!\d)/.exec(String(y));
  if (!m) return String(y);
  return m[2] ? `${m[1]}–${m[2]}` : m[1];
}
const satMinimum = (sat) => (sat && sat.minimum && sat.minimum.total) ?? null;
function suggestedTarget(sat) {
  const r = satRange(sat);
  if (r) return Math.round((r.p25 + r.p75) / 20) * 10;
  const min = satMinimum(sat);
  return min != null ? Math.ceil(min / 10) * 10 : null;
}

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const fill = (s, vars) => s.replace(/\{(\w+)\}/g, (_, k) => (k in vars ? vars[k] : `{${k}}`));
// For matching: lower case, no accents, no apostrophes of any kind.
const fold = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/['ʻʼ‘’`]/g, '').toLowerCase();

let list = null;
export function universities() {
  if (!list) {
    list = fetch('/v1/universities', { headers: { Accept: 'application/json' } })
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json();
      })
      .then((d) => d.universities);
    list.catch(() => { list = null; });
  }
  return list;
}

export function setup(W) {
  const L = W.lookup;
  const loc = Intl.NumberFormat.supportedLocalesOf([W.num]).length ? W.num : W.numAlt || W.num;
  const num = new Intl.NumberFormat(loc);
  const pct = new Intl.NumberFormat(loc, { style: 'percent', maximumFractionDigits: 1 });
  const usd = new Intl.NumberFormat(loc, { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
  const plural = new Intl.PluralRules(W.lang);
  let regions = null;
  try {
    regions = new Intl.DisplayNames([W.lang], { type: 'region' });
  } catch {}
  // Uzbek's names come with the page (render.js, regions()); the browser's
  // own, where it has them, use ‘ for the okina, which is ʻ (U+02BB).
  const country = (code) => {
    if (W.regions && W.regions[code]) return W.regions[code];
    let n = code;
    try {
      n = (regions && regions.of(code)) || code;
    } catch {}
    return W.lang === 'uz' ? n.replace(/[‘’]/g, (c) => (c === '‘' ? 'ʻ' : 'ʼ')) : n;
  };
  const range = (r) => `${r.p25}–${r.p75}`;
  const pos = (v) => `${(((Math.min(Math.max(v, SCALE[0]), SCALE[1]) - SCALE[0]) / (SCALE[1] - SCALE[0])) * 100).toFixed(2)}%`;

  // ---- The hero's index ----
  function index(all) {
    const box = document.querySelector('[data-index]');
    const ul = box && box.querySelector('[data-index-list]');
    if (!ul) return;
    const byId = new Map(all.map((u) => [u.id, u]));
    const items = INDEX.map(([id, label]) => [byId.get(id), label]).filter(([u]) => u && satRange(u.sat));
    if (items.length < 4) return;
    ul.innerHTML = items.map(([u, label]) => `<li><a class="index-item" href="#universities" data-pick="${esc(u.id)}" aria-label="${esc(u.name)}: ${range(satRange(u.sat))}"><span class="ix-name" aria-hidden="true">${esc(label)}</span><span class="ix-range" aria-hidden="true">${range(satRange(u.sat))}</span></a></li>`).join('');
    box.hidden = false;
  }

  // ---- The lookup ----
  const root = document.querySelector('[data-finder]');
  if (!root) return { load: () => {}, index };
  const input = root.querySelector('[data-finder-input]');
  const listbox = root.querySelector('[data-finder-list]');
  const status = root.querySelector('[data-finder-status]');
  const picks = root.querySelector('[data-finder-picks]');
  const card = root.querySelector('[data-uni]');
  let all = null;
  let found = [];
  let active = -1;
  let loading = null;

  function load() {
    if (all) return Promise.resolve(all);
    if (!loading) {
      loading = universities()
        .then((u) => {
          all = u.map((x) => ({
            ...x,
            key: fold(`${x.short_name || ''} ${x.name} ${x.city || ''} ${country(x.country)} ${x.country === 'US' ? 'usa' : ''} ${x.country === 'GB' ? 'uk' : ''}`),
            short: fold(x.short_name),
          }));
          const count = document.querySelector('[data-lookup-lede] [data-count]');
          if (count) count.textContent = num.format(all.length);
          picks.insertAdjacentHTML('beforeend', PICKS.filter(([id]) => all.some((x) => x.id === id)).map(([id, label]) => `<button type="button" data-pick="${esc(id)}">${esc(label)}</button>`).join(''));
          picks.hidden = false;
          if (status.dataset.state === 'loading') say('');
          index(all);
          if (card.hidden) show(FIRST, false);
          return all;
        })
        .catch(() => {
          loading = null;
          say(L.off, 'off');
          status.insertAdjacentHTML('beforeend', ` <a class="prose-link" href="${esc(W.app)}">${esc(L.offCta)}</a>`);
          return null;
        });
    }
    return loading;
  }

  function say(text, state = '') {
    status.textContent = text;
    status.dataset.state = state;
  }

  // Best first: a short name or a whole name that is the query, then names
  // that start with it, then a word that does; ranked universities before
  // the rest, those with SAT figures a little ahead.
  function search(q) {
    const words = fold(q).split(/[\s,.-]+/).filter(Boolean);
    if (!words.length) return [];
    const whole = words.join(' ');
    const out = [];
    for (const u of all) {
      const k = u.key;
      if (!words.every((w) => k.includes(w))) continue;
      const name = fold(u.name);
      let s = 0;
      if (u.short === whole || name === whole) s += 1000;
      if (name.startsWith(whole) || u.short.startsWith(whole)) s += 400;
      if (words.every((w) => new RegExp(`(^|[\\s(])${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`).test(k))) s += 200;
      if (satRange(u.sat) || satMinimum(u.sat)) s += 60;
      s += u.qs && u.qs.rank ? Math.max(0, 1500 - u.qs.rank) / 30 : 0;
      out.push([s, u]);
    }
    return out.sort((a, b) => b[0] - a[0]).slice(0, 8).map((x) => x[1]);
  }

  function render() {
    if (!found.length) {
      close();
      return;
    }
    listbox.innerHTML = found.map((u, i) => {
      const r = satRange(u.sat);
      return `<li role="option" id="uni-opt-${i}" data-i="${i}" aria-selected="${i === active}"><span class="fl-name">${esc(u.name)}</span><span class="fl-place">${esc([u.city, country(u.country)].filter(Boolean).join(', '))}</span>${r ? `<span class="fl-range">${range(r)}</span>` : ''}</li>`;
    }).join('');
    listbox.hidden = false;
    input.setAttribute('aria-expanded', 'true');
    if (active >= 0) {
      input.setAttribute('aria-activedescendant', `uni-opt-${active}`);
      const el = listbox.children[active];
      if (el) el.scrollIntoView({ block: 'nearest' });
    } else input.removeAttribute('aria-activedescendant');
  }

  function close() {
    listbox.hidden = true;
    input.setAttribute('aria-expanded', 'false');
    input.removeAttribute('aria-activedescendant');
    active = -1;
  }

  function query() {
    const q = input.value.trim();
    if (!all) {
      if (q) say(L.loading, 'loading');
      load().then((a) => a && input.value.trim() && query());
      return;
    }
    found = q ? search(q) : [];
    active = found.length ? 0 : -1;
    render();
    if (!q) say('');
    else if (!found.length) say(L.empty);
    else say(fill(L.found[plural.select(found.length)] || L.found.other, { n: num.format(found.length) }));
  }

  function choose(u) {
    input.value = u.short_name || u.name;
    close();
    say('');
    show(u.id, true);
  }

  input.addEventListener('focus', () => load(), { once: true });
  input.addEventListener('input', query);
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      if (listbox.hidden) {
        if (input.value.trim()) query();
        return;
      }
      e.preventDefault();
      const n = found.length;
      active = (active + (e.key === 'ArrowDown' ? 1 : -1) + n) % n;
      render();
    } else if (e.key === 'Enter') {
      if (!listbox.hidden && found[active]) {
        e.preventDefault();
        choose(found[active]);
      }
    } else if (e.key === 'Escape') {
      if (!listbox.hidden) {
        e.preventDefault();
        close();
      } else if (input.value) input.value = '';
    }
  });
  input.addEventListener('blur', () => setTimeout(close, 120));
  listbox.addEventListener('mousedown', (e) => e.preventDefault());
  listbox.addEventListener('click', (e) => {
    const li = e.target.closest('li[data-i]');
    if (li) choose(found[Number(li.dataset.i)]);
  });
  document.addEventListener('click', (e) => {
    const a = e.target.closest('[data-pick]');
    if (!a) return;
    e.preventDefault();
    load().then((ok) => {
      if (!ok) return;
      const u = all.find((x) => x.id === a.dataset.pick);
      if (!u) return;
      input.value = '';
      show(u.id, true);
      if (a.closest('[data-index]')) {
        document.getElementById('universities').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
      }
    });
  });

  // ---- The card ----
  function show(id, focus) {
    const u = all && all.find((x) => x.id === id);
    if (!u) return;
    card.innerHTML = cardHTML(u);
    place(card);
    card.hidden = false;
    const logo = card.querySelector('.uni-logo');
    if (logo) {
      logo.addEventListener('error', () => logo.replaceWith(crest(u)), { once: true });
    }
    if (focus && matchMedia('(max-width: 1023px)').matches) {
      card.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
    }
  }

  function crest(u) {
    const el = document.createElement('span');
    el.className = 'uni-crest';
    el.setAttribute('aria-hidden', 'true');
    el.textContent = initials(u);
    return el;
  }

  function initials(u) {
    if (u.short_name && u.short_name.length <= 5) return u.short_name;
    const skip = new Set(['of', 'the', 'and', 'in', 'for', 'at', 'de', 'la', 'named', 'after']);
    return u.name.replace(/\(.*?\)/g, '').split(/\s+/).filter((w) => w && !skip.has(w.toLowerCase())).slice(0, 3).map((w) => w[0].toUpperCase()).join('');
  }

  function cardHTML(u) {
    const s = u.sat || {};
    const f = u.facts || {};
    const r = satRange(s);
    const min = s.minimum || null;
    const aim = suggestedTarget(s);
    const name = u.short_name || u.name;
    const place = [u.city, f.region || country(u.country)].filter(Boolean).join(', ');
    const qs = u.qs && u.qs.display ? `QS ${esc(u.qs.display.replace(/^=/, '').replace('-', '–'))}` : '';

    let sat;
    if (r) {
      sat = `
        <div class="uni-sat">
          <p class="uni-label">${esc(L.range)}</p>
          <p class="uni-range">${range(r)}</p>
          ${scale(r, null, aim)}
          <p class="uni-note">${esc(L.rangeNote)}</p>
          ${split(s)}
          ${aimHTML(aim)}
        </div>`;
    } else if (min && (min.total || min.math || min.rw)) {
      const parts = [];
      if (min.math) parts.push(`<div><span>${esc(L.math)}</span><strong>${min.math}</strong></div>`);
      if (min.rw) parts.push(`<div><span>${esc(L.rw)}</span><strong>${min.rw}</strong></div>`);
      sat = `
        <div class="uni-sat">
          <p class="uni-label">${esc(L.minimum)}</p>
          ${min.total ? `<p class="uni-range">${min.total}</p>${scale(null, min.total, aim)}` : ''}
          ${parts.length ? `<div class="uni-split">${parts.join('')}</div>` : ''}
          ${min.total ? aimHTML(aim) : ''}
        </div>`;
    } else {
      sat = `<p class="uni-none">${esc(L.noSat)}</p>`;
    }
    const uz = u.country === 'UZ' ? `<p class="uni-note">${esc(L.uz)} <a href="#uzbekistan">${esc(L.uzLink)}</a></p>` : '';

    const facts = [];
    if (s.policy && L.policy[s.policy]) facts.push([L.policyLabel, L.policy[s.policy]]);
    if (f.acceptance_rate != null) facts.push([L.acceptance, pct.format(f.acceptance_rate)]);
    if (f.tuition) facts.push([L.tuition, money(f.tuition)]);
    if (f.living) facts.push([L.living, money(f.living)]);
    const aid = aidText(f.aid);
    if (aid) facts.push([L.aid, aid]);
    const dl = facts.length ? `<dl class="uni-facts">${facts.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>` : '';

    const site = f.website ? `<a href="${esc(f.website)}" rel="noopener nofollow" target="_blank">${esc(L.website)}<svg class="arr" viewBox="0 0 20 20" aria-hidden="true" focusable="false"><path d="M6 14 14 6M7.5 6H14v6.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg></a>` : '';
    const logo = u.logo_url ? `<img class="uni-logo" src="${esc(u.logo_url)}" alt="" width="60" height="60" decoding="async">` : `<span class="uni-crest" aria-hidden="true">${esc(initials(u))}</span>`;
    return `
      <header class="uni-head">
        ${logo}
        <div>
          <h3 class="uni-name">${esc(u.name)}</h3>
          <p class="uni-meta">${place ? `<span>${esc(place)}</span>` : ''}${qs ? `<span>${qs}</span>` : ''}</p>
        </div>
      </header>
      ${sat}
      ${uz}
      ${dl}
      <div class="uni-actions">
        <a class="btn btn-solid" href="${esc(W.signUp)}">${esc(fill(L.goal, { name }))}<svg class="arr" viewBox="0 0 20 20" aria-hidden="true" focusable="false"><path d="M3.5 10h12M11 5.5l4.5 4.5-4.5 4.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg></a>
        ${site}
      </div>
      ${s.year ? `<p class="uni-year">${esc(fill(L.year, { year: yearText(s.year) }))}</p>` : ''}`;
  }

  // Positions are set through the CSSOM after the card is drawn (place()):
  // the page's CSP refuses style attributes.
  function scale(r, min, aim) {
    const ticks = [400, 800, 1200, 1600].map((v) => `<span class="scale-tick" data-left="${pos(v)}">${v}</span>`).join('');
    const band = r
      ? `<span class="scale-band" data-left="${pos(r.p25)}" data-width="calc(${pos(r.p75)} - ${pos(r.p25)})"></span>`
      : `<span class="scale-band scale-band-open" data-left="${pos(min)}" data-width="calc(100% - ${pos(min)})"></span>`;
    const mark = aim ? `<span class="scale-aim" data-left="${pos(aim)}"></span>` : '';
    return `<div class="scale" role="img" aria-label="${esc(L.scale)}"><span class="scale-line"></span>${band}${mark}<div class="scale-ticks">${ticks}</div></div>`;
  }

  function place(el) {
    for (const x of el.querySelectorAll('[data-left]')) {
      x.style.left = x.dataset.left;
      if (x.dataset.width) x.style.width = x.dataset.width;
    }
  }

  function split(s) {
    const parts = [];
    if (s.math && s.math.p25 != null && s.math.p75 != null) parts.push(`<div><span>${esc(L.math)}</span><strong>${range(s.math)}</strong></div>`);
    if (s.rw && s.rw.p25 != null && s.rw.p75 != null) parts.push(`<div><span>${esc(L.rw)}</span><strong>${range(s.rw)}</strong></div>`);
    return parts.length ? `<div class="uni-split" aria-label="${esc(L.sections)}">${parts.join('')}</div>` : '';
  }

  function aimHTML(aim) {
    if (!aim) return '';
    return `<div class="uni-aim"><span class="uni-aim-n">${aim}</span><span class="uni-aim-label">${esc(L.aim)}</span><p>${esc(L.aimNote)}</p></div>`;
  }

  function money(x) {
    return x.min === x.max ? usd.format(x.min) : `${usd.format(x.min)}–${usd.format(x.max)}`;
  }

  // What the record says, nothing more: a need policy, merit scholarships,
  // other scholarships it lists, or that it lists none.
  function aidText(a) {
    if (!a) return '';
    const k = [];
    if (a.full_need) k.push(L.aidKinds.full);
    else if (a.need_based) k.push(L.aidKinds.need);
    if (a.merit) k.push(L.aidKinds.merit);
    else if (a.scholarships > 0) k.push(L.aidKinds.scholarships);
    if (!k.length && a.need_based === false && a.merit === false) k.push(L.aidKinds.none);
    if (!k.length) return '';
    const s = k.join(', ');
    return s[0].toUpperCase() + s.slice(1);
  }

  return { load, index };
}
