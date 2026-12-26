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
function header() {
  const top = document.querySelector('[data-top]');
  if (!top) return;
  const hero = document.querySelector('.hero');
  const dark = [...document.querySelectorAll('.on-night')];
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
    top.dataset.tone = tone;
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
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          io.disconnect();
          start();
        }
      },
      { rootMargin: '50% 0px' },
    );
    io.observe(section);
  } else if (window.requestIdleCallback) requestIdleCallback(start, { timeout: 2500 });
  else setTimeout(start, 1200);
}

const byId = (id) => document.getElementById(id);
function film() {
  const video = document.querySelector('[data-hero-video]');
  const button = byId('film');
  let enabled = !reduce.matches && !saveData;
  let visible = false;
  function sync() {
    if (!enabled || !visible || document.hidden) return video.pause();
    if (!video.src) video.src = '/hero/morning.mp4';
    video.play().catch((error) => {
      if (error.name !== 'AbortError') enabled = false;
    });
  }
  function icon() {
    button.setAttribute('aria-label', video.paused ? W.play : W.pause);
    button.querySelector('path').setAttribute('d', video.paused ? 'M7 4L20 12 7 20Z' : 'M5 4H10V20H5Z M14 4H19V20H14Z');
  }
  button.hidden = false;
  button.onclick = () => {
    enabled = video.paused;
    sync();
  };
  video.onpause = video.onplay = icon;
  video.onerror = () => {
    button.hidden = true;
  };
  new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    sync();
  }).observe(video);
  document.addEventListener('visibilitychange', sync);
  reduce.onchange = () => {
    enabled = !reduce.matches && !saveData;
    sync();
  };
}

function roadmap() {
  const current = byId('current'),
    target = byId('target');
  let university = '',
    preview = '',
    edited = false;
  function update() {
    for (const input of [current, target]) input.previousElementSibling.value = input.value;
    const score = Number(current.value);
    const goal = Number(target.value);
    const level = score < 1000 ? 'Foundation' : score < 1400 ? 'Pre-SAT' : 'Advanced';
    byId('level').textContent = level + ' → ' + goal;
    const path = goal <= score ? [4, 3] : [...(score < 1000 ? [0] : []), ...(goal - score > 100 ? [1] : []), 2, 3, 4];
    byId('steps').replaceChildren(
      ...path.map((i) => {
        const li = document.createElement('li');
        li.textContent = W.steps[i];
        return li;
      }),
    );
    const adjust = byId('adjust');
    if (adjust && university) {
      adjust.value = target.value;
      adjust.previousElementSibling.value = target.value;
      const marker = document.querySelector('.scale-aim');
      if (marker) marker.style.left = (goal - 400) / 12 + '%';
    }
    const url = new URL(W.signUp);
    if (university) url.searchParams.set('university', university);
    if (edited || university) url.searchParams.set('target', target.value);
    for (const link of document.querySelectorAll('a[data-signup]')) link.href = url.href;
    if (adjust && university) cardLink(target.value);
  }
  function cardLink(value) {
    const url = new URL(W.signUp);
    url.searchParams.set('university', preview);
    url.searchParams.set('target', value);
    document.querySelector('.uni-actions .btn').href = url.href;
  }
  for (const link of document.querySelectorAll('a[href="' + W.signUp + '"]')) link.dataset.signup = '';
  current.oninput = update;
  target.oninput = () => {
    edited = true;
    update();
  };
  document.addEventListener('university', ({ detail }) => {
    preview = detail.id;
    const adjust = byId('adjust');
    adjust.value = detail.aim || target.value;
    adjust.previousElementSibling.value = adjust.value;
    cardLink(adjust.value);
    adjust.oninput = () => {
      university = preview;
      target.value = adjust.value;
      update();
    };
    if (detail.chosen) adjust.oninput();
  });
  update();
}

function flashcards() {
  const deck = [
    ['meticulous', 'The archivist kept meticulous records of every letter in the collection.', 'adjective • showing great attention to detail'],
    ['corroborate', 'Photographs taken that morning corroborate the witness’s account.', 'verb • to support a claim with evidence'],
    ['fleeting', 'A gap in the clouds gave us a fleeting glimpse of the summit.', 'adjective • lasting only a short time'],
    ['ambiguous', 'The instructions were ambiguous, so the teams built two different models.', 'adjective • open to more than one interpretation'],
  ];
  let queue = [...deck];
  function draw() {
    const [term, example, meaning] = queue[0] || ['✓', '', ''];
    byId('number').textContent = deck.length - queue.length + ' / ' + deck.length;
    byId('term').textContent = term;
    byId('example').textContent = example;
    byId('meaning').textContent = meaning;
    byId('meaning').hidden = byId('again').hidden = byId('known').hidden = true;
    byId('reveal').hidden = !queue.length;
    byId('reset').hidden = !!queue.length;
  }
  byId('reveal').onclick = () => {
    byId('reveal').hidden = true;
    byId('meaning').hidden = byId('again').hidden = byId('known').hidden = false;
    byId('again').focus({ preventScroll: true });
  };
  for (const id of ['again', 'known', 'reset'])
    byId(id).onclick = () => {
      if (id === 'reset') queue = [...deck];
      else {
        const card = queue.shift();
        if (id === 'again') queue.push(card);
      }
      draw();
      byId(queue.length ? 'reveal' : 'reset').focus({ preventScroll: true });
    };
  draw();
}

const zoom = byId('zoom');
for (const button of document.querySelectorAll('[data-shot]')) {
  button.onclick = () => {
    zoom.querySelector('img').src = button.querySelector('img').src;
    zoom.querySelector('img').alt = button.querySelector('img').alt;
    zoom.showModal();
  };
}
zoom.onclick = () => zoom.close();
header();
menu();
film();
roadmap();
flashcards();
tryQuestion();
lookup();
