// The landing page's script. The page is whole without it (src/page/render.js
// writes every word at build time); this adds what needs a browser: the
// header that changes over dark parts, the phone menu, the days to each SAT
// date, the question to try, the results' wall, the hero's film, and two
// parts loaded only when they are about to be needed: the university lookup
// (src/lookup.js, with the API's list) and the climb at the end
// (src/climb.js, with three.js).

const W = (() => {
  try {
    return JSON.parse(document.getElementById('words').textContent);
  } catch {
    return null;
  }
})();
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const saveData = !!(navigator.connection && navigator.connection.saveData);
const fill = (s, vars) => s.replace(/\{(\w+)\}/g, (_, k) => (k in vars ? vars[k] : `{${k}}`));
const smooth = () => (reduce.matches ? 'auto' : 'smooth');
// The page's number locale, or its stand-in where the browser has no data
// for it (render.js, NUM_ALT).
const numLocale = (w) => (Intl.NumberFormat.supportedLocalesOf([w.num]).length ? w.num : w.numAlt || w.num);

// ---------- The header ----------
// Clear over the top of the hero and the climb's stage, night over the other
// dark parts, paper elsewhere; out of the way while the climb is pinned.
function header() {
  const top = document.querySelector('[data-top]');
  if (!top) return;
  const hero = document.querySelector('.hero');
  const climb = document.querySelector('[data-climb]');
  const dark = [...document.querySelectorAll('.on-night, .on-school, .climb')];
  let queued = false;
  function update() {
    queued = false;
    const y = top.offsetHeight / 2;
    const under = dark.find((el) => {
      const r = el.getBoundingClientRect();
      return r.top <= y && r.bottom > y;
    });
    let tone = under ? 'night' : 'solid';
    if (under === hero && scrollY < 8) tone = 'over';
    if (under === climb) tone = 'over';
    top.dataset.tone = tone;
    let hide = false;
    if (climb && climb.hasAttribute('data-live')) {
      const r = climb.getBoundingClientRect();
      hide = r.top <= 0 && r.bottom >= innerHeight;
    }
    top.toggleAttribute('data-hide', hide && !document.documentElement.classList.contains('menu-open'));
  }
  const queue = () => {
    if (!queued) {
      queued = true;
      requestAnimationFrame(update);
    }
  };
  addEventListener('scroll', queue, { passive: true });
  addEventListener('resize', queue);
  update();
}

// ---------- The menu (phones and tablets) ----------
function menu() {
  const btn = document.querySelector('[data-menu-btn]');
  const panel = document.querySelector('[data-menu]');
  if (!btn || !panel) return;
  const set = (open) => {
    btn.setAttribute('aria-expanded', String(open));
    panel.hidden = !open;
    document.documentElement.classList.toggle('menu-open', open);
  };
  btn.addEventListener('click', () => set(panel.hidden));
  panel.addEventListener('click', (e) => {
    if (e.target.closest('a')) set(false);
  });
  addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !panel.hidden) {
      set(false);
      btn.focus();
    }
  });
  matchMedia('(min-width: 1180px)').addEventListener('change', (m) => {
    if (m.matches) set(false);
  });
}

// ---------- Days to each SAT date, in Tashkent's calendar ----------
function countdown() {
  const box = document.querySelector('[data-dates]');
  if (!box || !W) return;
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Tashkent', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  const t0 = Date.parse(`${today}T00:00:00Z`);
  const plural = new Intl.PluralRules(W.lang);
  const num = new Intl.NumberFormat(numLocale(W));
  let left = 0;
  for (const li of box.querySelectorAll('li[data-date]')) {
    const days = Math.round((Date.parse(`${li.dataset.date}T00:00:00Z`) - t0) / 864e5);
    if (!(days >= 0)) {
      li.remove();
      continue;
    }
    left++;
    li.querySelector('[data-days]').textContent =
      days === 0 ? W.today : days === 1 ? W.tomorrow : fill(W.days[plural.select(days)] || W.days.other, { n: num.format(days) });
  }
  if (!left) box.hidden = true;
}

