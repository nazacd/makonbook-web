// The Arena's cups (spec 32.12) for the mock: the API's rules (seeds by
// rating, groups of three or four from twelve players, a knockout with byes,
// a forfeit after the grace, the places), with the made-up players always
// there; two of them play each other in a few seconds, and against a real
// person they answer like a bot of their rating. Made-up cups: an official
// one starting in 25 minutes, one in 4 minutes, one being played and one
// already played.

const GRACE = 30e3; const BREAK = 10e3; const FAKE_MATCH = 8e3;
const SIZES = [4, 8, 16, 32]; const FORMATS = ['bullet', 'blitz', 'rapid'];
const NAMES = 'ABCDEFGH';
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

module.exports = function cups(x) {
  const { card, ratingsOf, fake, start, matches, inMatch, conns, toPlayer, systemCard, json, err, iso, uuid, blockedEither } = x;
  const all = new Map(); // id -> cup
  const isFake = (id) => fake.has(id);
  const ready = (id) => !inMatch.has(id) && (isFake(id) || !!conns.get(id)?.size);
  const newCode = () => Array.from({ length: 6 }, () => ALPHABET[Math.floor(Math.random() * ALPHABET.length)]).join('');

  // A made-up teacher, for the official cup.
  fake.set(600, { card: { id: 600, name: 'Nodira A.', username: null, teacher: true, photo_url: null },
    ratings: { math: { rating: 1310, best: 1340, games: 0, wins: 0, losses: 0, draws: 0 }, english: { rating: 1250, best: 1250, games: 0, wins: 0, losses: 0, draws: 0 } } });

  function make(creator, input) {
    const c = { id: uuid(), code: newCode(), name: input.name, official: !!card(creator)?.teacher, public: !!input.public, password: input.password || null,
      subject: input.subject, format: input.format, best_of: input.best_of === 3 ? 3 : 1, size: input.size, creator, starts: input.starts, status: 'registration',
      round: 0, round_at: null, knockout_from: null, created: Date.now(), finished: null, players: [], ties: [] };
    all.set(c.id, c);
    if (input.join) c.players.push({ id: creator, joined: Date.now() });
    if (c.public) {
      const f = { bullet: 'Bullet', blitz: 'Blitz', rapid: 'Rapid' }[c.format];
      const at = new Date(c.starts).toLocaleString('en-GB', { timeZone: 'Asia/Tashkent', weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
      systemCard({ kind: c.official ? 'Official cup' : 'New cup', title: c.name, meta: `${c.subject === 'math' ? 'Math' : 'English'} ${f}, up to ${c.size} players${c.best_of === 3 ? ', best of 3' : ''}`, status: `starts ${at}`, link: `/arena/cups/${c.id}` });
    }
    return c;
  }

  const rating = (c, id) => ratingsOf(id)[c.subject].rating;
  const seedOf = (c, id) => c.players.find((p) => p.id === id)?.seed ?? 99;
  const higher = (c, t) => (t.p1 == null ? t.p2 : t.p2 == null ? t.p1 : seedOf(c, t.p2) < seedOf(c, t.p1) ? t.p2 : t.p1);
  const notify = (c, ev, only) => { for (const p of only || c.players.map((p) => p.id)) if (!isFake(p)) toPlayer(p, 'cup', { cup_id: c.id, status: c.status, round: c.round, round_at: c.round_at ? iso(c.round_at) : null, match_id: null, ...ev }); };

  function roundRobin(n) {
    const idx = [...Array(n).keys()]; if (n % 2) idx.push(-1);
    const m = idx.length; const rounds = [];
    for (let r = 0; r < m - 1; r++) {
      const pairs = []; for (let i = 0; i < m / 2; i++) { const a = idx[i]; const b = idx[m - 1 - i]; if (a >= 0 && b >= 0) pairs.push([a, b]); }
      rounds.push(pairs); idx.splice(1, 0, idx.pop());
    }
    return rounds;
  }
  function bracketOrder(b) { let order = [1]; for (let n = 1; n < b; n *= 2) order = order.flatMap((s) => [s, 2 * n + 1 - s]); return order; }

  function begin(c) {
    if (c.players.length < 2) { c.status = 'cancelled'; c.finished = Date.now(); notify(c, {}); return; }
    const es = [...c.players].sort((a, b) => rating(c, b.id) - rating(c, a.id) || a.joined - b.joined);
    es.forEach((p, i) => { p.seed = i + 1; });
    c.round = 1; c.round_at = Date.now();
    if (es.length >= 12) {
      const g = Math.ceil(es.length / 4); const groups = Array.from({ length: g }, () => []);
      es.forEach((p, i) => { let pos = i % g; if (Math.floor(i / g) % 2) pos = g - 1 - pos; p.grp = NAMES[pos]; groups[pos].push(p); });
      const slot = {};
      groups.forEach((members) => roundRobin(members.length).forEach((pairs, r) => pairs.forEach(([a, b]) => {
        slot[r] = (slot[r] || 0);
        c.ties.push({ id: c.ties.length + 1, stage: 'group', round: r + 1, grp: members[a].grp, slot: slot[r]++, p1: members[a].id, p2: members[b].id, status: 'waiting', winner: null, score1: 0, score2: 0, forfeit: false, match: null });
      })));
      c.status = 'groups'; c.knockout_from = 4;
    } else {
      bracket(c, 1, es.map((p) => ({ id: p.id, grp: null })));
      c.status = 'knockout'; c.knockout_from = 1;
    }
    notify(c, {});
  }

  function bracket(c, from, es) {
    let b = 1; while (b < es.length) b *= 2;
    const order = bracketOrder(b);
    const pairs = Array.from({ length: b / 2 }, (_, i) => [es[order[2 * i] - 1] || null, es[order[2 * i + 1] - 1] || null]);
    const same = (p) => p[0] && p[1] && p[0].grp && p[0].grp === p[1].grp;
    pairs.forEach((p, i) => { if (!same(p)) return; for (let j = 0; j < pairs.length; j++) { if (j === i || !pairs[j][0] || !pairs[j][1]) continue;
      if (!same([p[0], pairs[j][1]]) && !same([pairs[j][0], p[1]])) { [p[1], pairs[j][1]] = [pairs[j][1], p[1]]; break; } } });
    let id = c.ties.length + 1;
    pairs.forEach(([a, bb], i) => { const bye = !a !== !bb;
      c.ties.push({ id: id++, stage: 'knockout', round: from, grp: null, slot: i, p1: a?.id ?? null, p2: bb?.id ?? null, status: bye ? 'done' : 'waiting', winner: bye ? (a || bb).id : null, score1: 0, score2: 0, forfeit: false, match: null }); });
    let round = from;
    for (let n = b / 4; n >= 1; n /= 2) { round++; for (let i = 0; i < n; i++) c.ties.push({ id: id++, stage: 'knockout', round, grp: null, slot: i, p1: null, p2: null, status: 'waiting', winner: null, score1: 0, score2: 0, forfeit: false, match: null }); }
    for (const t of c.ties.filter((t) => t.round === from && t.status === 'done')) advance(c, t);
  }
  function advance(c, t) {
    if (t.stage !== 'knockout' || t.winner == null) return;
    const next = c.ties.find((n) => n.round === t.round + 1 && n.slot === Math.floor(t.slot / 2));
    if (next) next[t.slot % 2 ? 'p2' : 'p1'] = t.winner;
  }
  function decide(c, t, winner, s1, s2, forfeit) { Object.assign(t, { status: 'done', winner, score1: s1, score2: s2, forfeit }); advance(c, t); }

  function table(c, through) {
    const rows = new Map();
    for (const p of c.players) if (p.grp) rows.set(p.id, { id: p.id, seed: p.seed, grp: p.grp, played: 0, won: 0, drawn: 0, lost: 0, points: 0, for: 0, against: 0 });
    for (const t of c.ties) {
      if (t.stage !== 'group' || t.status !== 'done') continue;
      const a = rows.get(t.p1); const b = rows.get(t.p2); if (!a || !b) continue;
      a.played++; b.played++; a.for += t.score1; a.against += t.score2; b.for += t.score2; b.against += t.score1;
      if (t.winner === a.id) { a.won++; a.points += 3; b.lost++; } else if (t.winner === b.id) { b.won++; b.points += 3; a.lost++; } else if (t.forfeit) { a.lost++; b.lost++; } else { a.drawn++; b.drawn++; a.points++; b.points++; }
    }
    const cmp = (a, b) => b.points - a.points || (b.for - b.against) - (a.for - a.against) || b.for - a.for || a.seed - b.seed;
    return [...new Set([...rows.values()].map((r) => r.grp))].sort().map((name) => ({ name, rows: [...rows.values()].filter((r) => r.grp === name).sort(cmp).map((r, i) => ({ ...r, through: through && i < 2 })) }));
  }

  function step(c, instant) {
    const now = Date.now(); const started = c.round_at <= now;
    const cur = c.ties.filter((t) => t.round === c.round);
    for (const t of cur) {
      if (t.status === 'playing') {
        if (t.fakeEnds) {
          if (instant || now >= t.fakeEnds) {
            const r1 = rating(c, t.p1); const r2 = rating(c, t.p2);
            const s1 = 250 + Math.round(Math.random() * 400 + (r1 - 1000) / 3); const s2 = 250 + Math.round(Math.random() * 400 + (r2 - 1000) / 3);
            const w = s1 > s2 ? t.p1 : s2 > s1 ? t.p2 : t.stage === 'knockout' ? higher(c, t) : null;
            decide(c, t, w, Math.max(0, s1), Math.max(0, s2), false);
          }
        } else {
          const m = matches.get(t.match);
          if (m && m.status !== 'playing') {
            const pts = m.seats.map((s) => s.total);
            const w = m.result === 1 ? t.p1 : m.result === 2 ? t.p2 : t.stage === 'knockout' ? higher(c, t) : null;
            decide(c, t, w, pts[0], pts[1], false);
          }
        }
      } else if (t.status === 'waiting' && started) {
        if (t.p1 == null || t.p2 == null) { decide(c, t, t.p1 ?? t.p2, 0, 0, true); continue; }
        const r1 = ready(t.p1); const r2 = ready(t.p2);
        if (r1 && r2) {
          if (isFake(t.p1) && isFake(t.p2)) { t.status = 'playing'; t.fakeEnds = now + FAKE_MATCH + Math.random() * 4000; continue; }
          const seat = (id) => (isFake(id) ? { player: id, ai: { math: rating(c, id), english: ratingsOf(id).english.rating } } : { player: id });
          const r = start({ subject: c.subject, format: c.format, best_of: c.best_of, kind: 'cup', topics: [], seats: [seat(t.p1), seat(t.p2)], onFinish: () => setTimeout(tick, 50) });
          if (r.error) { decide(c, t, higher(c, t), 0, 0, true); continue; }
          t.status = 'playing'; t.match = r.match.id;
          notify(c, { match_id: r.match.id }, [t.p1, t.p2]);
        } else if (now - c.round_at >= GRACE) {
          decide(c, t, r1 && !r2 ? t.p1 : r2 && !r1 ? t.p2 : t.stage === 'knockout' ? higher(c, t) : null, 0, 0, true);
        }
      }
    }
    if (!started || cur.some((t) => t.status !== 'done')) return;
    const hasNext = c.ties.some((t) => t.round === c.round + 1);
    if (c.status === 'groups' && !hasNext) {
      const tables = table(c, true);
      const rank = (i) => tables.map((g) => g.rows[i]).filter(Boolean).sort((a, b) => b.points - a.points || (b.for - b.against) - (a.for - a.against) || b.for - a.for || a.seed - b.seed);
      bracket(c, c.round + 1, [...rank(0), ...rank(1)].map((r) => ({ id: r.id, grp: r.grp })));
      c.status = 'knockout';
    } else if (!hasNext) return finish(c);
    c.round++; c.round_at = (instant ? now - 1 : now + BREAK);
    notify(c, {});
  }

  function finish(c) {
    const ko = c.ties.filter((t) => t.stage === 'knockout');
    const final = ko.find((t) => t.round === c.round);
    const places = [];
    if (final?.winner != null) { places.push(final.winner); const l = final.winner === final.p1 ? final.p2 : final.p1; if (l != null) places.push(l); }
    const thirds = ko.filter((t) => t.round === c.round - 1 && t.round >= c.knockout_from && !t.forfeit && t.p1 != null && t.p2 != null && t.winner != null)
      .map((t) => (t.winner === t.p1 ? { id: t.p2, score: t.score2 } : { id: t.p1, score: t.score1 }))
      .sort((a, b) => b.score - a.score || seedOf(c, a.id) - seedOf(c, b.id));
    if (places.length === 2 && thirds.length) places.push(thirds[0].id);
    places.forEach((id, i) => { const p = c.players.find((x) => x.id === id); if (p) p.place = i + 1; });
    c.status = 'finished'; c.finished = Date.now();
    notify(c, {});
    if (c.public && places.length) systemCard({ kind: 'Cup result', title: c.name, meta: `${c.subject === 'math' ? 'Math' : 'English'} ${c.format[0].toUpperCase()}${c.format.slice(1)}, ${c.players.length} players`, lines: places.map((id, i) => `${i + 1}. ${card(id)?.name ?? '—'}`), link: `/arena/cups/${c.id}` });
  }

  function tick() {
    for (const c of all.values()) {
      if (c.status === 'registration' && c.starts <= Date.now()) begin(c);
      if (c.status === 'groups' || c.status === 'knockout') step(c, false);
    }
  }
  setInterval(tick, 1000);

  // Views.
  const knockedOut = (c) => {
    const out = new Set(); const inKo = new Set();
    for (const t of c.ties) if (t.stage === 'knockout') for (const p of [t.p1, t.p2]) if (p != null) { inKo.add(p); if (t.status === 'done' && t.winner !== p) out.add(p); }
    if (c.status === 'knockout' || c.status === 'finished') for (const p of c.players) if (p.grp && !inKo.has(p.id)) out.add(p.id);
    return out;
  };
  function summary(c, reader) {
    const joined = c.players.some((p) => p.id === reader); const mine = c.creator === reader;
    const winner = c.players.find((p) => p.place === 1);
    return { id: c.id, code: c.public || mine || joined ? c.code : null, name: c.name, official: c.official, public: c.public, has_password: !!c.password,
      subject: c.subject, format: c.format, best_of: c.best_of, size: c.size, players: c.players.length, creator: card(c.creator), starts_at: iso(c.starts),
      status: c.status, round: c.round, round_at: c.round_at ? iso(c.round_at) : null, joined, mine, winner: winner ? card(winner.id) : null,
      created_at: iso(c.created), finished_at: c.finished ? iso(c.finished) : null };
  }
  function full(c, reader) {
    const out = knockedOut(c);
    return { ...summary(c, reader), knockout_from: c.knockout_from, rounds: c.ties.reduce((a, t) => Math.max(a, t.round), 0),
      entrants: [...c.players].sort((a, b) => (a.seed ?? 99) - (b.seed ?? 99) || a.joined - b.joined).filter((p) => card(p.id))
        .map((p) => ({ player: card(p.id), rating: rating(c, p.id), seed: p.seed ?? null, group: p.grp ?? null, place: p.place ?? null, out: out.has(p.id) })),
      groups: table(c, c.status !== 'groups').map((g) => ({ name: g.name, rows: g.rows.map(({ id, seed, grp, ...r }) => ({ ...r, player: card(id) })) })),
      ties: [...c.ties].sort((a, b) => a.round - b.round || a.slot - b.slot).map((t) => ({ id: t.id, stage: t.stage, round: t.round, group: t.grp, slot: t.slot,
        p1: t.p1 != null ? card(t.p1) : null, p2: t.p2 != null ? card(t.p2) : null, match_id: t.match, status: t.status, winner: t.winner, score1: t.score1, score2: t.score2,
        forfeit: t.forfeit, bye: t.status === 'done' && !t.match && !t.forfeit && (t.p1 == null) !== (t.p2 == null) })),
      server_time: iso(Date.now()) };
  }

  // The made-up cups.
  // More made-up players, for full cups.
  [['Sardor', 'Abdullayev'], ['Kamola', 'Ergasheva'], ['Timur', 'Qodirov'], ['Laylo', 'Nazarova'], ['Otabek', 'Mirzayev'], ['Shahzoda', 'Olimova'],
    ['Rustam', 'Xolmatov'], ['Zarina', 'Sobirova'], ['Doniyor', 'Rasulov'], ['Malika', 'Ismoilova'], ['Akmal', 'Tursunov'], ['Sevara', 'Yuldasheva']].forEach(([first, last], i) => {
    const id = 610 + i; const r = 1260 - i * 27;
    fake.set(id, { card: { id, name: `${first} ${last[0]}.`, username: null, teacher: false, photo_url: null },
      ratings: { math: { rating: r, best: r, games: 0, wins: 0, losses: 0, draws: 0 }, english: { rating: 1200 - ((i * 41) % 260), best: 1200, games: 0, wins: 0, losses: 0, draws: 0 } } });
  });
  const fakes = [...fake.keys()].filter((id) => id !== 600);
  const official = make(600, { name: 'SAT MAKON Friday Cup', public: true, subject: 'math', format: 'blitz', best_of: 1, size: 16, starts: Date.now() + 25 * 60e3 });
  fakes.slice(0, 9).forEach((id, i) => official.players.push({ id, joined: Date.now() - (9 - i) * 60e3 }));
  const soon = make(fakes[3], { name: 'Night Owls Bullet', public: true, subject: 'math', format: 'bullet', best_of: 1, size: 8, starts: Date.now() + 4 * 60e3, join: true });
  fakes.slice(5, 8).forEach((id) => soon.players.push({ id, joined: Date.now() - 120e3 }));
  const past = make(fakes[1], { name: 'December Opener', public: true, subject: 'english', format: 'rapid', best_of: 1, size: 8, starts: Date.now() - 3 * 3600e3, join: true });
  fakes.slice(2, 9).forEach((id) => past.players.push({ id, joined: Date.now() - 4 * 3600e3 }));
  begin(past);
  for (let i = 0; i < 20 && past.status !== 'finished'; i++) { for (const t of past.ties.filter((t) => t.round === past.round && t.status === 'waiting')) { t.status = 'playing'; t.fakeEnds = 1; } step(past, true); }
  past.finished = Date.now() - 2 * 3600e3;
  // One being played: thirteen made-up players in groups, a round every half minute or so.
  const live = make(fakes[0], { name: 'Winter Groups', public: true, subject: 'math', format: 'bullet', best_of: 1, size: 16, starts: Date.now() + 2e3, join: true });
  fakes.slice(1, 13).forEach((id) => live.players.push({ id, joined: Date.now() - 600e3 }));

  const CODE = /^\/v1\/arena\/cups\/([^/]+)(\/join|\/start)?$/;
  return {
    myCup(reader) {
      const mine = [...all.values()].filter((c) => c.players.some((p) => p.id === reader) && (c.status === 'registration' || c.status === 'groups' || (c.status === 'knockout' && !knockedOut(c).has(reader))))
        .sort((a, b) => (a.status === 'registration') - (b.status === 'registration') || a.starts - b.starts)[0];
      return mine ? { id: mine.id, name: mine.name, status: mine.status, round: mine.round, at: iso(mine.status === 'registration' ? mine.starts : mine.round_at) } : null;
    },
    route(url, req, res, id, me, body) {
      if (url === '/v1/arena/cups' && req.method === 'GET') {
        const list = [...all.values()].filter((c) => (c.public || c.creator === id || c.players.some((p) => p.id === id)) && c.status !== 'cancelled' && (!c.finished || Date.now() - c.finished < 7 * 86400e3));
        const order = (c) => (c.status === 'groups' || c.status === 'knockout' ? 0 : c.status === 'registration' ? 1 : 2);
        list.sort((a, b) => order(a) - order(b) || (order(a) === 1 ? a.starts - b.starts : (b.finished || b.starts) - (a.finished || a.starts)));
        return json(res, 200, { cups: list.map((c) => summary(c, id)), server_time: iso(Date.now()) });
      }
      if (url === '/v1/arena/cups' && req.method === 'POST') {
        const name = String(body.name || '').trim().replace(/\s+/g, ' ');
        if (!name || name.length > 60) return err(res, 422, 'invalid_arena', 'a name of 1 to 60 characters');
        if (!['math', 'english'].includes(body.subject) || !FORMATS.includes(body.format) || ![1, 3].includes(body.best_of) || !SIZES.includes(body.size)) return err(res, 422, 'invalid_arena', 'subject, format, games or size');
        if (body.password && (body.password.length < 4 || body.password.length > 64)) return err(res, 422, 'invalid_arena', 'a password of 4 to 64 characters');
        const at = Date.parse(body.starts_at); if (!at || at < Date.now() - 60e3 || at > Date.now() + 14 * 86400e3) return err(res, 422, 'invalid_arena', 'a start within two weeks');
        if ([...all.values()].filter((c) => c.creator === id && c.status === 'registration').length >= 3) return err(res, 409, 'too_many_cups', 'you have three cups waiting to start');
        if (!require('./moderation.cjs').judge(name, 'cup_name').allowed) return err(res, 422, 'name_not_allowed', "that name can't be used; choose another");
        // Someone who said no to the AI: a person looks at the name first, the cup is made at once.
        const c = make(id, { ...body, name: me.ai_permission?.allowed === false ? 'Cup K7Q2' : name, starts: Math.max(at, Date.now() + 60e3) });
        return json(res, 201, full(c, id));
      }
      if (url === '/v1/arena/cups/join' && req.method === 'POST') {
        const c = [...all.values()].find((x) => x.code === String(body.code || '').trim().toUpperCase());
        if (!c) return err(res, 404, 'no_cup', 'no such cup');
        return join(c);
      }
      const m = CODE.exec(url); if (!m) return false;
      const c = all.get(m[1]); if (!c) return err(res, 404, 'no_cup', 'no such cup');
      function join(c) {
        if (c.status !== 'registration') return err(res, 409, 'cup_started', 'the cup has started');
        if (c.password && body.password !== c.password) return err(res, 403, 'wrong_password', 'wrong password');
        if (c.creator !== id && blockedEither(id, c.creator)) return err(res, 403, 'blocked', 'one of you blocked the other');
        if (!c.players.some((p) => p.id === id)) { if (c.players.length >= c.size) return err(res, 409, 'cup_full', 'the cup is full'); c.players.push({ id, joined: Date.now() }); }
        return json(res, 200, full(c, id));
      }
      if (!m[2] && req.method === 'GET') return json(res, 200, full(c, id));
      if (m[2] === '/join' && req.method === 'POST') return join(c);
      if (m[2] === '/join' && req.method === 'DELETE') {
        if (c.status !== 'registration') return err(res, 409, 'cup_started', 'the cup has started');
        c.players = c.players.filter((p) => p.id !== id); return json(res, 200, full(c, id));
      }
      if (c.creator !== id) return err(res, 403, 'not_cup_creator', 'only the cup\'s maker can do that');
      if (c.status !== 'registration') return err(res, 409, 'cup_started', 'the cup has started');
      if (!m[2] && req.method === 'DELETE') { c.status = 'cancelled'; c.finished = Date.now(); notify(c, {}); res.writeHead(204); res.end(); return true; }
      if (m[2] === '/start' && req.method === 'POST') {
        if (c.players.length < 2) return err(res, 409, 'too_few_players', 'a cup needs two players to start');
        c.starts = Date.now(); begin(c); step(c, false); return json(res, 200, full(c, id));
      }
      return err(res, 404, 'not_found', 'no such endpoint');
    },
  };
};
