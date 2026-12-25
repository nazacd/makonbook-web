// The fictional API's Arena (spec 32): live duels with the made-up bank, a
// queue, bots, Elo, the stream (server-sent events), a leaderboard with
// made-up players. Required by api.cjs with what it shares. The same rules as
// the real engine, with a shorter wait for a bot (6 s). Two browsers signed in
// as demo.student and demo.teacher can play each other.

const FORMATS = [
  { code: 'bullet', name: 'Bullet', blurb: 'Fast, mostly easy', questions: 7, seconds: 30, mix: { easy: 5, medium: 2 } },
  { code: 'blitz', name: 'Blitz', blurb: 'Balanced mix', questions: 5, seconds: 60, mix: { easy: 1, medium: 3, hard: 1 } },
  { code: 'rapid', name: 'Rapid', blurb: 'Hard, deliberate', questions: 3, seconds: 120, mix: { medium: 1, hard: 2 } },
];
const BOTS = [
  ['bot-sardor', 'Sardor Qodirov', 720, 760], ['bot-malika', 'Malika Tursunova', 760, 820], ['bot-jasur', 'Jasur Ergashev', 800, 740],
  ['bot-nilufar', 'Nilufar Rahimova', 830, 880], ['bot-bekzod', 'Bekzod Hamidov', 870, 810], ['bot-dilnoza', 'Dilnoza Saidova', 900, 950],
  ['bot-otabek', 'Otabek Yusupov', 930, 890], ['bot-shahzoda', 'Shahzoda Karimova', 950, 1000], ['bot-ulugbek', 'Ulug‘bek Nazarov', 980, 940],
  ['bot-madina', 'Madina Abdullayeva', 1000, 1020], ['bot-javohir', 'Javohir Islomov', 1020, 980], ['bot-sevara', 'Sevara Mirzayeva', 1040, 1070],
  ['bot-azizbek', 'Azizbek Tojiboyev', 1060, 1030], ['bot-kamola', 'Kamola Usmonova', 1080, 1110], ['bot-timur', 'Timur Alimov', 1110, 1060],
  ['bot-zarina', 'Zarina Xolmatova', 1130, 1160], ['bot-sherzod', 'Sherzod Rasulov', 1160, 1120], ['bot-mohira', 'Mohira Ismoilova', 1190, 1210],
  ['bot-akmal', 'Akmal Jo‘rayev', 1220, 1180], ['bot-gulnoza', 'Gulnoza Sobirova', 1250, 1280], ['bot-doston', 'Doston Mahmudov', 1290, 1240],
  ['bot-feruza', 'Feruza Qosimova', 1320, 1350], ['bot-ravshan', 'Ravshan Olimov', 1360, 1300], ['bot-laylo', 'Laylo Hasanova', 1400, 1420],
  ['bot-ilhom', 'Ilhom Valiyev', 1440, 1390], ['bot-nodira', 'Nodira Ahmedova', 1480, 1500], ['bot-firdavs', 'Firdavs Ortiqov', 1530, 1470],
  ['bot-muslima', 'Muslima Yo‘ldosheva', 1570, 1590], ['bot-bobur', 'Bobur Sultonov', 1620, 1560], ['bot-oydin', 'Oydin Rustamova', 1680, 1700],
].map(([code, name, math, english]) => ({ code, name, math, english }));
const COUNTDOWN = 3000; const REVEAL = 2500; const BREAK = 5000; const BOT_FILL = 6000;
const DIFF_RATING = { easy: 850, medium: 1050, hard: 1250 };
const iso = (t) => new Date(t).toISOString();
const tier = (r) => (r >= 1700 ? 'master' : r >= 1500 ? 'diamond' : r >= 1300 ? 'platinum' : r >= 1100 ? 'gold' : r >= 900 ? 'silver' : 'bronze');
const points = (ok, ms, limit) => (ok ? Math.round(100 + 50 * Math.max(0, Math.min(1, 1 - ms / limit))) : 0);
const elo = (r, o, score, games) => Math.round((games < 10 ? 48 : 32) * (score - 1 / (1 + 10 ** ((o - r) / 400))));
const uuid = () => require('crypto').randomUUID();