// ---------- Try one question ----------
function tryQuestion() {
  const box = document.querySelector('[data-try]');
  if (!box || !W) return;
  const tabs = [...box.querySelectorAll('[role="tab"]')];
  const select = (tab) => {
    for (const t of tabs) {
      const on = t === tab;
      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
      document.getElementById(t.getAttribute('aria-controls')).hidden = !on;
    }
  };
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => select(t));
    t.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      e.preventDefault();
      const next = tabs[(i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length];
      select(next);
      next.focus();
    });
  });
  const status = box.querySelector('[data-try-status]');
  for (const q of box.querySelectorAll('[data-q]')) {
    const answer = q.dataset.answer;
    const why = q.querySelector('template[data-why-for]');
    const explain = q.querySelector('[data-explain]');
    const verdict = explain.querySelector('[data-verdict]');
    const choices = [...q.querySelectorAll('[data-choice]')];
    q.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-choice]');
      if (!btn) return;
      const pick = btn.dataset.choice;
      const ok = pick === answer;
      for (const c of choices) {
        const l = c.dataset.choice;
        c.setAttribute('aria-pressed', String(l === pick));
        if (l === answer) c.dataset.state = 'right';
        else if (l === pick) c.dataset.state = 'wrong';
        else delete c.dataset.state;
      }
      verdict.textContent = ok ? W.right : fill(W.wrong, { letter: answer });
      verdict.toggleAttribute('data-ok', ok);
      const p = why.content.querySelector(`[data-for="${pick}"]`);
      explain.querySelector('[data-why]').innerHTML = p ? p.innerHTML : '';
      explain.hidden = false;
      status.textContent = `${fill(W.picked, { letter: pick })} ${verdict.textContent}`;
    });
  }
}

// ---------- The results' wall ----------
function wall() {
  const list = document.querySelector('[data-wall-list]');
  const nav = document.querySelector('[data-wall-nav]');
  if (!list || !nav) return;
  const [prev, next] = nav.querySelectorAll('[data-wall]');
  const update = () => {
    const max = list.scrollWidth - list.clientWidth - 2;
    prev.disabled = list.scrollLeft <= 2;
    next.disabled = list.scrollLeft >= max;
    nav.hidden = max <= 0;
  };
  nav.addEventListener('click', (e) => {
    const b = e.target.closest('[data-wall]');
    if (b) list.scrollBy({ left: Number(b.dataset.wall) * list.clientWidth * 0.8, behavior: smooth() });
  });
  list.addEventListener('scroll', () => requestAnimationFrame(update), { passive: true });
  addEventListener('resize', update);
  update();
}

// ---------- The hero's film ----------
// The poster alone under reduced motion or Save-Data; otherwise the loop
// plays while the hero is on screen and stops when it isn't.
function heroVideo() {
  const v = document.querySelector('[data-hero-video]');
  if (!v || reduce.matches || saveData) return;
  const io = new IntersectionObserver(([e]) => {
    if (e.isIntersecting && !document.hidden) v.play().catch(() => {});
    else v.pause();
  });
  io.observe(v);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) v.pause();
    else if (v.getBoundingClientRect().bottom > 0) v.play().catch(() => {});
  });
}

// ---------- The university lookup ----------
// The list (about 120 KB compressed) comes once the page is idle, or as soon
// as someone reaches for the search; with Save-Data, only then.
function lookup() {
  const section = document.getElementById('universities');
  if (!section || !W) return;
  let api = null;
  const start = () => {
    if (!api) api = import('./lookup.js').then((m) => m.setup(W));
    api.then((a) => a.load());
  };
  section.addEventListener('focusin', start, { once: true });
  section.addEventListener('pointerover', start, { once: true });
  if (saveData) {
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) {
        io.disconnect();
        start();
      }
    }, { rootMargin: '50% 0px' });
    io.observe(section);
  } else if (window.requestIdleCallback) requestIdleCallback(start, { timeout: 2500 });
  else setTimeout(start, 1200);
}

// ---------- The climb ----------
// Only with WebGL, motion and no Save-Data; three.js (about 150 KB
// compressed) is fetched when the climb is a screen and a half away.
function climb() {
  const el = document.querySelector('[data-climb]');
  if (!el || reduce.matches || saveData || !webgl()) return;
  el.setAttribute('data-live', '');
  const io = new IntersectionObserver((entries) => {
    if (!entries.some((e) => e.isIntersecting)) return;
    io.disconnect();
    import('./climb.js')
      .then((m) => m.start(el))
      .catch(() => el.removeAttribute('data-live'));
  }, { rootMargin: '150% 0px' });
  io.observe(el);
}

function webgl() {
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2') || c.getContext('webgl');
    if (!gl) return false;
    const lose = gl.getExtension('WEBGL_lose_context');
    if (lose) lose.loseContext();
    return true;
  } catch {
    return false;
  }
}

header();
menu();
countdown();
tryQuestion();
wall();
heroVideo();
lookup();
climb();
