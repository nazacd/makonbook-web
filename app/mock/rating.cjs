// Fictional teachers' rating (spec 29) for the mock: lesson ratings on five
// things, the month's figure per group (the newest rating weighs 0.4), the
// board, and the teacher's lesson sheet. Made-up classmates and numbers; the
// rules and the shapes are the API's. The operations too (29.6 on): a lesson
// is rated on a lesson day of the group, on that day; the first lessons of
// each week of the groups switched on must be rated, and what wasn't is a
// fine. Here every group is switched on, group 502 since long ago (so its
// unrated days of the past weeks are the teacher's fines) and the others
// from today. Term grades (spec 30) are made up for the students.

const RULES = { alpha: 0.4, min_ratings: 2, min_groups: 2, top: 30, edit_days: 0, required_per_week: 3, fine_uzs: 5000 };
/** Days the sheet lists to look at. */
const WINDOW = 7;
/** The group whose past lessons had to be rated. */
const REQUIRED_BEFORE = 502;
const KEYS = ['homework', 'progress', 'activity', 'attendance', 'behavior'];
const DAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
const TASHKENT = 'Asia/Tashkent';
const today = () => new Date().toLocaleDateString('en-CA', { timeZone: TASHKENT }); // yyyy-mm-dd
const addDays = (day, n) => new Date(Date.parse(`${day}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
const weekday = (day) => DAYS[new Date(`${day}T00:00:00Z`).getUTCDay()];
const round2 = (x) => Math.round(x * 100) / 100;
const mean = (r) => KEYS.reduce((s, k) => s + r[k], 0) / 5;
const short = (first, last) => `${first} ${last ? last[0].toUpperCase() + '.' : ''}`.trim();

module.exports = function rating({ people, roster }) {
  const ratings = new Map(); // `${group}:${client}:${date}` -> { group_id, client_id, date, teacher, comment, updated_at, …the five }
  const groupOf = (gid) => Object.values(people).flatMap((p) => p.groups).find((g) => g.id === gid);
  const teacherOf = (gid) => { const t = Object.values(people).find((p) => p.kind === 'teacher' && p.groups.some((g) => g.id === gid)); return t ? `${t.first_name} ${t.last_name}` : 'Sarvar Karimov'; };
  // A group's students now: the made-up classmates, and the real mock students in their own groups.
  const rosterOf = (gid) => {
    const list = roster.map(([client_id, first_name, last_name]) => ({ client_id, first_name, last_name }));
    for (const p of Object.values(people)) if (p.kind === 'student' && p.groups.some((g) => g.id === gid)) list.push({ client_id: p.id, first_name: p.first_name, last_name: p.last_name });
    return list.sort((a, b) => a.last_name.localeCompare(b.last_name) || a.first_name.localeCompare(b.first_name));
  };
  const lessonDay = (gid, day) => (groupOf(gid)?.schedule || []).some((s) => s.weekdays.includes(weekday(day)));
  const monday = (day) => addDays(day, -((new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7));
  // One of the first lessons of its Monday-to-Sunday week.
  const mandatory = (gid, day) => {
    if (!lessonDay(gid, day)) return false;
    let before = 0;
    for (let d = monday(day); d < day; d = addDays(d, 1)) if (lessonDay(gid, d)) before++;
    return before < RULES.required_per_week;
  };
  const required = (gid, day) => mandatory(gid, day) && (gid === REQUIRED_BEFORE || day >= today());
  const closesOn = (day) => addDays(day, RULES.edit_days);
  const open = (gid, day) => lessonDay(gid, day) && day <= today() && today() <= closesOn(day);
  const academicYear = (day) => { const y = Number(day.slice(0, 4)) - (Number(day.slice(5, 7)) >= 9 ? 0 : 1); return `${y}/${y + 1}`; };
  const termGrades = (me) => {
    const now = today(); const year = academicYear(now); const last = academicYear(addDays(now, -365));
    // The title is the exam's; null for one the office entered by hand.
    const month = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][Number(addDays(now, -20).slice(5, 7)) - 1];
    const made = [[0, year, 'monthly', `Monthly exam, ${month}`, 77, -20], [0, year, 'midterm', null, 82, -12], [1, year, 'midterm', `Mid-term exam ${year}`, 74.5, -10], [0, last, 'final', null, 68, -190]];
    return made.filter(([i]) => me.groups[i]).map(([i, academic_year, term, title, score, back]) => ({ group_id: me.groups[i].id, group_name: me.groups[i].name, academic_year, term, title, score, maximum: 100, percent: score, awarded_on: addDays(now, back) }));
  };
  // A teacher's fines: the students of the lessons that had to be rated and weren't, once the lesson closed.
  const missed = (me, m) => {
    const items = []; const now = today();
    for (const g of me.groups) {
      for (let d = `${m}-01`; d.startsWith(m) && closesOn(d) < now; d = addDays(d, 1)) {
        if (!required(g.id, d)) continue;
        for (const s of rosterOf(g.id)) {
          if (ratings.has(`${g.id}:${s.client_id}:${d}`)) continue;
          const id = Number(d.replaceAll('-', '').slice(2)) * 10000 + s.client_id % 10000;
          items.push({ id, date: d, group_id: g.id, group_name: g.name, student_name: `${s.last_name} ${s.first_name}`, status: (Number(d.slice(8)) + s.client_id) % 5 === 0 ? 'waived' : 'open', share_uzs: RULES.fine_uzs });
        }
      }
    }
    items.sort((a, b) => b.date.localeCompare(a.date) || a.student_name.localeCompare(b.student_name));
    return { month: m, rules: RULES, items, open_uzs: items.reduce((n, i) => n + (i.status === 'open' ? i.share_uzs : 0), 0) };
  };
  const names = new Map(); // client id -> [first, last]
  const put = (gid, client, day, scores, comment = '', teacher = teacherOf(gid)) => ratings.set(`${gid}:${client}:${day}`, { group_id: gid, client_id: client, date: day, teacher, comment, updated_at: new Date().toISOString(), ...scores });

  // The past six weeks, rated on most lesson days of two groups: each made-up
  // classmate has a level of their own, with a little noise by the day.
  {
    const now = today();
    const level = { 1001: 8.5, 2001: 9, 2002: 9.5, 2003: 7, 2004: 8, 2005: 6 };
    const half = (x) => Math.max(0, Math.min(10, Math.round(x * 2) / 2));
    for (const gid of [501, 502]) {
      const kids = rosterOf(gid);
      for (const s of kids) names.set(s.client_id, [s.first_name, s.last_name]);
      for (let back = 44; back >= 1; back--) {
        const day = addDays(now, -back);
        if (!lessonDay(gid, day)) continue;
        kids.forEach((s, i) => {
          if ((back + i) % 7 === 0) return; // not rated that day
          const base = (level[s.client_id] ?? 7.5) + (((back * 7 + i * 3 + gid) % 5) - 2) * 0.5;
          const absent = (back + i * 2) % 11 === 0;
          put(gid, s.client_id, day, { homework: half(base - 0.5), progress: half(base), activity: half(base + 0.5), attendance: absent ? 0 : (back + i) % 6 === 0 ? 7 : 10, behavior: half(base + 1) },
            s.client_id === 1001 && back % 9 === 2 ? 'Good questions today. Keep showing your working on the harder ones.' : '');
        });
      }
    }
    for (const p of Object.values(people)) names.set(p.id, [p.first_name, p.last_name]);
  }

  // A month's figures, as internal/rating computes them.
  function month(m) {
    const rows = [...ratings.values()].filter((r) => r.date.startsWith(m)).sort((a, b) => a.date.localeCompare(b.date));
    const by = new Map();
    for (const r of rows) {
      const st = by.get(r.client_id) || { client_id: r.client_id, groups: new Map(), ratings: 0, sums: [0, 0, 0, 0, 0] };
      by.set(r.client_id, st);
      st.ratings++; KEYS.forEach((k, i) => { st.sums[i] += r[k]; });
      const g = st.groups.get(r.group_id);
      if (!g) st.groups.set(r.group_id, { group_id: r.group_id, group_name: groupOf(r.group_id)?.name || `Group ${r.group_id}`, value: mean(r), ratings: 1 });
      else { g.value = RULES.alpha * mean(r) + (1 - RULES.alpha) * g.value; g.ratings++; }
    }
    const ranked = [];
    for (const st of by.values()) {
      st.streams = [...st.groups.values()].map((g) => ({ group_id: g.group_id, group_name: g.group_name, rating: round2(g.value), ratings: g.ratings, qualifies: g.ratings >= RULES.min_ratings })).sort((a, b) => a.group_name.localeCompare(b.group_name));
      const counting = st.streams.filter((g) => g.qualifies);
      const source = counting.length ? counting : st.streams;
      st.rating = round2(source.reduce((s, g) => s + g.rating, 0) / source.length);
      st.eligible = counting.length >= RULES.min_groups;
      const [first, last] = names.get(st.client_id) || ['Student', ''];
      st.full = `${first} ${last}`; st.name = short(first, last);
      if (st.eligible) ranked.push(st);
    }
    ranked.sort((a, b) => b.rating - a.rating || b.ratings - a.ratings || a.full.localeCompare(b.full));
    ranked.forEach((st, i) => { st.rank = i + 1; });
    return { by, ranked };
  }
  const board = (m, me) => m.ranked.slice(0, RULES.top).map((st) => ({ rank: st.rank, name: st.name, rating: st.rating, ratings: st.ratings, me: st.client_id === me }));
  const validMonth = (m) => /^\d{4}-\d{2}$/.test(m);

  function mine(me, m) {
    const mo = month(m); const st = mo.by.get(me.id);
    const months = new Set([today().slice(0, 7), m]);
    for (const r of ratings.values()) if (r.client_id === me.id) months.add(r.date.slice(0, 7));
    return {
      month: m, months: [...months].sort().reverse(), rules: RULES, term_grades: termGrades(me),
      mine: st ? { rating: st.rating, rank: st.eligible ? st.rank : null, eligible: st.eligible, hidden: false, ratings: st.ratings, criteria: Object.fromEntries(KEYS.map((k, i) => [k, round2(st.sums[i] / st.ratings)])), groups: st.streams }
        : { rating: null, rank: null, eligible: false, hidden: false, ratings: 0, criteria: null, groups: [] },
      participants: mo.ranked.length, board: board(mo, me.id),
      history: [...ratings.values()].filter((r) => r.client_id === me.id && r.date.startsWith(m)).sort((a, b) => b.date.localeCompare(a.date))
        .map((r, i) => ({ id: i + 1, date: r.date, group_id: r.group_id, group_name: groupOf(r.group_id)?.name || '', teacher_name: r.teacher, ...Object.fromEntries(KEYS.map((k) => [k, r[k]])), mean: round2(mean(r)), comment: r.comment })),
    };
  }

  function sheet(gid, day) {
    const now = today(); const from = addDays(now, -WINDOW);
    const mo = month(day.slice(0, 7));
    const lesson_days = []; for (let d = from; d <= now; d = addDays(d, 1)) if (lessonDay(gid, d)) lesson_days.push(d);
    const counts = new Map();
    for (const r of ratings.values()) if (r.group_id === gid && r.date >= addDays(now, -35) && r.date <= now) counts.set(r.date, (counts.get(r.date) || 0) + 1);
    return {
      group: { id: gid, name: groupOf(gid).name }, date: day, lesson: lessonDay(gid, day), editable: open(gid, day), closes_on: closesOn(day), required: required(gid, day), rules: RULES,
      window: { from, to: now }, lesson_days,
      rated_days: [...counts].sort().map(([date, students]) => ({ date, students })),
      students: rosterOf(gid).map((s, i) => {
        const r = ratings.get(`${gid}:${s.client_id}:${day}`); const g = mo.by.get(s.client_id)?.groups.get(gid);
        // The app's attendance, made up: taken on lesson days, one student late and one absent.
        const attendance = lessonDay(gid, day) ? (i === 1 ? 'late' : i === 3 ? 'absent' : 'present') : null;
        return { client_id: s.client_id, first_name: s.first_name, last_name: s.last_name, attendance, due: required(gid, day),
          rating: r ? { ...Object.fromEntries(KEYS.map((k) => [k, r[k]])), comment: r.comment, teacher_name: r.teacher, updated_at: r.updated_at } : null,
          month: { rating: g ? round2(g.value) : null, ratings: g ? g.ratings : 0 } };
      }),
    };
  }

  /** Handles the rating's routes; true when it answered. */
  return function route(url, req, res, json, err, me, body, query) {
    const m = query.get('month') || today().slice(0, 7);
    if (url === '/v1/me/rating') {
      if (me.kind !== 'student') { err(res, 403, 'forbidden', 'not a student'); return true; }
      if (me.status !== 'enrolled') { err(res, 403, 'enrolled_only', "the rating is for SAT MAKON's students"); return true; }
      if (!validMonth(m)) { err(res, 422, 'invalid_date', 'month is YYYY-MM'); return true; }
      json(res, 200, mine(me, m)); return true;
    }
    if (!url.startsWith('/v1/teacher/rating') && !/^\/v1\/teacher\/groups\/\d+\/ratings/.test(url)) return false;
    if (me.kind !== 'teacher') { err(res, 403, 'forbidden', 'only teachers rate lessons'); return true; }
    if (url === '/v1/teacher/rating/board') {
      if (!validMonth(m)) { err(res, 422, 'invalid_date', 'month is YYYY-MM'); return true; }
      const mo = month(m); json(res, 200, { month: m, rules: RULES, participants: mo.ranked.length, board: board(mo, 0) }); return true;
    }
    if (url === '/v1/teacher/rating/missed') {
      if (!validMonth(m)) { err(res, 422, 'invalid_date', 'month is YYYY-MM'); return true; }
      json(res, 200, missed(me, m)); return true;
    }
    const sm = /^\/v1\/teacher\/groups\/(\d+)\/ratings(?:\/(\d{4}-\d{2}-\d{2}))?(?:\/(\d+))?$/.exec(url);
    if (!sm) return false;
    const gid = Number(sm[1]);
    if (!groupOf(gid)) { err(res, 404, 'not_found', 'no such group'); return true; }
    if (!me.groups.some((g) => g.id === gid)) { err(res, 403, 'forbidden', 'not your group'); return true; }
    const now = today();
    // Why a day can't be rated, answered; false when it can.
    const shut = (d) => {
      if (d > now || now > closesOn(d)) { err(res, 409, 'rating_closed', "this lesson's time to be rated is over, or hasn't come"); return true; }
      if (!lessonDay(gid, d)) { err(res, 409, 'not_lesson_day', 'the group has no lesson on that day'); return true; }
      return false;
    };
    if (!sm[2] && req.method === 'GET') { json(res, 200, sheet(gid, query.get('date') || now)); return true; }
    if (sm[2] && !sm[3] && req.method === 'PUT') {
      if (shut(sm[2])) return true;
      const list = body.ratings || []; const inGroup = new Set(rosterOf(gid).map((s) => s.client_id));
      if (!list.length) { err(res, 422, 'invalid_rating', 'no ratings to save'); return true; }
      for (const r of list) {
        if (!inGroup.has(r.client_id)) { err(res, 422, 'invalid_rating', `student ${r.client_id} is not in this group`); return true; }
        for (const k of KEYS) if (!(r[k] >= 0 && r[k] <= 10 && Number.isInteger(r[k] * 2))) { err(res, 422, 'invalid_rating', `${k} is 0 to 10, in halves`); return true; }
        if ((r.comment || '').length > 500) { err(res, 422, 'invalid_rating', 'a comment is at most 500 characters'); return true; }
      }
      for (const r of list) put(gid, r.client_id, sm[2], Object.fromEntries(KEYS.map((k) => [k, r[k]])), (r.comment || '').trim(), `${me.first_name} ${me.last_name}`);
      json(res, 200, sheet(gid, sm[2])); return true;
    }
    if (sm[2] && sm[3] && req.method === 'DELETE') {
      if (shut(sm[2])) return true;
      if (!ratings.delete(`${gid}:${Number(sm[3])}:${sm[2]}`)) { err(res, 404, 'not_found', 'no rating'); return true; }
      json(res, 204); return true;
    }
    return false;
  };
};
