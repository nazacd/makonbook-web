// Teachers' own homework for the mock: a PDF becomes a set of questions to
// check, saved sets are given to groups, and the page says which groups have
// no homework. Nothing is really read: any PDF becomes the same made-up
// questions in about ten seconds, `notes` in the file's name fails kindly,
// `password` can't be opened, `missing` has a question nobody could read,
// `order` lists whose order may count, `unclear` can't be read well enough,
// `busy` and `school` are held up until MOCK_SETS=go,
// `broken` fails and can be retried, `month` stops for the month's money.
// The rules and the shapes are the API's. MOCK_SETS=old answers 404, as the
// API from before it does; off: the office hasn't switched importing on;
// limit, month: today's or this month's used up; month-end: too little is
// left for the file, said once it is all there; no-order: an API that doesn't
// say `list_order`.

const DAY = 86400e3;
const TZ = 5 * 3600e3;
const WEEKDAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
const iso = (t) => new Date(t).toISOString();
const PART = 262144;
const READ_MS = 10e3;
const WHY_OFF = { limit: 'day_limit', off: 'off', month: 'month_limit' };
const STEPS = [['parts', 'Looking at the pages'], ['questions', 'Reading the questions'], ['pictures', 'Cutting out the pictures'], ['solving', 'Solving each question']];