module.exports = function arena(ctx) {
  const { people, bank, roster, json, err } = ctx;
  // Players: an id per person, and made-up classmates on the board.
  const ids = new Map(); let nextId = 1;
  const pid = (p) => { if (!ids.has(p.login)) ids.set(p.login, nextId++); return ids.get(p.login); };
  const fake = new Map(); // id -> { name, teacher, ratings }
  roster.slice(0, 14).forEach(([, first, last], i) => {
    const id = 500 + i; const math = 1220 - i * 31; const english = 1180 - ((i * 47) % 300);
    const games = 12 + ((i * 7) % 30);
    fake.set(id, { card: { id, name: `${first} ${last[0]}.`, username: null, teacher: false, photo_url: null },
      ratings: { math: { rating: math, best: math + 20, games, wins: Math.round(games * 0.55), losses: games - Math.round(games * 0.55), draws: 0 }, english: { rating: english, best: english, games: games - 4, wins: Math.round((games - 4) / 2), losses: Math.floor((games - 4) / 2), draws: 0 } } });
  });
  const settings = new Map(); // id -> { challenge, show_live }
  const ratings = new Map(); // id -> { math, english }
  const ratingsOf = (id) => {
    if (fake.has(id)) return fake.get(id).ratings;
    if (!ratings.has(id)) ratings.set(id, { math: { rating: 1000, best: 1000, games: 0, wins: 0, losses: 0, draws: 0 }, english: { rating: 1000, best: 1000, games: 0, wins: 0, losses: 0, draws: 0 } });
    return ratings.get(id);
  };
  const personOf = (id) => Object.values(people).find((p) => ids.get(p.login) === id);
  const card = (id) => {
    if (fake.has(id)) return fake.get(id).card;
    const p = personOf(id); if (!p) return null;
    return { id, name: p.username || `${p.first_name} ${p.last_name[0]}.`, username: p.username, teacher: p.kind === 'teacher', photo_url: p.photo_url };
  };
  const everyone = () => [...fake.keys(), ...[...ids.values()]];
  const standings = (id) => ['math', 'english'].map((subject) => {
    const r = ratingsOf(id)[subject];
    const ranked = everyone().map((x) => ({ x, r: ratingsOf(x)[subject] })).filter((e) => e.r.games > 0).sort((a, b) => b.r.rating - a.r.rating || b.r.games - a.r.games || a.x - b.x);
    const at = ranked.findIndex((e) => e.x === id);
    return { subject, ...r, tier: tier(r.rating), rank: r.games > 0 && at >= 0 ? at + 1 : null, total: ranked.length };
  });

  // The stream.
  const conns = new Map(); // id -> Set(res)
  const watchers = new Map(); // match id -> Set(res)
  const send = (res, kind, data) => { try { res.write(`event: ${kind}\ndata: ${JSON.stringify(data)}\n\n`); } catch { /* gone */ } };
  const toPlayer = (id, kind, data) => { for (const r of conns.get(id) || []) send(r, kind, data); };

  // Matches.
  const matches = new Map(); // id -> match
  const inMatch = new Map(); // player id -> match id
  const queue = new Map(); // player id -> ticket
  const history = []; // finished matches

  function draw(subject, topics, n, mix, used) {
    const pool = bank[subject].filter((q) => q.type === 'mcq' && !used.has(q.id) && (!topics.length || topics.map((t) => t.toLowerCase()).includes(q.skill.toLowerCase())));
    const by = { easy: [], medium: [], hard: [] };
    for (const q of [...pool].sort(() => Math.random() - 0.5)) (by[q.difficulty] || by.medium).push(q);
    const out = [];
    for (const d of ['easy', 'medium', 'hard']) for (let i = 0; i < (mix[d] || 0); i++) { const q = by[d].shift() || by.medium.shift() || by.easy.shift() || by.hard.shift(); if (q) out.push(q); }
    return out.slice(0, n);
  }
  const mixFor = (format, n) => { const f = FORMATS.find((x) => x.code === format); if (f && f.questions === n) return f.mix; const m = { easy: 0, medium: 0, hard: 0 }; for (let i = 0; i < n; i++) m[['easy', 'medium', 'hard'][i % 3]]++; return m; };

  function view(m, you) {
    const g = m.games[m.game - 1];
    const ans = (s) => m.answers[`${m.game}:${m.index}:${s}`];
    const gp = (game) => [1, 2].map((s) => Object.entries(m.answers).filter(([k]) => k.startsWith(`${game}:`) && k.endsWith(`:${s}`)).reduce((a, [, v]) => a + v.points, 0));
    const now = gp(m.game);
    const q = g && g.qs[m.index];
    const strip = (q) => ({ id: q.id, passage: q.passage, stem: q.stem, choices: q.choices, figures: [], images: {}, domain: q.domain, skill: q.skill, difficulty: q.difficulty });
    return {
      id: m.id, subject: m.subject, format: m.format, questions: m.questions, seconds: m.seconds, best_of: m.best_of, kind: m.kind, topics: m.topics, public: true,
      status: m.status, phase: m.phase, game: m.game, index: m.index, count: g ? g.qs.length : 0, phase_ends_at: m.status === 'playing' ? iso(m.ends) : null,
      server_time: iso(Date.now()), you, spectators: (watchers.get(m.id) || new Set()).size,
      seats: m.seats.map((s, i) => { const a = ans(i + 1); return { seat: i + 1, player: s.player ? card(s.player) : null, bot: s.bot || null, rating: s.rating, rating_after: s.after ?? null,
        points: g && g.done ? g.points[i] : now[i], total: s.total, games_won: s.won, answered: !!a, choice: a && (you === i + 1 || m.phase !== 'question') ? a.choice : null, resigned: !!s.resigned }; }),
      question: m.status === 'playing' && (m.phase === 'question' || m.phase === 'reveal') && q ? strip(q) : null,
      reveal: m.phase === 'reveal' && q ? { correct: q.correct, answers: [1, 2].map((s) => ({ seat: s, choice: ans(s)?.choice ?? null, correct: !!ans(s)?.correct, points: ans(s)?.points ?? 0, ms: ans(s)?.ms ?? 0 })) } : null,
      games: m.games.map((x, i) => ({ game: i + 1, points: x.done ? x.points : gp(i + 1), done: x.done })), result: m.status === 'playing' ? null : m.result,
      created_at: iso(m.created), finished_at: m.finished ? iso(m.finished) : null,
    };
  }
  function publish(m) {
    m.seats.forEach((s, i) => s.player && toPlayer(s.player, 'match', view(m, i + 1)));
    for (const r of watchers.get(m.id) || []) send(r, 'match', view(m, 0));
  }
  function phase(m, name, ms, next) {
    m.seq++; const seq = m.seq; m.phase = name; m.ends = Date.now() + ms;
    if (next) setTimeout(() => { if (m.seq === seq && m.status === 'playing') next(); }, ms);
  }
  function open(m) {
    phase(m, 'question', m.seconds * 1000, () => timeUp(m)); m.qStart = Date.now();
    const q = m.games[m.game - 1].qs[m.index]; const seq = m.seq;
    m.seats.forEach((s, i) => {
      const brain = s.bot || s.ai; if (!brain) return;
      const r = brain[m.subject]; const p = Math.max(0.15, Math.min(0.95, 1 / (1 + 10 ** (((DIFF_RATING[q.difficulty] || 1050) - r) / 400))));
      const right = Math.random() < p; const wrong = Object.keys(q.choices).filter((k) => k !== q.correct);
      const choice = right ? q.correct : wrong[Math.floor(Math.random() * wrong.length)];
      const delay = m.seconds * 1000 * Math.max(0.08, Math.min(0.95, (0.25 + Math.random() * 0.5) * (1 + (1050 - r) / 2500)));
      setTimeout(() => { if (m.seq === seq && m.phase === 'question') record(m, i + 1, choice); }, delay);
    });
    publish(m);
  }
  function record(m, seat, choice) {
    const key = `${m.game}:${m.index}:${seat}`; if (m.answers[key]) return 'already_answered';
    const q = m.games[m.game - 1].qs[m.index];
    const ms = choice == null ? m.seconds * 1000 : Math.min(m.seconds * 1000, Date.now() - m.qStart);
    const ok = choice != null && choice === q.correct;
    m.answers[key] = { choice, correct: ok, ms, points: points(ok, ms, m.seconds * 1000) };
    if (m.answers[`${m.game}:${m.index}:1`] && m.answers[`${m.game}:${m.index}:2`]) reveal(m); else publish(m);
    return null;
  }
  function timeUp(m) { for (const s of [1, 2]) if (!m.answers[`${m.game}:${m.index}:${s}`]) m.answers[`${m.game}:${m.index}:${s}`] = { choice: null, correct: false, ms: m.seconds * 1000, points: 0 }; reveal(m); }
  function reveal(m) { phase(m, 'reveal', REVEAL, () => (m.index + 1 < m.games[m.game - 1].qs.length ? (m.index++, open(m)) : endGame(m))); publish(m); }
  function endGame(m) {
    const g = m.games[m.game - 1]; g.done = true;
    g.points = [1, 2].map((s) => Object.entries(m.answers).filter(([k]) => k.startsWith(`${m.game}:`) && k.endsWith(`:${s}`)).reduce((a, [, v]) => a + v.points, 0));
    if (g.points[0] > g.points[1]) m.seats[0].won++; else if (g.points[1] > g.points[0]) m.seats[1].won++;
    m.seats[0].total += g.points[0]; m.seats[1].total += g.points[1];
    if (m.best_of === 1 || m.seats.some((s) => s.won >= 2) || m.game >= 3) return finish(m, 0);
    phase(m, 'break', BREAK, () => { const used = new Set(m.games.flatMap((x) => x.qs.map((q) => q.id))); m.games.push({ qs: draw(m.subject, m.topics, m.questions, mixFor(m.format, m.questions), used), done: false }); m.game++; m.index = 0; open(m); });
    publish(m);
  }
  function finish(m, resigned) {
    const [a, b] = m.seats;
    m.result = resigned ? 3 - resigned : m.best_of === 3 && a.won !== b.won ? (a.won > b.won ? 1 : 2) : a.total > b.total ? 1 : b.total > a.total ? 2 : 0;
    m.seq++; m.status = 'finished'; m.phase = 'finished'; m.finished = Date.now();
    if (m.kind === 'ranked' && a.player && b.player) {
      const score = m.result === 1 ? [1, 0] : m.result === 2 ? [0, 1] : [0.5, 0.5];
      const rs = m.seats.map((s) => ratingsOf(s.player)[m.subject]); const before = rs.map((r) => r.rating);
      m.seats.forEach((s, i) => { const r = rs[i]; r.rating = Math.max(100, r.rating + elo(before[i], before[1 - i], score[i], r.games)); r.best = Math.max(r.best, r.rating); r.games++;
        if (score[i] === 1) r.wins++; else if (score[i] === 0) r.losses++; else r.draws++; s.after = r.rating; });
    }
    for (const s of m.seats) if (s.player && inMatch.get(s.player) === m.id) inMatch.delete(s.player);
    history.unshift(m);
    publish(m);
    if (m.onFinish) m.onFinish(m);
  }
  function start(spec) {
    const f = FORMATS.find((x) => x.code === spec.format);
    const questions = f ? f.questions : Math.max(1, Math.min(15, spec.questions || 5));
    const seconds = f ? f.seconds : Math.max(10, Math.min(300, spec.seconds || 60));
    const qs = draw(spec.subject, spec.topics || [], questions, mixFor(spec.format, questions), new Set());
    if (!qs.length) return { error: [409, 'no_questions', 'no questions for those topics'] };
    const m = { id: uuid(), subject: spec.subject, format: spec.format, questions, seconds, best_of: spec.best_of === 3 ? 3 : 1, kind: spec.kind, topics: spec.topics || [], created: Date.now(),
      seats: spec.seats.map((s) => ({ player: s.player || null, bot: s.bot || null, ai: s.ai || null, rating: s.bot ? s.bot[spec.subject] : ratingsOf(s.player)[spec.subject].rating, total: 0, won: 0 })),
      onFinish: spec.onFinish || null,
      games: [{ qs, done: false }], game: 1, index: 0, answers: {}, status: 'playing', phase: 'countdown', seq: 0, ends: 0 };
    matches.set(m.id, m);
    for (const s of m.seats) if (s.player) { inMatch.set(s.player, m.id); queue.delete(s.player); }
    phase(m, 'countdown', COUNTDOWN, () => open(m)); publish(m);
    return { match: m };
  }

  // The queue: same ask, nearest rating, a bot after BOT_FILL if allowed.
  setInterval(() => {
    const now = Date.now(); const tickets = [...queue.values()].sort((a, b) => a.since - b.since); const used = new Set();
    for (const a of tickets) {
      if (used.has(a.player)) continue;
      const b = tickets.find((t) => t !== a && !used.has(t.player) && t.key === a.key);
      let m = null;
      if (b) { used.add(a.player); used.add(b.player); m = start({ ...a.in, kind: a.in.ranked ? 'ranked' : 'casual', seats: [{ player: a.player }, { player: b.player }] }).match; }
      else if (a.in.bots && now - a.since >= BOT_FILL) { used.add(a.player); const r = ratingsOf(a.player)[a.in.subject].rating; const bot = BOTS.reduce((x, y) => (Math.abs(y[a.in.subject] - r) < Math.abs(x[a.in.subject] - r) ? y : x)); m = start({ ...a.in, kind: 'bot', seats: [{ player: a.player }, { bot }] }).match; }
      if (m) for (const s of m.seats) if (s.player) toPlayer(s.player, 'queue', { searching: false, since: null, range: 0, input: null, match_id: m.id });
    }
  }, 500);
  const qstatus = (id) => { const t = queue.get(id); if (!t) return { searching: false, since: null, range: 0, input: null, match_id: null }; const w = Date.now() - t.since; return { searching: true, since: iso(t.since), range: w >= 45000 ? 0 : Math.min(800, 100 + 50 * Math.floor(w / 3000)), input: t.in, match_id: null }; };

  function playerPage(id, viewer) {
    const c = card(id); if (!c) return null;
    const mine = history.filter((m) => m.seats.some((s) => s.player === id));
    const rec = { matches: mine.length, wins: 0, losses: 0, draws: 0, streak: 0, best_streak: 0 }; let run = 0; let current = true;
    for (const m of mine) { const seat = m.seats.findIndex((s) => s.player === id) + 1; if (m.result === 0) rec.draws++; else if (m.result === seat) rec.wins++; else rec.losses++;
      if (m.result === seat) run++; else { if (current) { rec.streak = run; current = false; } rec.best_streak = Math.max(rec.best_streak, run); run = 0; } }
    if (current) rec.streak = run; rec.best_streak = Math.max(rec.best_streak, run);
    const hist = { math: [], english: [] };
    for (const m of [...mine].reverse()) { const s = m.seats.find((x) => x.player === id); if (m.kind === 'ranked' && s.after != null) hist[m.subject].push({ at: iso(m.finished), rating: s.after }); }
    const days = new Map(); for (const m of mine) { const d = iso(m.finished).slice(0, 10); days.set(d, (days.get(d) || 0) + 1); }
    const since = new Date(); since.setUTCDate(since.getUTCDate() - 7 * 25 - ((since.getUTCDay() + 6) % 7));
    return { player: c, ratings: standings(id), record: rec, history: hist, activity: [...days].map(([day, matches]) => ({ day, matches })), since: iso(since).slice(0, 10),
      me: id === viewer, playing: inMatch.get(id) ?? null, settings: id === viewer ? settings.get(id) || { challenge: 'everyone', show_live: true } : null,
      relation: id === viewer ? 'none' : relation(viewer, id), blocked: blocks.has(`${viewer}>${id}`), can_challenge: id !== viewer && mayChallenge(viewer, id), online: online(id) };
  }
  const summary = (m, id) => { const you = m.seats.findIndex((s) => s.player === id) + 1; const v = view(m, you);
    return { id: m.id, subject: m.subject, format: m.format, kind: m.kind, best_of: m.best_of, finished_at: iso(m.finished), outcome: m.result === 0 ? 'draw' : m.result === you ? 'win' : 'loss', seats: v.seats, you }; };

  // The social side (spec 32.6–32.8): friends, blocks, rooms, chat, live.
  const friendsOf = new Map(); // `${a}:${b}` -> { requester, accepted }
  const pairKey = (a, b) => (a < b ? `${a}:${b}` : `${b}:${a}`);
  const blocks = new Set(); // `${blocker}>${blocked}`
  const blockedEither = (a, b) => blocks.has(`${a}>${b}`) || blocks.has(`${b}>${a}`);
  const areFriends = (a, b) => !!friendsOf.get(pairKey(a, b))?.accepted;
  const relation = (me, other) => { const f = friendsOf.get(pairKey(me, other)); return !f ? 'none' : f.accepted ? 'friends' : f.requester === me ? 'requested' : 'incoming'; };
  const rooms = new Map(); // id -> room
  const messages = []; // { id, channel, player, body, data, created, edited, deleted, review, category }
  const moderation = require('./moderation.cjs');
  const mutedUntil = new Map(); // player -> ms
  const removals = new Map(); // player -> [times]
  // Others read a message once the check passed it (spec 33).
  const seen = (m, reader) => !m.review || m.review === 'ok' || m.player === reader;
  const whereOf = (key) => (key === 'global' ? 'global' : key.startsWith('dm:') ? 'direct' : 'match');
  let nextMsg = 1;
  const reads = new Map(); // `${player}|${channel}` -> last id
  const sent = new Map(); // player -> [times]
  const online = (id) => !!conns.get(id)?.size;
  const chanKey = (name, me) => { if (name === 'global') return 'global'; const d = /^dm-(\d+)$/.exec(name); if (d) { const o = Number(d[1]); return `dm:${Math.min(me, o)}:${Math.max(me, o)}`; } const m = /^match-(.+)$/.exec(name); return m ? `match:${m[1]}` : null; };
  const nameFor = (key, reader) => { if (key.startsWith('dm:')) { const [, a, b] = key.split(':').map(Number); return `dm-${a === reader ? b : a}`; } return key.replace('match:', 'match-'); };
  const msgOut = (m, reader) => {
    const gone = m.deleted || !seen(m, reader);
    return { id: m.id, channel: nameFor(m.channel, reader), player: m.player ? card(m.player) : null, body: gone ? '' : m.body, data: m.data || null, created_at: iso(m.created), edited_at: m.edited ? iso(m.edited) : null,
      deleted: !!gone, mine: m.player === reader, pending: m.player === reader && m.review === 'pending', removed: m.player === reader && m.review === 'removed' ? m.category : null };
  };
  // A message others may not read goes to its writer alone (unless they read an earlier text: shown).
  const deliver = (m, shown) => {
    if (m.player && m.review && m.review !== 'ok' && !shown) return toPlayer(m.player, 'chat', msgOut(m, m.player));
    deliverAll(m);
  };
  // The check answers a moment later; three removals in a day mute for an hour.
  const check = (m, shown) => {
    const text = m.body;
    setTimeout(() => {
      if (m.deleted || m.body !== text || m.review !== 'pending') return;
      const v = moderation.judge(text, whereOf(m.channel));
      m.review = v.allowed ? 'ok' : 'removed';
      m.category = v.allowed ? null : v.category;
      deliver(m, shown);
      if (!v.allowed && v.category !== 'self_harm') {
        const times = [...(removals.get(m.player) || []).filter((t) => Date.now() - t < 86400e3), Date.now()];
        removals.set(m.player, times);
        if (times.length >= 3) mutedUntil.set(m.player, Date.now() + 3600e3);
      }
    }, moderation.DELAY);
  };
  const muted = (id) => (mutedUntil.get(id) || 0) > Date.now();
  const deliverAll = (m) => {
    const to = new Set();
    if (m.channel === 'global') for (const id of conns.keys()) to.add(id);
    else if (m.channel.startsWith('dm:')) m.channel.split(':').slice(1).map(Number).forEach((id) => to.add(id));
    else { const mt = matches.get(m.channel.slice(6)); if (mt) mt.seats.forEach((s) => s.player && to.add(s.player)); for (const r of watchers.get(m.channel.slice(6)) || []) send(r, 'chat', msgOut(m, 0)); }
    for (const id of to) if (!m.player || !blockedEither(id, m.player)) toPlayer(id, 'chat', msgOut(m, id));
  };
  const systemCard = (data) => { const m = { id: nextMsg++, channel: 'global', player: null, body: '', data, created: Date.now() }; messages.push(m); deliver(m); };
  const cupsApi = require('./arena-cups.cjs')({ card, ratingsOf, fake, start, matches, inMatch, conns, toPlayer, systemCard, json, err, iso, uuid, blockedEither: (a, b) => blockedEither(a, b) });
  const roomOut = (r) => ({ id: r.id, code: r.code, host: card(r.host), invited: r.invited ? card(r.invited) : null, subject: r.subject, format: r.format, questions: r.questions, seconds: r.seconds, best_of: r.best_of, topics: r.topics, open: r.open, created_at: iso(r.created), expires_at: iso(r.created + 30 * 60e3) });
  const mayChallenge = (me, other) => { if (blockedEither(me, other)) return false; const c = (settings.get(other) || { challenge: 'everyone' }).challenge; return c === 'everyone' || (c === 'friends' && areFriends(me, other)); };

  function social(url, req, res, id, body, q) {
    const ok = () => { res.writeHead(204); res.end(); return true; };
    const other = (s) => Number(s);
    if (url === '/v1/arena/players' && req.method === 'GET') {
      const text = (q.get('q') || '').toLowerCase(); if (text.length < 2) return json(res, 200, { players: [] });
      const hits = [...ids.values()].filter((x) => x !== id && !blockedEither(id, x) && card(x) && `${card(x).name} ${card(x).username || ''}`.toLowerCase().includes(text)).slice(0, 20);
      return json(res, 200, { players: hits.map((x) => ({ player: card(x), ratings: { math: ratingsOf(x).math.rating, english: ratingsOf(x).english.rating }, relation: relation(id, x), online: online(x) })) });
    }
    if (url === '/v1/arena/friends' && req.method === 'GET') {
      const out = { friends: [], incoming: [], outgoing: [], blocked: [] };
      for (const [k, f] of friendsOf) { const [a, b] = k.split(':').map(Number); if (a !== id && b !== id) continue; const o = a === id ? b : a; if (!card(o)) continue;
        if (f.accepted) out.friends.push({ player: card(o), ratings: { math: ratingsOf(o).math.rating, english: ratingsOf(o).english.rating }, online: online(o), playing: inMatch.get(o) ?? null });
        else (f.requester === id ? out.outgoing : out.incoming).push(card(o)); }
      for (const b of blocks) { const [x, y] = b.split('>').map(Number); if (x === id && card(y)) out.blocked.push(card(y)); }
      return json(res, 200, out);
    }
    const fm = /^\/v1\/arena\/(friends|blocks)\/(\d+)$/.exec(url);
    if (fm) {
      const o = other(fm[2]); if (o === id) return err(res, 422, 'yourself', 'that\'s you'); if (!card(o)) return err(res, 404, 'not_found', 'no such player');
      if (fm[1] === 'friends' && req.method === 'PUT') {
        if (blockedEither(id, o)) return err(res, 403, 'blocked', 'one of you blocked the other');
        const k = pairKey(id, o); const f = friendsOf.get(k);
        if (f && !f.accepted && f.requester === o) f.accepted = true; else if (!f) friendsOf.set(k, { requester: id, accepted: false });
        toPlayer(o, 'friends', {}); return json(res, 200, { relation: friendsOf.get(k).accepted ? 'friends' : 'requested' });
      }
      if (fm[1] === 'friends' && req.method === 'DELETE') { friendsOf.delete(pairKey(id, o)); toPlayer(o, 'friends', {}); return ok(); }
      if (fm[1] === 'blocks' && req.method === 'PUT') { blocks.add(`${id}>${o}`); friendsOf.delete(pairKey(id, o)); toPlayer(o, 'friends', {}); return ok(); }
      if (fm[1] === 'blocks' && req.method === 'DELETE') { blocks.delete(`${id}>${o}`); return ok(); }
    }
    if (url === '/v1/arena/rooms' && req.method === 'GET') {
      const list = [...rooms.values()].sort((a, b) => b.created - a.created);
      return json(res, 200, { mine: (() => { const r = list.find((x) => x.host === id); return r ? roomOut(r) : null; })(), open: list.filter((r) => r.open && !r.invited && r.host !== id && !blockedEither(id, r.host)).map(roomOut), invites: list.filter((r) => r.invited === id).map(roomOut) });
    }
    if (url === '/v1/arena/rooms' && req.method === 'POST') {
      if (inMatch.has(id)) return json(res, 409, { error: { code: 'in_match', message: 'you are in a match being played', request_id: 'req_demo' }, match_id: inMatch.get(id) });
      if (!['math', 'english'].includes(body.subject) || !['bullet', 'blitz', 'rapid', 'custom'].includes(body.format)) return err(res, 422, 'invalid_arena', 'math or english; a format');
      if (body.invite != null && !mayChallenge(id, Number(body.invite))) return err(res, 403, 'not_accepting', 'they don\'t take challenges from you');
      for (const [k, r] of rooms) if (r.host === id) rooms.delete(k);
      const f = FORMATS.find((x) => x.code === body.format);
      const r = { id: uuid(), code: Math.random().toString(36).slice(2, 8).toUpperCase(), host: id, invited: body.invite != null ? Number(body.invite) : null, subject: body.subject, format: body.format,
        questions: f ? f.questions : body.questions || 5, seconds: f ? f.seconds : body.seconds || 60, best_of: body.best_of === 3 ? 3 : 1, topics: body.topics || [], open: !!body.open && body.invite == null, created: Date.now() };
      rooms.set(r.id, r); if (r.invited) toPlayer(r.invited, 'challenge', { room: roomOut(r) });
      return json(res, 201, roomOut(r));
    }
    if (url === '/v1/arena/rooms/join' && req.method === 'POST') {
      const r = [...rooms.values()].find((x) => x.code === String(body.code || '').trim().toUpperCase());
      if (!r || r.host === id || (r.invited && r.invited !== id) || blockedEither(id, r.host)) return err(res, 404, 'no_room', 'no room with that code');
      if (inMatch.has(id)) return json(res, 409, { error: { code: 'in_match', message: 'you are in a match being played', request_id: 'req_demo' }, match_id: inMatch.get(id) });
      rooms.delete(r.id);
      const st = start({ subject: r.subject, format: r.format, questions: r.questions, seconds: r.seconds, best_of: r.best_of, topics: r.topics, kind: 'friendly', seats: [{ player: r.host }, { player: id }] });
      if (st.error) return err(res, ...st.error);
      toPlayer(r.host, 'room', { room_id: r.id, match_id: st.match.id }); return json(res, 200, view(st.match, 2));
    }
    const rm = /^\/v1\/arena\/rooms\/([^/]+)$/.exec(url);
    if (rm && req.method === 'DELETE') { const r = rooms.get(rm[1]); if (!r || (r.host !== id && r.invited !== id)) return err(res, 404, 'no_room', 'no such room'); rooms.delete(r.id);
      if (r.host === id && r.invited) toPlayer(r.invited, 'challenge', { room_id: r.id, closed: true }); else if (r.invited === id) toPlayer(r.host, 'room', { room_id: r.id, declined: true }); return ok(); }
    if (url === '/v1/arena/live') {
      return json(res, 200, { matches: [...matches.values()].filter((m) => m.status === 'playing' && !m.seats.some((s) => s.player && blockedEither(id, s.player))).map((m) => { const v = view(m, 0);
        return { id: m.id, subject: m.subject, format: m.format, kind: m.kind, best_of: m.best_of, seats: v.seats, game: m.game, index: m.index, count: v.count, spectators: v.spectators, created_at: iso(m.created) }; }) });
    }
    if (url === '/v1/arena/chat' && req.method === 'GET') {
      const unread = (key) => messages.filter((m) => m.channel === key && !m.deleted && seen(m, id) && m.player !== id && m.id > (reads.get(`${id}|${key}`) || 0)).length;
      // The last one everyone may read (in a direct chat, or one's own still being checked).
      const last = (key) => { const l = messages.filter((m) => m.channel === key && !m.deleted && (!m.review || m.review === 'ok' || (key !== 'global' && m.player === id && m.review === 'pending'))).pop(); return l ? msgOut(l, id) : null; };
      const fr = [...friendsOf].filter(([k, f]) => f.accepted && k.split(':').map(Number).includes(id)).map(([k]) => k.split(':').map(Number).find((x) => x !== id));
      return json(res, 200, { chats: [{ channel: 'global', player: null, online: false, last: last('global'), unread: 0 }, ...fr.map((o) => ({ channel: `dm-${o}`, player: card(o), online: online(o), last: last(pairKey(id, o).replace(/^/, 'dm:')), unread: unread(`dm:${pairKey(id, o)}`) }))] });
    }
    const cm = /^\/v1\/arena\/chat\/([^/]+)(\/read)?$/.exec(url);
    if (cm) {
      const key = chanKey(cm[1], id); if (!key) return err(res, 404, 'not_found', 'no such chat');
      if (key.startsWith('dm:')) { const o = Number(cm[1].slice(3)); if (!areFriends(id, o) || blockedEither(id, o)) return err(res, 403, 'not_friends', 'direct messages are between friends'); }
      if (cm[2]) { reads.set(`${id}|${key}`, Math.max(reads.get(`${id}|${key}`) || 0, Number(body.last_id) || 0)); return ok(); }
      if (req.method === 'GET') { const before = Number(q.get('before')) || Infinity; const list = messages.filter((m) => m.channel === key && !m.deleted && seen(m, id) && m.id < before && !(m.player && blockedEither(id, m.player))).slice(-50); return json(res, 200, { messages: list.map((m) => msgOut(m, id)) }); }
      const text = String(body.body || '').trim(); if (!text || text.length > 500) return err(res, 422, 'invalid_arena', 'a message of 1 to 500 characters');
      if (muted(id)) return json(res, 403, { error: { code: 'muted', message: "you can't write in the chats for a while", request_id: 'req_demo' }, muted_until: iso(mutedUntil.get(id)) });
      const times = (sent.get(id) || []).filter((t) => Date.now() - t < 10e3); if (times.length >= 5) return err(res, 429, 'slow_down', 'slow down a little'); sent.set(id, [...times, Date.now()]);
      const m = { id: nextMsg++, channel: key, player: id, body: text, created: Date.now(), review: 'pending' }; messages.push(m); deliver(m); check(m, false); return json(res, 201, msgOut(m, id));
    }
    const mm = /^\/v1\/arena\/messages\/(\d+)$/.exec(url);
    if (mm) { const m = messages.find((x) => x.id === Number(mm[1]) && x.player === id && !x.deleted); if (!m) return err(res, 404, 'not_found', 'no such message');
      if (req.method === 'DELETE') { m.deleted = true; deliver(m, m.review === 'ok'); return ok(); }
      if (m.review === 'removed') return err(res, 404, 'not_found', 'no such message');
      if (muted(id)) return json(res, 403, { error: { code: 'muted', message: "you can't write in the chats for a while", request_id: 'req_demo' }, muted_until: iso(mutedUntil.get(id)) });
      const shown = m.review === 'ok';
      m.body = String(body.body || '').trim().slice(0, 500); m.edited = Date.now(); m.review = 'pending'; deliver(m); check(m, shown); return json(res, 200, msgOut(m, id)); }
    if (url === '/v1/arena/reports' && req.method === 'POST') return ok();
    return false;
  }

  return {
    route(url, req, res, me, body, q) {
      if (!url.startsWith('/v1/arena/')) return false;
      if (me.status === 'registered' && !me.phone) return err(res, 403, 'phone_required', 'prove a phone number first');
      if (me.arena === false) return err(res, 403, 'forbidden', 'the Arena is not for this account');
      const id = pid(me);
      if (me.ai_permission?.allowed === false && ((req.method === 'POST' && /^\/v1\/arena\/chat\/[^/]+$/.test(url)) || (req.method === 'PATCH' && url.startsWith('/v1/arena/messages/')))) return err(res, 403, 'ai_not_allowed', 'You chose not to let the AI read what you write.');
      const pathId = (s) => (s === 'me' ? id : Number(s));
      if (url === '/v1/arena/stream') {
        res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-cache', 'x-accel-buffering': 'no' });
        if (!conns.has(id)) conns.set(id, new Set()); conns.get(id).add(res);
        const watch = q.get('watch'); if (watch) { if (!watchers.has(watch)) watchers.set(watch, new Set()); watchers.get(watch).add(res); }
        send(res, 'hello', { server_time: iso(Date.now()), player_id: id, playing: inMatch.get(id) ?? null });
        const live = matches.get(watch || inMatch.get(id)); if (live) send(res, 'match', view(live, live.seats.findIndex((s) => s.player === id) + 1));
        const beat = setInterval(() => res.write(': ping\n\n'), 15000);
        res.on('close', () => { clearInterval(beat); conns.get(id)?.delete(res); if (!conns.get(id)?.size) conns.delete(id); if (watch) watchers.get(watch)?.delete(res); });
        return true;
      }
      if (url === '/v1/arena/me' && req.method === 'GET') {
        const page = playerPage(id, id);
        return json(res, 200, { player: page.player, settings: page.settings, ratings: page.ratings, record: page.record, queue: qstatus(id), playing: inMatch.get(id) ?? null,
          online: conns.size, live: [...matches.values()].filter((m) => m.status === 'playing').length, formats: FORMATS.map(({ mix, ...f }) => f), cup: cupsApi.myCup(id),
          muted_until: muted(id) ? iso(mutedUntil.get(id)) : null });
      }
      if (url === '/v1/arena/me/settings' && req.method === 'PUT') {
        if (!['everyone', 'friends', 'nobody'].includes(body.challenge)) return err(res, 422, 'invalid_arena', 'challenge is everyone, friends or nobody');
        settings.set(id, { challenge: body.challenge, show_live: !!body.show_live }); return json(res, 200, settings.get(id));
      }
      if (url === '/v1/arena/topics') {
        const subject = q.get('subject'); if (!bank[subject]) return err(res, 422, 'invalid_arena', 'subject is math or english');
        const counts = new Map(); for (const x of bank[subject]) if (x.type === 'mcq') { const k = `${x.domain}\u0000${x.skill}`; counts.set(k, (counts.get(k) || 0) + 1); }
        return json(res, 200, { subject, topics: [...counts].map(([k, n]) => { const [domain, skill] = k.split('\u0000'); return { domain, skill, questions: n }; }) });
      }
      if (url === '/v1/arena/queue') {
        if (req.method === 'DELETE') { queue.delete(id); toPlayer(id, 'queue', qstatus(id)); return json(res, 200, qstatus(id)); }
        if (req.method === 'POST') {
          if (!['math', 'english'].includes(body.subject) || !FORMATS.some((f) => f.code === body.format)) return err(res, 422, 'invalid_arena', 'math or english; bullet, blitz or rapid');
          if (inMatch.has(id)) return json(res, 409, { error: { code: 'in_match', message: 'you are in a match being played', request_id: 'req_demo' }, match_id: inMatch.get(id) });
          const input = { subject: body.subject, format: body.format, best_of: body.best_of === 3 ? 3 : 1, ranked: !!body.ranked, topics: body.topics || [], bots: !!body.bots };
          queue.set(id, { player: id, in: input, key: [input.subject, input.format, input.best_of, input.ranked, [...input.topics].sort().join('|')].join('/'), since: Date.now() });
          toPlayer(id, 'queue', qstatus(id)); return json(res, 200, qstatus(id));
        }
        return json(res, 200, qstatus(id));
      }
      if (url === '/v1/arena/bots') return json(res, 200, { bots: BOTS });
      const bm = /^\/v1\/arena\/bots\/([^/]+)\/play$/.exec(url);
      if (bm && req.method === 'POST') {
        const bot = BOTS.find((b) => b.code === bm[1]); if (!bot) return err(res, 404, 'not_found', 'no such bot');
        if (!['math', 'english'].includes(body.subject) || !['bullet', 'blitz', 'rapid', 'custom'].includes(body.format)) return err(res, 422, 'invalid_arena', 'math or english; a format');
        if (inMatch.has(id)) return json(res, 409, { error: { code: 'in_match', message: 'you are in a match being played', request_id: 'req_demo' }, match_id: inMatch.get(id) });
        queue.delete(id);
        const r = start({ ...body, kind: 'bot', seats: [{ player: id }, { bot }] }); if (r.error) return err(res, ...r.error);
        return json(res, 201, view(r.match, 1));
      }
      const mm = /^\/v1\/arena\/matches\/([^/]+)(?:\/(answer|resign|review))?$/.exec(url);
      if (mm) {
        const m = matches.get(mm[1]); if (!m) return err(res, 404, 'not_found', 'not found');
        const seat = m.seats.findIndex((s) => s.player === id) + 1;
        if (!mm[2]) return json(res, 200, view(m, seat));
        if (mm[2] === 'review') {
          if (m.status === 'playing') return err(res, 409, 'match_not_over', 'the match is still being played');
          const items = []; m.games.forEach((g, gi) => g.qs.forEach((qq, i) => { const a = [1, 2].map((s) => m.answers[`${gi + 1}:${i}:${s}`]); if (!a[0] && !a[1]) return;
            items.push({ game: gi + 1, index: i, question: { id: qq.id, passage: qq.passage, stem: qq.stem, choices: qq.choices, figures: [], images: {}, domain: qq.domain, skill: qq.skill, difficulty: qq.difficulty },
              correct: qq.correct, explanation: qq.explanation, answers: a.map((x, k) => ({ seat: k + 1, choice: x?.choice ?? null, correct: !!x?.correct, points: x?.points ?? 0, ms: x?.ms ?? 0 })) }); }));
          return json(res, 200, { match: view(m, seat), items });
        }
        if (!seat) return err(res, 403, 'not_your_match', 'you don\'t play in this match');
        if (m.status !== 'playing') return err(res, 409, 'match_over', 'the match is over');
        if (mm[2] === 'resign') { m.seats[seat - 1].resigned = true; if (m.phase === 'question' || m.phase === 'reveal') { const gp = [1, 2].map((s) => Object.entries(m.answers).filter(([k]) => k.startsWith(`${m.game}:`) && k.endsWith(`:${s}`)).reduce((a, [, v]) => a + v.points, 0)); m.seats[0].total += gp[0]; m.seats[1].total += gp[1]; } finish(m, seat); return json(res, 200, view(m, seat)); }
        if (m.phase !== 'question' || body.game !== m.game || body.index !== m.index) return err(res, 409, 'question_closed', 'that question isn\'t open');
        const qq = m.games[m.game - 1].qs[m.index]; if (!(body.choice in qq.choices)) return err(res, 422, 'invalid_choice', 'not one of the choices');
        const e = record(m, seat, body.choice); if (e) return err(res, 409, e, 'already answered');
        return json(res, 200, view(m, seat));
      }
      const pm = /^\/v1\/arena\/players\/([^/]+)(\/matches)?$/.exec(url);
      if (pm) {
        const who = pathId(pm[1]); const page = playerPage(who, id); if (!page) return err(res, 404, 'not_found', 'no such player');
        if (!pm[2]) return json(res, 200, page);
        const before = q.get('before') ? Date.parse(q.get('before')) : Infinity;
        return json(res, 200, { matches: history.filter((m) => m.seats.some((s) => s.player === who) && m.finished < before).slice(0, 20).map((m) => summary(m, who)) });
      }
      if (social(url, req, res, id, body, q) !== false) return true;
      if (cupsApi.route(url, req, res, id, me, body) !== false) return true;
      if (url === '/v1/arena/leaderboard') {
        const subject = q.get('subject'); if (!['math', 'english'].includes(subject)) return err(res, 422, 'invalid_arena', 'subject is math or english');
        const text = (q.get('q') || '').toLowerCase(); const offset = Number(q.get('offset')) || 0;
        const ranked = everyone().map((x) => ({ x, r: ratingsOf(x)[subject] })).filter((e) => e.r.games > 0 && card(e.x)).sort((a, b) => b.r.rating - a.r.rating || b.r.games - a.r.games || a.x - b.x)
          .map((e, i) => ({ rank: i + 1, player: card(e.x), rating: e.r.rating, tier: tier(e.r.rating), games: e.r.games, wins: e.r.wins, losses: e.r.losses, draws: e.r.draws }));
        const rows = text ? ranked.filter((r) => `${r.player.name} ${r.player.username || ''}`.toLowerCase().includes(text)) : ranked.slice(offset, offset + 50);
        return json(res, 200, { subject, rows, total: ranked.length, me: standings(id).find((s) => s.subject === subject), offset });
      }
      return err(res, 404, 'not_found', 'no such endpoint');
    },
  };
};
