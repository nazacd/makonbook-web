// Mako the tutor (spec 34) as the mock plays him: the same rules as the API
// (guide while work is open, full after; off in a rush or a competition; the
// buttons free, typed messages from the day's allowance; remixes from the
// pool free, one new remix a student in any 15 days, by difficulty; no
// limits of any kind for demo.student, as on the API; counts for teachers),
// with made-up words in place of Claude. A typed reply streams word by word
// so the panel's streaming shows.

const LIMIT = 50;
const REMIX_DAYS = 15;
const UNLIMITED = new Set(['demo.student']); // the API's demo student has no allowance
const LEVELS = ['easier', 'same', 'harder'];

module.exports = ({ assessments, packages, answerLog, json, err }) => {
  const reports = new Set();
  const threads = new Map(); // id -> { id, owner, question_id, remix_id, assessment_id, kind, step, messages: [], updated }
  const sent = new Map(); // login -> [times of typed messages]
  const hintsOpened = new Map(); // `${assessment}|${question}` -> n
  const help = new Map(); // `${assessment}|${question}` -> { hints, asks, solved_together }
  const remixes = new Map(); // id -> remix
  const seen = new Map(); // `${login}|${remix}` -> { answer, correct }
  const made = new Map(); // login -> time a new remix was last made for them
  let n = 1;
  const id = () => `7a${(n++).toString(16).padStart(6, '0')}-0000-4000-8000-000000000000`;
  const iso = (t) => new Date(t).toISOString();
  const left = (login) => (UNLIMITED.has(login) ? LIMIT : LIMIT - (sent.get(login) || []).filter((t) => t > new Date().setHours(0, 0, 0, 0)).length);
  const enrolled = (me) => me.kind === 'student' && me.status !== 'registered';

  // A question by id, wherever the mock has it.
  const question = (qid) => {
    for (const a of assessments.values()) for (const q of a.questions || []) if (q.id === qid) return q;
    for (const p of Object.values(packages)) {
      for (const sec of p.sections || []) for (const m of sec.modules || []) for (const q of m.questions || []) if (q.id === qid) return q;
    }
    return { id: qid, type: 'mcq', stem: 'This question', choices: { A: '1', B: '2', C: '3', D: '4' }, correct: 'B', explanation: 'The official explanation.', difficulty: 'medium' };
  };

  // How far Mako may go: guide, full, or off (null with the error sent).
  const contextOf = (res, me, qid, aid) => {
    if (!enrolled(me)) return err(res, 403, 'enrolled_only', "Mako helps SAT MAKON's students"), null;
    if (!aid) return { mode: 'full', counted: false };
    const a = assessments.get(aid);
    if (!a || a.owner !== me.login || !(a.questions || []).some((q) => q.id === qid)) return err(res, 404, 'not_found', 'not found'), null;
    if (a.kind === 'competition' && !(a.finished_at && a.competition?.ended)) return err(res, 403, 'tutor_off', "Mako isn't here while this is being taken"), null;
    if (a.kind === 'practice') {
      if (a.finished_at) return { mode: 'full', counted: false };
      if (a.practice?.mode !== 'own_pace') return err(res, 403, 'tutor_off', "Mako isn't here while this is being taken"), null;
      return { mode: a.checked && qid in a.checked ? 'full' : 'guide', counted: false };
    }
    return { mode: a.finished_at ? 'full' : 'guide', counted: true, picked: a.finished_at ? a.answers?.[qid] : null };
  };

  const guide = (q) => ({
    hints: [
      'Read the question once more: what exactly is it asking you to find?',
      'Write down what you know, and the rule that connects it to what you want.',
      'Set it up as an equation, then solve it one small step at a time.',
    ],
    steps: [
      { ask: 'What is the question asking you to find? Say it in your own words.', explain: 'Look at the last sentence of the question: that is what you are solving for.' },
      { ask: 'Which quantities are given, and how do they change each time?', explain: 'Underline every number in the question and what it stands for.' },
      { ask: 'Write the equation that connects them. What do you get when you solve it?', explain: 'Start from the amount at the beginning and take away the same amount each time.' },
    ],
    solution: q.explanation || 'Here is how to solve it, step by step.',
  });

  const addHelp = (aid, qid, d) => {
    const k = `${aid}|${qid}`;
    const h = help.get(k) || { hints: 0, asks: 0, solved_together: false };
    help.set(k, { hints: h.hints + (d.hints || 0), asks: h.asks + (d.asks || 0), solved_together: h.solved_together || !!d.solved });
  };

  const sse = (res) => {
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache' });
    return (kind, data) => res.write(`event: ${kind}\ndata: ${JSON.stringify(data)}\n\n`);
  };
  const msg = (role, body) => ({ id: n++, role, body, created_at: iso(Date.now()) });

  const remixFor = (q, level) => {
    const math = (q.domain || '').match(/Algebra|Math|Problem|Geometry/i) || q.type === 'grid_in';
    if (math && level === 'easier')
      return { passage: null, stem: 'A tank holds 100 liters of water. Each hour, 10 liters are drained. After how many hours will exactly 60 liters remain?', choices: { A: '4', B: '6', C: '10', D: '16' }, correct: 'A', explanation: 'Let \\(h\\) be the hours. Then \\(100 - 10h = 60\\), so \\(10h = 40\\) and \\(h = 4\\). B is the liters left divided by 10; C and D come from adding instead of subtracting.' };
    if (math && level === 'harder')
      return { passage: null, stem: 'A tank holds 120 liters of water. For the first 2 hours, 9 liters are drained each hour; after that, 7.5 liters each hour. After how many hours in all will exactly 42 liters remain?', choices: { A: '8', B: '10', C: '11', D: '12' }, correct: 'B', explanation: 'After 2 hours \\(120 - 18 = 102\\) liters remain. Then \\(102 - 7.5t = 42\\) gives \\(t = 8\\) more hours, so \\(2 + 8 = 10\\) in all. A forgets the first 2 hours; C and D use one rate for every hour.' };
    if (math)
      return { passage: null, stem: 'A tank holds 120 liters of water. Each hour, 7.5 liters are drained. After how many hours will exactly 52.5 liters remain?', choices: { A: '7', B: '9', C: '12', D: '16' }, correct: 'B', explanation: 'Let \\(h\\) be the hours. Then \\(120 - 7.5h = 52.5\\), so \\(7.5h = 67.5\\) and \\(h = 9\\). Choice A forgets that the tank starts at 120; C and D come from dividing the wrong amounts.' };
    if (level === 'harder')
      return { passage: 'The collection of letters, together with the diaries that the poet kept for most of her life, ______ to the city library after years of negotiation with her family.', stem: 'Which choice completes the text so that it conforms to the conventions of Standard English?', choices: { A: 'were given', B: 'was given', C: 'have been given', D: 'are being given' }, correct: 'B', explanation: 'The subject is the singular "collection"; the phrase "together with the diaries" doesn\'t make it plural, so the verb is "was given".' };
    return { passage: 'The museum\'s new wing, designed to let in as much daylight as possible, ______ visitors with walls of glass that rise from the floor to the roof.', stem: 'Which choice completes the text so that it conforms to the conventions of Standard English?', choices: { A: 'greet', B: 'greets', C: 'have greeted', D: 'are greeting' }, correct: 'B', explanation: 'The subject is the singular "wing", so the verb must be singular: "greets". The others are plural verbs.' };
  };
  const remixOut = (r, login) => {
    const s = seen.get(`${login}|${r.id}`);
    return {
      id: r.id, question_id: r.question_id, type: r.choices ? 'mcq' : 'grid_in', passage: r.passage, stem: r.stem, choices: r.choices || {}, domain: r.domain, skill: r.skill, difficulty: r.level,
      answered: s && s.answer != null ? { answer: s.answer, correct: s.correct, correct_answer: r.correct, accepted: [], explanation: r.explanation } : null,
    };
  };

  return function route(url, req, res, me, body, query) {
    if (!url.startsWith('/v1/me/tutor')) return false;
    if (!me) return err(res, 401, 'unauthorized', 'sign in');
    const no = me.ai_permission?.allowed === false;
    if (url === '/v1/me/tutor' && req.method === 'GET') return json(res, 200, { available: enrolled(me) && !no, left: left(me.login), limit: LIMIT, ...(me.ai_permission ? { permission: me.ai_permission.allowed } : {}) });
    if (url === '/v1/me/tutor/reports' && req.method === 'POST' && me.ai_permission) {
      const which = ['message_id', 'thread_id', 'question_id', 'remix_id'].filter((k) => body[k] != null);
      if (which.length !== 1 || !['wrong', 'unclear', 'offensive', 'other'].includes(body.reason) || (body.note || '').length > 500) return err(res, 422, 'invalid_tutor', 'one answer and a reason');
      const key = `${me.login}|${which[0]}|${body[which[0]]}|${body.hint || ''}`; const again = reports.has(key); reports.add(key);
      for (const t of threads.values()) if (t.owner === me.login) for (const x of t.messages) if (x.id === body.message_id) x.reported = true;
      return json(res, again ? 200 : 201, { reported: true });
    }
    if (no && (/\/v1\/me\/tutor\/questions\//.test(url) || (url === '/v1/me/tutor/messages' && req.method === 'POST'))) return err(res, 403, 'ai_not_allowed', 'You chose not to let the AI read what you write.');

    const qm = /^\/v1\/me\/tutor\/questions\/([^/]+)(\/hints|\/remix)?$/.exec(url);
    if (qm) {
      const qid = qm[1];
      const aid = qm[2] ? body.assessment_id : query.get('assessment_id');
      const c = contextOf(res, me, qid, aid);
      if (!c) return;
      const g = guide(question(qid));
      if (!qm[2]) {
        const opened = aid ? hintsOpened.get(`${aid}|${qid}`) || 0 : 0;
        const list = [...threads.values()].filter((t) => t.owner === me.login && t.question_id === qid && !t.remix_id).sort((x, y) => y.updated - x.updated);
        const q = question(qid);
        return json(res, 200, {
          mode: c.mode, tools: { hint: true, ask: true, solve: true, remix: !(q.figures || []).length }, left: left(me.login), limit: LIMIT,
          hints: g.hints.slice(0, opened), hints_total: 3, threads: list.map((t) => ({ id: t.id, kind: t.kind, messages: t.messages.length, updated_at: iso(t.updated) })),
        });
      }
      if (qm[2] === '/hints') {
        const want = Math.max(1, Math.min(3, Number(body.n) || 1));
        if (aid && c.mode === 'guide') {
          const had = hintsOpened.get(`${aid}|${qid}`) || 0;
          if (want > had) {
            hintsOpened.set(`${aid}|${qid}`, want);
            if (c.counted) addHelp(aid, qid, { hints: want - had });
          }
        }
        return setTimeout(() => json(res, 200, { hints: g.hints.slice(0, want), total: 3 }), 350);
      }
      // A remix: from the pool, else made (a moment's wait); answered or not, since a new question says nothing of this one's answer.
      const q = question(qid);
      if ((q.figures || []).length) return err(res, 422, 'not_remixable', "a question with a figure can't be remixed");
      const level = body?.difficulty == null ? 'same' : body.difficulty;
      if (!LEVELS.includes(level)) return err(res, 422, 'invalid_tutor', 'difficulty: easier, same or harder');
      let r = [...remixes.values()].find((x) => x.question_id === qid && x.level === level && !seen.has(`${me.login}|${x.id}`));
      const make = !r;
      if (!r) {
        const next = (made.get(me.login) || 0) + REMIX_DAYS * 86400e3;
        if (!UNLIMITED.has(me.login) && next > Date.now()) return err(res, 429, 'remix_limit', 'your new remixes are used up for now', { 'Retry-After': String(Math.ceil((next - Date.now()) / 1000)) });
        made.set(me.login, Date.now());
        r = { id: id(), question_id: qid, level, domain: q.domain || 'Algebra', skill: q.skill || 'Linear equations', ...remixFor(q, level) };
        remixes.set(r.id, r);
      }
      seen.set(`${me.login}|${r.id}`, { answer: null, correct: null });
      return setTimeout(() => json(res, 200, remixOut(r, me.login)), make ? 1800 : 300);
    }

    const rm = /^\/v1\/me\/tutor\/remixes\/([^/]+)(\/check)?$/.exec(url);
    if (rm) {
      const r = remixes.get(rm[1]);
      const s = r && seen.get(`${me.login}|${r.id}`);
      if (!s) return err(res, 404, 'not_found', 'not found');
      if (rm[2]) {
        const a = String(body.answer || '').trim();
        if (!a) return err(res, 422, 'invalid_tutor', 'an answer is needed');
        if (s.answer == null) Object.assign(s, { answer: a, correct: a.toUpperCase() === r.correct });
      }
      return json(res, 200, remixOut(r, me.login));
    }

    const tm = /^\/v1\/me\/tutor\/threads\/([^/]+)$/.exec(url);
    if (tm) {
      const t = threads.get(tm[1]);
      if (!t || t.owner !== me.login) return err(res, 404, 'not_found', 'not found');
      return json(res, 200, { id: t.id, kind: t.kind, step: t.step, steps: 3, finished: t.kind === 'solve' && t.step >= 3, messages: t.messages });
    }

    if (url === '/v1/me/tutor/messages' && req.method === 'POST') {
      const remix = body.remix_id ? remixes.get(body.remix_id) : null;
      let c;
      if (remix) {
        const s = seen.get(`${me.login}|${remix.id}`);
        if (!s) return err(res, 404, 'not_found', 'not found');
        c = { mode: s.answer != null ? 'full' : 'guide', counted: false };
      } else {
        c = contextOf(res, me, body.question_id, body.assessment_id);
        if (!c) return;
      }
      const chip = body.chip || '';
      const text = String(body.message || '').trim();
      if (!chip && (!text || text.length > 600)) return err(res, 422, 'invalid_tutor', 'a message of 1 to 600 characters');
      if (!chip && left(me.login) <= 0) return err(res, 429, 'tutor_limit', "today's questions to Mako are used up");
      const q = remix ? remix : question(body.question_id);
      const g = guide(q);
      let t = body.thread_id && chip !== 'start' ? threads.get(body.thread_id) : null;
      if (!t) {
        t = { id: id(), owner: me.login, question_id: remix ? remix.question_id : body.question_id, remix_id: remix ? remix.id : null, assessment_id: body.assessment_id || null, kind: body.kind === 'solve' && !remix ? 'solve' : 'ask', step: 0, messages: [], updated: Date.now() };
        threads.set(t.id, t);
      }
      const write = sse(res);
      write('thread', { thread_id: t.id });
      let said = text;
      let reply;
      let stream = false;
      if (chip === 'explain') {
        said = 'Explain this question';
        reply = c.mode === 'full' ? (remix ? remix.explanation : g.solution) : `I'll explain it all once you've answered it. For now, here's a nudge: ${g.hints[0]}`;
      } else if (chip.startsWith('why:')) {
        const l = chip.slice(4).toUpperCase();
        said = `Why ${l}?`;
        reply = c.mode !== 'full' ? `I can't say which choices are right or wrong while this is open. Try this: ${g.hints[0]}` : l === q.correct ? `**${l}** is right: it is what you get when you set the equation up and solve it carefully.` : `**${l}** is a trap: it comes from a small slip, like taking away the amount once too few or using the wrong starting value.`;
      } else if (chip === 'start') {
        said = 'Let’s solve it together';
        t.step = 0;
        reply = `Let's do it step by step. ${g.steps[0].ask}`;
      } else if (chip === 'stuck') {
        said = 'I’m not sure';
        const st = g.steps[Math.min(t.step, 2)];
        reply = `${st.explain} ${st.ask}`;
      } else if (t.kind === 'solve' && t.step < 3) {
        t.step++;
        reply = t.step < 3 ? `Good, that's it. ${g.steps[t.step].ask}` : c.mode === 'full' ? `Well done, you've solved it: the answer is **${q.correct}**.` : 'Well done! Now choose your answer.';
      } else {
        stream = c.mode === 'full';
        reply = c.mode === 'full'
          ? `Good question. ${g.solution} If a step is unclear, tell me which one and I'll go through it with you.`
          : `Let's think about it rather than me giving it away: ${g.hints[Math.min(1, g.hints.length - 1)]} What do you get?`;
        sent.set(me.login, [...(sent.get(me.login) || []), Date.now()]);
        if (c.counted && c.mode === 'guide' && t.assessment_id) addHelp(t.assessment_id, t.question_id, { asks: 1 });
      }
      if (chip === 'start' && c.counted && c.mode === 'guide' && t.assessment_id) addHelp(t.assessment_id, t.question_id, { solved: true });
      const stu = msg('student', said);
      const mako = msg('mako', reply);
      t.messages.push(stu, mako);
      t.updated = Date.now();
      const done = () => {
        write('done', { thread_id: t.id, student: stu, mako, left: left(me.login), step: t.step, steps: 3, finished: t.kind === 'solve' && t.step >= 3 });
        res.end();
      };
      if (!stream) return setTimeout(done, chip ? 250 : 900);
      const words = reply.split(/(?<= )/);
      let k = 0;
      const tick = () => {
        if (k >= words.length) return done();
        write('delta', { text: words.slice(k, k + 3).join('') });
        k += 3;
        setTimeout(tick, 60);
      };
      return setTimeout(tick, 500);
    }
    return false;
  };
};