const svg = (w, h, inner) => ({ url: `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><rect width="100%" height="100%" fill="#fff"/>${inner}</svg>`)}`, width: w, height: h });
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const plain = (s) => String(s || '').replace(/\\[()]/g, '').replace(/\\frac\{([^}]*)\}\{([^}]*)\}/g, '$1/$2').replace(/\\(cdot|times)/g, '·').replace(/\\%/g, '%').replace(/!\[[^\]]*\]\([^)]*\)/g, '').replace(/\*\*/g, '').trim();

module.exports = function homeworkSets(ctx) {
  const { people, json, err, assignments, addQuestions, createAssignment, notify } = ctx;
  const sets = new Map();
  const uploads = new Map(); // `${login}:${key}` -> { … parts: Map, set }
  const answers = new Map(); // `${group}:${day}` -> paper | skipped
  const given = new Map(); // `${login}:${key}` -> results
  const pictures = new Map(); // figure key -> { url, width, height }
  let uid = 1;
  const id = (p) => `${p}${(uid++).toString(16).padStart(6, '0')}-0000-4000-8000-000000000000`;

  // --- The made-up questions -------------------------------------------------
  const triangle = () => { const key = `own/${uid++}.svg`; pictures.set(key, svg(420, 260, '<path d="M60 210 L360 210 L60 50 Z" fill="none" stroke="#111" stroke-width="3"/><path d="M60 190 h20 v20" fill="none" stroke="#111" stroke-width="2"/><g font-family="sans-serif" font-size="22"><text x="200" y="240">8</text><text x="30" y="140">6</text><text x="215" y="120">x</text></g>')); return key; };
  const make = () => {
    const mcq = (stem, choices, correct, more = {}) => ({ type: 'mcq', answer_kind: 'choice', stem, choices: Object.fromEntries(choices.map((c, i) => ['ABCD'[i], c])), correct, accepted: null, ...more });
    const typed = (answer_kind, stem, accepted, more = {}) => ({ type: 'grid_in', answer_kind, stem, choices: null, correct: null, accepted, ...more });
    const tri = triangle();
    const list = [
      mcq('A recipe uses \\(3\\) cups of flour for \\(12\\) biscuits. How many cups are needed for \\(20\\) biscuits?', ['\\(4\\)', '\\(5\\)', '\\(6\\)', '\\(8\\)'], 'B'),
      typed('number', 'The ratio of cats to dogs is \\(2:5\\). There are \\(14\\) animals. How many are cats?', ['4']),
      mcq('Which ratio is equal to \\(18:24\\)?', ['\\(2:3\\)', '\\(3:4\\)', '\\(4:5\\)', '\\(6:9\\)'], 'B', { why: [{ code: 'answers_differ', text: 'Two solutions gave different answers: B and D.' }], suggestions: [{ answer: 'B', from: ['key', 'solution'] }, { answer: 'D', from: ['solution'] }] }),
      typed('expression', 'Open the brackets and simplify: \\((x+3)(x-3)\\).', ['x^2-9', 'x^2 - 9']),
      typed('list', 'Solve \\(x^2 = 49\\). Write both answers.', ['7; -7', '-7; 7']),
      mcq(`The picture shows a right triangle. What is the length of \\(x\\)?\n\n![A right triangle with legs 6 and 8](r2:${tri})`, ['\\(9\\)', '\\(10\\)', '\\(12\\)', '\\(14\\)'], 'B', { figures: [{ key: tri, alt: 'A right triangle with legs 6 and 8' }], why: [{ code: 'picture', text: 'Look at the picture: is it complete?' }] }),
      typed('equation', 'Write the equation of the line with slope \\(2\\) through \\((0; 3)\\).', ['y=2x+3', 'y = 2x + 3']),
      mcq('A shirt costs \\(80\\) and is sold with \\(25\\%\\) off. What is the new price?', ['\\(55\\)', '\\(60\\)', '\\(65\\)', '\\(70\\)'], 'B'),
      typed('number', 'A map has the scale \\(1:50000\\). Two towns are \\(6\\) cm apart on it. How many kilometres is that?', [], { why: [{ code: 'no_answer', text: 'No answer was found for this one.' }], suggestions: [{ answer: '3', from: ['solution'] }, { answer: '30', from: ['solution'] }] }),
      typed('text', 'What do we call a ratio that compares a part with 100? Write one word.', ['percent', 'percentage']),
      mcq('If \\(\\frac{a}{b} = \\frac{3}{7}\\) and \\(b = 28\\), what is \\(a\\)?', ['\\(9\\)', '\\(12\\)', '\\(14\\)', '\\(21\\)'], 'B', { why: [{ code: 'key_differs', text: 'The key in the PDF says C, the solutions say B.' }], suggestions: [{ answer: 'B', from: ['solution'] }, { answer: 'C', from: ['key'] }] }),
      mcq('Three friends share \\(90\\) in the ratio \\(1:2:3\\). How much does the last one get?', ['\\(15\\)', '\\(30\\)', '\\(45\\)', '\\(60\\)'], 'C'),
    ];
    const per = 4;
    return list.map((q, i) => ({
      id: id('0e'), number: i + 1, passage: null, figures: [], why: [], suggestions: [], explanation: 'Write the ratio as a fraction, then multiply both sides by the same number.', domain: 'Problem-Solving and Data Analysis', skill: 'Ratios', difficulty: ['easy', 'medium', 'hard'][i % 3],
      edited: false, left: false, ...q, checked: !q.why?.length, page: Math.floor(i / per) + 1, row: i % per,
    }));
  };
  const answerOf = (q) => (q.type === 'mcq' ? q.correct : q.accepted?.[0] ?? null) || null;
  const block = (q, y) => {
    const lines = q.lost ? ['If a book costs 12,000 and is sold with 10% off, what is its', 'new price?'] : [plain(q.stem).slice(0, 78), plain(q.stem).slice(78, 156)].filter(Boolean);
    const c = q.choices ? Object.entries(q.choices).map(([l, t]) => `${l}) ${plain(t)}`).join('        ') : 'Answer: ______________';
    return `<g font-family="serif" font-size="19"><text x="50" y="${y}" font-weight="bold">${q.label ?? q.number}.</text>${lines.map((l, i) => `<text x="84" y="${y + i * 26}">${esc(l)}</text>`).join('')}<text x="84" y="${y + 66}">${esc(c)}</text></g>${q.figures.length ? `<path d="M560 ${y + 90} h180 l-180 -80 Z" fill="none" stroke="#111" stroke-width="2"/>` : ''}`;
  };
  const cutOf = (q) => (q.page ? svg(820, 170, block({ ...q, figures: [] }, 40)) : null);
  const pageOf = (s, n) => svg(820, 1160, `<text x="50" y="60" font-family="serif" font-size="26" font-weight="bold">${esc(s.title)}</text><text x="740" y="1130" font-family="serif" font-size="16">${n} / ${s.pages}</text>${s.questions.filter((q) => q.page === n).map((q) => block(q, 130 + q.row * 250)).join('')}`);

  const stateOf = (q) => (q.left ? 'left_out' : q.checked && answerOf(q) ? 'ok' : 'to_check');
  /** Whether a list's values are right in any order ("named": x = 2; y = 3); null for one value. */
  const orderOf = (q) => (q.type === 'grid_in' && q.answer_kind === 'list' && q.accepted?.length ? q.order ?? (/=.*;.*=/.test(q.accepted[0]) ? 'named' : 'any') : null);
  /** How a typed answer will be marked, in the API's words. */
  const countsOf = (q) => {
    const a = q.type === 'grid_in' && q.accepted?.[0]; if (!a) return null;
    const n = /^-?[\d,]+$/.test(a) && a.replace(/,/g, '');
    const more = n && n.length > 3 ? [n, Number(n).toLocaleString('en-US'), Number(n).toLocaleString('en-US').replace(/,/g, ' ')] : q.answer_kind === 'list' ? [a.replace(/;\s*/g, ', '), ...(orderOf(q) === 'any' ? [a.split(/;\s*/).reverse().join('; ')] : [])] : [];
    return { examples: [...new Set([...q.accepted, ...more])].slice(0, 6), note: { number: 'The number counts in any form: a fraction or a decimal, with a point or a comma, thousands with a comma, a space or neither. A calculation left as it is, such as 3 + 2, doesn’t count.', list: { any: 'The values count in any order, with ; or a comma between them.', ordered: 'The values count in this order only, with ; or a comma between them.', named: 'Each value counts by its name, in any order. Without the names, in this order.' }[orderOf(q)], equation: 'Any equal equation counts, such as the same line written another way.', expression: 'Any equal expression counts, with the brackets opened and like terms collected.' }[q.answer_kind] || 'Capitals, a full stop at the end and an article (a, the) don’t matter. Other words don’t count: add them to the accepted answers.' };
  };
  const qOut = (q) => ({ id: q.id, number: q.number, label: q.label ?? null, counts: countsOf(q), ...(process.env.MOCK_SETS === 'no-order' ? {} : { list_order: orderOf(q) }), state: stateOf(q), type: q.type, answer_kind: q.type === 'mcq' ? 'choice' : q.answer_kind, passage: q.passage, stem: q.stem, choices: q.choices, figures: q.figures, correct: q.correct, accepted: q.accepted, answer: answerOf(q), explanation: q.explanation || '', domain: q.domain || '', skill: q.skill || '', difficulty: q.difficulty, why: q.why, suggestions: q.suggestions, page: q.page, cut: q.lost ? null : cutOf(q), edited: q.edited });
  const imagesOf = (qs) => Object.fromEntries(qs.flatMap((q) => q.figures).map((f) => [f.key, pictures.get(f.key)]));

  /** What holds a reading up: `busy` or `school` in the file's name, until MOCK_SETS=go. */
  const waitsFor = (s) => (['busy', 'school'].includes(s.fate) && process.env.MOCK_SETS !== 'go' && Date.now() - s.reading > 2e3 ? s.fate : null);
  const WAITS = { busy: 'Still reading. It takes longer than usual, and goes on by itself. We tell you when it is done.', school: 'The school has to look at this first. You don’t have to do anything: the reading goes on by itself after that, and we tell you when it is done.' };
  /** A set being read becomes one to check, by the clock. */
  function settle(s) {
    if (!s.reading || waitsFor(s)) return;
    if (Date.now() - s.reading < READ_MS) return;
    s.reading = null; s.updated = Date.now();
    if (s.fate === 'notes') s.problem = { code: 'no_questions', message: 'We found no questions in this PDF. It looks like notes.', what_to_do: 'Choose a PDF with numbered exercises.', can_retry: false };
    else if (s.fate === 'month' && !s.retried) s.problem = { code: 'month_limit', message: 'The reading stopped: the school has used what it set aside for this month.', what_to_do: 'Try again next month: it goes on from where it stopped.', can_retry: true };
    else if (s.fate === 'broken' && !s.retried) s.problem = { code: 'stopped', message: 'The reading stopped half way.', what_to_do: 'Try again: it goes on from where it stopped.', can_retry: true };
    else if (s.fate === 'unclear') s.problem = { code: 'unclear', message: 'Too much of this PDF couldn’t be read.', what_to_do: 'Scan it again, sharper and straight, and bring in the new file.', can_retry: false };
    else if (s.fate === 'password') s.problem = { code: 'unreadable', message: 'This PDF has a password, so we can’t open it.', what_to_do: 'Save it without the password, and bring it in again.', can_retry: false };
    else { s.questions = make(); if (s.fate === 'missing') lose(s); if (s.fate === 'order') doubt(s); s.problem = null; }
    notify(s.owner, { kind: 'homework', title: s.problem ? `Couldn’t read ${s.title}` : `Ready to check: ${s.title}`, body: s.problem ? s.problem.message : `${s.questions.filter((q) => stateOf(q) === 'to_check').length} questions wait for a look.`, link: `/homework?set=${s.id}` });
  }
  /** Lists: one that may need its order, one in growing order, one by names. */
  function doubt(s) {
    Object.assign(s.questions[4], { why: [{ code: 'list_order', text: 'Do the values count in any order, or in this one?' }], checked: false, order: 'ordered' });
    Object.assign(s.questions[1], { stem: 'Write \\(5; 2; 9\\) from the smallest to the largest.', accepted: ['2; 5; 9'], answer_kind: 'list', order: 'ordered' });
    Object.assign(s.questions[9], { stem: 'Solve: \\(x + y = 5\\) and \\(y - x = 1\\).', accepted: ['x = 2; y = 3'], answer_kind: 'list' });
  }
  /** Question 9 of the PDF couldn't be read: its place is there, to copy it in or leave it out. The ones after it keep their printed numbers in 3a and 3b. */
  function lose(s) {
    s.questions.splice(8, 0, { id: id('0e'), number: 0, label: null, lost: true, type: 'grid_in', answer_kind: 'text', stem: '', choices: null, correct: null, accepted: null, passage: null, figures: [], suggestions: [], explanation: '', domain: '', skill: '', difficulty: null, edited: false, left: false, checked: false, page: 2, row: 3.6, why: [{ code: 'unreadable', text: 'Question 8 couldn’t be read. Copy it from the page, or leave it out.' }] });
    s.questions.forEach((q, i) => { q.number = i + 1; q.label = i < 2 ? String(i + 1) : i === 2 ? '3a' : i === 3 ? '3b' : String(i); });
    s.note = 'The PDF seems to have 13 questions, we read 12: 8 is missing. Look at the page and copy it in, or leave it out.';
  }
  const groupsOf = (me) => me.groups;
  function givenOf(s) {
    const by = new Map();
    for (const a of assignments.values()) if (a.set_id === s.id) { const g = by.get(a.group_id) || { id: a.group_id, name: a.group_name, times: 0, last_at: a.created_at }; g.times++; if (a.created_at > g.last_at) g.last_at = a.created_at; by.set(a.group_id, g); }
    const groups = [...by.values()];
    return { times: groups.reduce((n, g) => n + g.times, 0), last_at: groups.map((g) => g.last_at).sort().at(-1) ?? null, groups };
  }
  function setOut(s) {
    settle(s);
    const kept = s.questions.filter((q) => !q.left); const to_check = kept.filter((q) => stateOf(q) === 'to_check').length;
    const at = s.reading ? (Date.now() - s.reading) / READ_MS : 1; const step = STEPS[Math.min(STEPS.length - 1, Math.floor(at * STEPS.length))];
    return { id: s.id, title: s.title, subject: s.subject, state: s.reading ? 'reading' : s.problem ? 'failed' : to_check || !kept.length ? 'check' : 'ready', questions: kept.length, to_check, left_out: s.questions.length - kept.length, pictures: s.questions.flatMap((q) => q.figures).length, note: s.note ?? null,
      progress: s.reading ? { step: step[0], percent: Math.min(99, Math.round(at * 100)), text: WAITS[waitsFor(s)] ?? step[1], waiting: waitsFor(s) } : null, problem: s.problem, created_at: iso(s.created), updated_at: iso(s.updated), archived: s.archived, given: givenOf(s), file: { name: s.file, pages: s.reading && Date.now() - s.reading < 2e3 ? null : s.pages } };
  }
  const newSet = (owner, title, subject, file, size) => { const s = { id: id('5e'), owner, title, subject, file, size, pages: 3, created: Date.now(), updated: Date.now(), archived: false, reading: Date.now(), questions: [], problem: null, fate: /notes/i.test(file) ? 'notes' : /broken/i.test(file) ? 'broken' : /month/i.test(file) ? 'month' : /password/i.test(file) ? 'password' : /missing/i.test(file) ? 'missing' : /order/i.test(file) ? 'order' : /unclear/i.test(file) ? 'unclear' : /busy/i.test(file) ? 'busy' : /school/i.test(file) ? 'school' : null }; sets.set(s.id, s); return s; };
  const store = (s) => addQuestions(s.questions.map((q) => ({ ...q, subject: s.subject, own: true, answer_kind: q.type === 'mcq' ? 'choice' : q.answer_kind })), imagesOf(s.questions));

  // --- Groups ------------------------------------------------------------------
  function lessons(g) {
    const slots = []; const now = Date.now(); const midnight = now + TZ - ((now + TZ) % DAY) - TZ;
    for (let d = -14; d <= 14; d++) { const day = midnight + d * DAY; const wd = WEEKDAYS[new Date(day + TZ).getUTCDay()]; for (const x of g.schedule) if (x.weekdays.includes(wd)) { const t = (s) => { const [h, m] = s.split(':').map(Number); return day + (h * 60 + m) * 60e3; }; slots.push({ day: new Date(day + TZ).toISOString().slice(0, 10), start: t(x.begin_time), end: t(x.end_time) }); } }
    return { last: slots.filter((x) => x.end < now).at(-1) ?? null, next: slots.find((x) => x.start > now + 3 * 3600e3) ?? null };
  }
  function groupOut(g, setId) {
    const { last, next } = lessons(g); const mine = [...assignments.values()].filter((a) => a.group_id === g.id && a.kind === 'homework').sort((a, b) => b.created_at.localeCompare(a.created_at));
    const has = last && mine.some((a) => Date.parse(a.created_at) >= last.start && !a.seeded) ? 'given' : answers.get(`${g.id}:${last?.day}`) ?? (g.learning_type === 'INDIVIDUAL' ? 'not_asked' : g.id === 502 ? 'given' : 'none');
    const had = setId && mine.find((a) => a.set_id === setId); const l = mine[0];
    const soon = new Date(Date.now() + 2 * DAY + TZ).toISOString().slice(0, 10);
    return { id: g.id, name: g.name, subject: /MATH/.test(g.discipline) ? 'math' : /ENG/.test(g.discipline) ? 'english' : null, needs: !!last && has === 'none', lesson: last && { day: last.day, starts_at: iso(last.start), ends_at: iso(last.end), homework: has }, next_lesson_at: next && iso(next.start),
      give: next ? { due_at: iso(next.start), why: 'next_lesson' } : { due_at: iso(Date.parse(`${soon}T20:00:00+05:00`)), why: 'no_lesson' },
      last_given: l ? { assignment_id: l.id, set_id: l.set_id ?? null, title: l.title, questions: l.question_ids.length, given_at: l.created_at, due_at: l.due_at } : null, had_set_at: had ? had.created_at : null };
  }

  // The demo teacher's saved sets: one ready, one to check, one failed, one archived.
  {
    const t = (n) => Date.now() - n * DAY; const demo = (title, subject, file, ago, f) => { const s = newSet('demo.teacher', title, subject, file, 1000); Object.assign(s, { created: t(ago), updated: t(ago), reading: null, questions: make() }); f?.(s); return s; };
    const all = (s) => s.questions.forEach((q) => { q.checked = true; if (!answerOf(q)) q.accepted = ['3']; });
    const old = demo('Ratios 1', 'math', 'ratios-1.pdf', 20, all); store(old);
    const a = createAssignment({ group_id: 501, kind: 'homework', subject: 'math', question_ids: old.questions.map((q) => q.id), title: 'Ratios 1', due_at: iso(t(15)), opens_at: iso(t(19)) }, 77); a.set_id = old.id; a.created_at = iso(t(19)); a.seeded = true;
    for (const x of assignments.values()) x.seeded = true;
    demo('Percentages, mixed', 'math', 'percentages.pdf', 3);
    demo('Class notes', 'math', 'my-notes.pdf', 5, (s) => { s.questions = []; s.problem = { code: 'no_questions', message: 'We found no questions in this PDF. It looks like notes.', what_to_do: 'Choose a PDF with numbered exercises.', can_retry: false }; });
    demo('Entry test', 'math', 'entry.pdf', 60, (s) => { all(s); s.archived = true; });
  }

  const B = '/v1/teacher/homework';
  return function route(url, req, res, me, body, query, raw) {
    if (!url.startsWith(B)) return false;
    if (process.env.MOCK_SETS === 'old') return err(res, 404, 'not_found', 'not found'), true;
    if (me.kind !== 'teacher' || !me.groups.length) return err(res, 403, 'forbidden', 'teachers with a group only'), true;
    const send = (status, b) => (json(res, status, b), true); const no = (...a) => (err(res, ...a), true);
    const fail = (status, code, message, more) => { res.writeHead(status, { 'content-type': 'application/json' }); res.end(JSON.stringify({ error: { code, message, request_id: 'req_demo', ...more } })); return true; };
    const mine = [...sets.values()].filter((s) => s.owner === me.login); mine.forEach(settle);
    const path = url.slice(B.length); let m;
    if (path === '' && req.method === 'GET') {
      const want = Number(query.get('group_id')) || 0; const left = 5 - mine.filter((s) => s.created > Date.now() - 86400e3 && s.uploaded).length; const off = me.ai_permission?.allowed === false ? 'ai_not_allowed' : WHY_OFF[process.env.MOCK_SETS] ? WHY_OFF[process.env.MOCK_SETS] : left <= 0 ? 'day_limit' : null;
      const groups = groupsOf(me).map((g) => groupOut(g, query.get('set_id'))).sort((a, b) => (b.id === want) - (a.id === want) || b.needs - a.needs || a.name.localeCompare(b.name));
      return send(200, { import: { on: !off, why_off: off, max_bytes: 20971520, max_pages: 40, per_day: 5, left_today: off ? 0 : left }, groups, sets: mine.filter((s) => !s.archived).map(setOut).sort((a, b) => (b.state === 'ready') - (a.state === 'ready') || b.updated_at.localeCompare(a.updated_at)).slice(0, 5) });
    }
    // Someone who said no to the AI: nothing is stored or read (the saved sets work).
    if (me.ai_permission?.allowed === false && req.method !== 'GET' && (path.startsWith('/uploads') || path.endsWith('/retry'))) return no(403, 'ai_not_allowed', 'You chose not to let the AI read what you write.');
    // Importing switched off by the office, and the month's money used up. "month-end": only too little is left for this file, which shows at "finish".
    if (process.env.MOCK_SETS === 'off' && req.method !== 'GET' && (path === '/uploads' || path.endsWith('/retry'))) return no(409, 'import_off', 'Reading PDFs is switched off.');
    if (process.env.MOCK_SETS === 'month' && req.method !== 'GET' && (path === '/uploads' || path.endsWith('/retry'))) return no(429, 'import_month_limit', 'The school has used what it set aside for reading PDFs this month. Saved sets can still be given.');
    if (process.env.MOCK_SETS === 'month-end' && path.endsWith('/finish')) return no(429, 'import_month_limit', 'Little is left of what the school set aside for reading PDFs this month, and this file would go over it. Try a shorter one.');
    // The upload
    if (path === '/uploads' && req.method === 'POST') {
      if (body.size > 20971520) return no(422, 'invalid_homework', 'The PDF is larger than 20 MB.');
      if (!/\.pdf$/i.test(body.name || '')) return no(422, 'invalid_homework', 'This isn’t a PDF.');
      const k = `${me.login}:${body.key}`; let u = uploads.get(k);
      if (!u) { if (process.env.MOCK_SETS === 'limit') return no(429, 'import_day_limit', 'You have imported 5 PDFs today.'); u = { ...body, parts: Math.ceil(body.size / PART), have: new Map(), set: null }; uploads.set(k, u); }
      return send(200, { key: body.key, part_size: PART, parts: u.parts, have: [...u.have.keys()].sort((a, b) => a - b), set: u.set && setOut(u.set) });
    }
    if ((m = /^\/uploads\/([^/]+)\/(parts\/(\d+)|finish)$/.exec(path))) {
      const u = uploads.get(`${me.login}:${m[1]}`); if (!u) return no(404, 'not_found', 'no such upload');
      if (m[3] != null) { const n = Number(m[3]); const want = n === u.parts - 1 ? u.size - n * PART : PART; if (n >= u.parts || raw.length !== want) return no(422, 'invalid_homework', 'a part of another size'); u.have.set(n, raw); return send(200, { key: m[1], part_size: PART, have: [...u.have.keys()], parts: u.parts, set: null }); }
      if (u.set) return send(200, setOut(u.set));
      const missing = Array.from({ length: u.parts }, (_, i) => i).filter((i) => !u.have.has(i)); if (missing.length) return fail(409, 'parts_missing', 'some parts are missing', { missing });
      if (u.have.get(0).subarray(0, 4).toString() !== '%PDF') return no(422, 'invalid_homework', 'This file isn’t a PDF, or it is damaged.');
      const same = mine.find((s) => s.file === u.name && s.size === u.size); if (same && !body.again) return fail(409, 'same_file', 'you imported this file before', { set: setOut(same) });
      u.set = newSet(me.login, (u.title || '').trim() || u.name.replace(/\.pdf$/i, ''), u.subject, u.name, u.size); u.set.uploaded = true; return send(201, setOut(u.set));
    }
    if (path === '/sets' && req.method === 'GET') {
      const q = (query.get('q') || '').toLowerCase(); const arch = query.get('archived') === 'true'; const list = mine.filter((s) => s.archived === arch && s.title.toLowerCase().includes(q)).map((s) => [s, Math.max(s.created, Date.parse(givenOf(s).last_at) || 0)]).sort((a, b) => b[1] - a[1]).map(([s]) => s);
      const off = Number(query.get('offset')) || 0; return send(200, { sets: list.slice(off, off + (Number(query.get('limit')) || 20)).map(setOut), total: list.length });
    }
    if (path === '/give' && req.method === 'POST') {
      const k = `${me.login}:${body.key}`; if (given.has(k)) return send(200, { results: given.get(k) });
      const s = body.set_id && mine.find((x) => x.id === body.set_id); const from = body.assignment_id && assignments.get(body.assignment_id); if (!s && !from) return no(404, 'not_found', 'no such homework');
      if (s) { const o = setOut(s); if (o.state !== 'ready') return fail(409, 'set_not_ready', 'some questions wait to be checked', { to_check: o.to_check }); store(s); }
      const ids = body.question_ids ?? (s ? s.questions.filter((q) => !q.left).map((q) => q.id) : from.question_ids); if (!ids.length || ids.length > 60) return no(422, 'invalid_homework', 'Choose 1 to 60 questions.');
      const wanted = body.groups ?? (body.group_ids || []).map((x) => ({ id: x })); if (!wanted.length) return no(422, 'invalid_homework', 'Choose a group.');
      const results = wanted.map((w) => {
        const g = groupsOf(me).find((x) => x.id === w.id); const o = g && groupOut(g, s?.id); const due = w.due_at ?? body.due_at ?? o?.give.due_at; const opens = w.opens_at ?? body.opens_at ?? iso(Date.now());
        const no = (code, message) => ({ group_id: w.id, group_name: g?.name ?? '', status: 'refused', assignment_id: null, due_at: null, had_before_at: null, code, message });
        if (!g) return no('forbidden', 'This isn’t one of your groups.'); if (Date.parse(due) <= Date.parse(opens)) return no('invalid_assignment', 'The deadline must be after it opens.');
        const a = createAssignment({ group_id: g.id, kind: 'homework', subject: s ? s.subject : from.subject, question_ids: ids, title: body.title || (s ? s.title : from.title), instructions: body.instructions || '', opens_at: opens, due_at: due }, me.id); a.set_id = s ? s.id : from.set_id ?? null;
        return { group_id: g.id, group_name: g.name, status: 'given', assignment_id: a.id, due_at: due, had_before_at: o.had_set_at, code: null, message: null };
      });
      given.set(k, results); return send(200, { results });
    }
    if ((m = /^\/lessons\/(\d+)\/(\d{4}-\d{2}-\d{2})$/.exec(path)) && req.method === 'PUT') {
      const g = groupsOf(me).find((x) => x.id === Number(m[1])); if (!g) return no(403, 'forbidden', 'not your group'); if (lessons(g).last?.day !== m[2]) return no(409, 'no_lesson', 'the group had no lesson that day');
      if (body.answer) answers.set(`${g.id}:${m[2]}`, body.answer); else answers.delete(`${g.id}:${m[2]}`); return send(200, groupOut(g));
    }
    if (!(m = /^\/sets\/([^/]+)(?:\/(.*))?$/.exec(path))) return no(404, 'not_found', 'no such route');
    const s = mine.find((x) => x.id === m[1]); if (!s) return no(404, 'not_found', 'no such set'); const rest = m[2] || '';
    if (!rest) {
      if (req.method === 'GET') return send(200, setOut(s));
      if (req.method === 'PATCH') { if (body.title != null) { if (!body.title.trim()) return no(422, 'invalid_homework', 'A title is needed.'); s.title = body.title.trim(); } if (body.archived != null) s.archived = !!body.archived; s.updated = Date.now(); return send(200, setOut(s)); }
      if (req.method === 'DELETE') { if (givenOf(s).times) return no(409, 'set_used', 'it was given: archive it'); sets.delete(s.id); return send(204); }
    }
    if (rest === 'retry') { if (!s.problem?.can_retry) return no(409, 'set_state', 'nothing to retry'); s.problem = null; s.retried = true; s.reading = Date.now() - READ_MS / 2; return send(200, setOut(s)); }
    if (rest === 'file') return send(200, { url: 'https://example.com/made-up.pdf', name: s.file, pages: s.pages, expires_at: iso(Date.now() + 900e3) });
    if ((m = /^pages\/(\d+)$/.exec(rest))) { const n = Number(m[1]); return n >= 1 && n <= s.pages ? send(200, { page: n, pages: s.pages, image: pageOf(s, n) }) : no(404, 'not_found', 'no such page'); }
    if (s.reading) return no(409, 'set_state', 'the set is being read');
    const full = () => ({ set: setOut(s), questions: s.questions.map(qOut), images: imagesOf(s.questions) });
    if (rest === 'questions' && req.method === 'GET') return send(200, full());
    if (rest === 'preview') { const qs = s.questions.filter((q) => !q.left); return send(200, { title: s.title, subject: s.subject, questions: qs.map((q, i) => ({ id: q.id, position: i + 1, type: q.type, answer_kind: qOut(q).answer_kind, passage: q.passage, stem: q.stem, choices: q.choices, figures: q.figures.map((f) => f.key), own: true })), images: imagesOf(qs) }); }
    /** A corrected answer reaches the homework made from the set: made-up classmates' work changes with it. */
    const again = () => { store(s); return givenOf(s).times ? 7 : 0; };
    const fields = (q, b) => {
      for (const k of ['type', 'stem', 'choices', 'correct', 'accepted', 'explanation', 'difficulty']) if (k in b) q[k] = b[k];
      if (q.type === 'mcq') { q.answer_kind = 'choice'; q.choices ??= { A: '', B: '', C: '', D: '' }; } else { q.choices = null; q.correct = null; const a = q.accepted?.[0] ?? ''; q.answer_kind = /^-?[\d.,/]+$/.test(a) ? 'number' : a.includes(';') ? 'list' : a.includes('=') ? 'equation' : /[\^()+*]|\d[a-z]/.test(a) ? 'expression' : a ? 'text' : 'number'; }
      if ('list_order' in b) q.order = b.list_order;
      if ('passage' in b) q.passage = b.passage || null;
      if ('left_out' in b) q.left = b.left_out;
      if (b.figures) { for (const f of q.figures) if (!b.figures.some((x) => x.key === f.key)) q.stem = q.stem.replace(new RegExp(`\\n*!\\[[^\\]]*\\]\\(r2:${f.key.replace(/[.]/g, '\\.')}\\)`), ''); q.figures = b.figures; for (const f of b.figures) q.stem = q.stem.replace(new RegExp(`!\\[[^\\]]*\\]\\(r2:${f.key.replace(/[.]/g, '\\.')}\\)`), `![${f.alt}](r2:${f.key})`); }
      q.edited = true; q.checked = !!answerOf(q) && !!q.stem.trim(); if (q.checked) q.why = [];
    };
    const changed = (q, marked) => ({ question: qOut(q), images: imagesOf([q]), set: setOut(s), marked_again: marked || 0 });
    if (rest === 'questions' && req.method === 'POST') { if (!String(body.stem || '').trim()) return no(422, 'invalid_homework', 'The question has no text.'); const at = Math.min(s.questions.length, body.after ?? s.questions.length); const q = { id: id('0e'), number: at + 1, passage: null, figures: [], why: [], suggestions: [], explanation: null, domain: null, skill: null, difficulty: null, edited: true, left: false, checked: false, page: null, row: 0, type: 'mcq', answer_kind: 'choice', stem: '', choices: null, correct: null, accepted: null }; const { after, ...b } = body; fields(q, b); s.questions.splice(at, 0, q); s.questions.forEach((x, i) => { x.number = i + 1; }); return send(201, changed(q)); }
    if (!(m = /^questions\/([^/]+)(?:\/(check|figures|figures\/crop))?$/.exec(rest))) return no(404, 'not_found', 'no such route');
    const q = s.questions.find((x) => x.id === m[1]); if (!q) return no(404, 'not_found', 'no such question'); s.updated = Date.now(); const before = answerOf(q);
    if (m[2] === 'check') {
      if (body.do === 'ok') { if (!answerOf(q)) return no(422, 'invalid_homework', 'This question has no answer yet.'); q.checked = true; }
      else if (body.do === 'answer') { const a = String(body.answer || '').trim(); if (!a) return no(422, 'invalid_homework', 'An answer is needed.'); if (q.type === 'mcq') { if (!q.choices[a]) return no(422, 'invalid_homework', 'No such choice.'); q.correct = a; } else q.accepted = [a, ...(q.accepted || []).filter((x) => x !== a && body.keep)]; q.checked = true; }
      else if (body.do === 'leave_out') q.left = true;
      else if (body.do === 'undo') { q.checked = false; q.left = false; } else return no(422, 'invalid_homework', 'do is ok, answer, leave_out or undo');
      const wait = s.questions.filter((x) => stateOf(x) === 'to_check'); const next = wait.find((x) => x.number > q.number) ?? wait[0] ?? null;
      const marked = before !== answerOf(q) ? again() : 0;
      return send(200, { left: wait.length, done: s.questions.filter((x) => x.checked).length, state: setOut(s).state, question: next && qOut(next), images: { ...imagesOf([q]), ...(next ? imagesOf([next]) : {}) }, checked: qOut(q), marked_again: marked });
    }
    if (!m[2] && req.method === 'PATCH') { fields(q, body); return send(200, changed(q, before !== answerOf(q) || 'list_order' in body ? again() : 0)); }
    if (m[2]) {
      const key = (m[2] === 'figures' ? query.get('key') : body.key) || `own/${uid++}.png`;
      if (m[2] === 'figures') { if (raw.length > 900 * 1024) return no(422, 'invalid_homework', 'The picture is larger than 900 KB.'); pictures.set(key, { url: `data:${req.headers['content-type']};base64,${raw.toString('base64')}`, width: 640, height: 400 }); }
      else { const w = Math.round((body.x1 - body.x0) * 820); const h = Math.round((body.y1 - body.y0) * 1160); if (!(w > 8 && h > 8)) return no(422, 'invalid_homework', 'Choose a larger part.'); const p = decodeURIComponent(pageOf(s, body.page).url.split(',')[1]); pictures.set(key, { url: `data:image/svg+xml,${encodeURIComponent(p.replace(/width="820" height="1160" viewBox="0 0 820 1160"/, `width="${w}" height="${h}" viewBox="${Math.round(body.x0 * 820)} ${Math.round(body.y0 * 1160)} ${w} ${h}"`))}`, width: w, height: h }); }
      if (!q.figures.some((f) => f.key === key)) { q.figures = [...q.figures, { key, alt: 'A picture' }]; q.stem += `\n\n![A picture](r2:${key})`; }
      q.edited = true; q.why = q.why.filter((x) => x.code !== 'picture'); if (!q.why.length && answerOf(q)) q.checked = true;
      return send(200, changed(q));
    }
    return no(405, 'method_not_allowed', req.method);
  };
};
