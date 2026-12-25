// Fictional teachers' rating (spec 29) for the mock: lesson ratings on five
// things, the month's figure per group (the newest rating weighs 0.4), the
// board, and the teacher's lesson sheet. Made-up classmates and numbers; the
// rules and the shapes are the API's. The operations too (29.6 on): a lesson
// is rated on a lesson day of the group, on that day; the first lessons of
// each week of the groups switched on must be rated, and what wasn't is a
// fine. Here every group is switched on, group 502 since long ago (so its
// unrated days of the past weeks are the teacher's fines) and the others
// from today. Term grades (spec 30) are made up for the students.
//
// Weekly ratings: on since the Monday two weeks ago (MOCK_WEEKLY=on, the
// default), off with MOCK_WEEKLY=off (the office hasn't set the Monday), a 404
// with MOCK_WEEKLY=old (the API from before them); MOCK_WEEKLY=late leaves a
// week 7 more days, so last week is still open. The switch works while the
// mock runs (POST /v1/mock/switch). Group 502 is the big one, with suggestions
// of every kind, a student who was absent all week and one who joined late;
// group 505 isn't switched on.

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

const EXTRA = [[2101, 'Aziza', 'Abdullaeva'], [2102, 'Botir', 'Hamidov'], [2103, 'Dildora', 'Ismoilova'], [2104, 'Farrux', 'Juraev'], [2105, 'Gulnora', 'Mirzaeva'], [2106, 'Islom', 'Nazarov'], [2107, 'Kamron', 'Olimov'], [2108, 'Laylo', 'Qodirova'], [2109, 'Otabek', 'Saidov']];
const SUNDAY = 6;
/** MOCK_WEEKLY=holiday: the office marked group 501's week as a week off. */
const offWeek = (gid) => (mode() === 'holiday' && gid === 501 ? 'week_off' : null);
const mode = () => process.env.MOCK_WEEKLY || 'on';

module.exports = function rating({ people, roster }) {
  const takenBack = new Map(); // the same key -> when it was taken back
  const weekly = new Map(); // `${group}:${client}:${monday}` -> { the five 0..5, comment, teacher_name, given_at, updated_at, saved }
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
  const weeklyFrom = () => (['on', 'late', 'holiday'].includes(mode()) ? addDays(monday(today()), -14) : null);
  const rules = () => (mode() === 'old' ? RULES : { ...RULES, weekly_from: weeklyFrom() });
  const monday = (day) => addDays(day, -((new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7));
  // One of the first lessons of its Monday-to-Sunday week.
  const mandatory = (gid, day) => {
    if (!lessonDay(gid, day)) return false;
    let before = 0;
    for (let d = monday(day); d < day; d = addDays(d, 1)) if (lessonDay(gid, d)) before++;
    return before < RULES.required_per_week;
  };
  const required = (gid, day) => (!weeklyFrom() || day < weeklyFrom()) && mandatory(gid, day) && (gid === REQUIRED_BEFORE || day >= today());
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
    // A week's fines are in the month of its Sunday, once it has closed.
    if (weeklyFrom()) {
      for (const g of me.groups) {
        for (let w = weeklyFrom(); w < monday(now); w = addDays(w, 7)) {
          const until = addDays(w, SUNDAY); if (!until.startsWith(m) || weekState(g.id, w) !== 'closed') continue;
          for (const s of weekSheet(me, g.id, w).students) if (s.due && !s.rated) items.push({ id: 5e9 + Number(w.replaceAll('-', '').slice(2)) * 10000 + s.client_id, date: until, week: w, until, group_id: g.id, group_name: g.name, student_name: `${s.last_name} ${s.first_name}`, status: s.client_id % 4 === 0 ? 'waived' : 'open', share_uzs: RULES.fine_uzs });
        }
      }
    }
    items.sort((a, b) => b.date.localeCompare(a.date) || a.student_name.localeCompare(b.student_name));
    return { month: m, rules: rules(), items, open_uzs: items.reduce((n, i) => n + (i.status === 'open' ? i.share_uzs : 0), 0) };
  };
  const names = new Map(EXTRA.map(([id, first, last]) => [id, [first, last]])); // client id -> [first, last]
  // The made-up lesson ratings end where the weekly ones begin (one student's stay, to show a lesson's rating counting).
  const seeded = new Set();
  const alive = (r) => !seeded.has(r) || !weeklyFrom() || r.date < weeklyFrom() || (r.client_id === 2005 && r.group_id === 502);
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
    for (const x of ratings.values()) seeded.add(x);
    for (const p of Object.values(people)) names.set(p.id, [p.first_name, p.last_name]);
  }

  // A month's figures, as internal/rating computes them.
  function month(m) {
    const from = weeklyFrom();
    const rows = [...ratings.values(), ...(from ? [...new Set([...weekly.keys()].map((k) => Number(k.split(':')[1])))].flatMap(weekHistory) : [])].filter((r) => r.date.startsWith(m) && (!from || r.week || r.date < from)).sort((a, b) => a.date.localeCompare(b.date));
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
      month: m, months: [...months].sort().reverse(), rules: rules(), term_grades: termGrades(me),
      mine: st ? { rating: st.rating, rank: st.eligible ? st.rank : null, eligible: st.eligible, hidden: false, ratings: st.ratings, criteria: Object.fromEntries(KEYS.map((k, i) => [k, round2(st.sums[i] / st.ratings)])), groups: st.streams }
        : { rating: null, rank: null, eligible: false, hidden: false, ratings: 0, criteria: null, groups: [] },
      participants: mo.ranked.length, board: board(mo, me.id),
      ...(mode() === 'old' ? {} : { weeks: weeksOf(me, m) }),
      history: [...ratings.values(), ...weekHistory(me.id)].filter((r) => r.client_id === me.id && r.date.startsWith(m) && alive(r)).sort((a, b) => b.date.localeCompare(a.date))
        .map((r, i) => ({ id: i + 1, date: r.date, group_id: r.group_id, group_name: groupOf(r.group_id)?.name || '', teacher_name: r.teacher, ...Object.fromEntries(KEYS.map((k) => [k, r[k]])), mean: round2(mean(r)), comment: r.comment, ...(mode() === 'old' ? {} : { week: r.week ?? null, until: r.until ?? null }) })),
    };
  }

  // --- Weekly ratings ---
  const extraDays = () => (mode() === 'late' ? 7 : 0);
  const weekCloses = (w) => addDays(w, SUNDAY + extraDays());
  const midnightAfter = (day) => new Date(Date.parse(`${addDays(day, 1)}T00:00:00+05:00`)).toISOString();
  const lessonsIn = (gid, w) => Array.from({ length: 7 }, (_, i) => addDays(w, i)).filter((d) => lessonDay(gid, d));
  const onWeekly = (gid) => gid !== 505;
  const weekRoster = (gid) => [...rosterOf(gid), ...(gid === 502 ? EXTRA.map(([client_id, first_name, last_name]) => ({ client_id, first_name, last_name })) : [])].sort((a, b) => a.last_name.localeCompare(b.last_name) || a.first_name.localeCompare(b.first_name));
  function weekState(gid, w) {
    const l = lessonsIn(gid, w);
    if (!l.length) return 'no_lessons';
    if (today() < l[0]) return 'not_open';
    return today() > weekCloses(w) ? 'closed' : 'open';
  }
  const grade5 = (r) => Math.round((KEYS.reduce((n, k) => n + r[k], 0) / 5) * 10) / 10;
  const half5 = (r) => ({ ...Object.fromEntries(KEYS.map((k) => [k, Math.round(r[k] * 5) / 10])) });
  const lessonsRated = (gid, client, w) => lessonsIn(gid, w).map((d) => ratings.get(`${gid}:${client}:${d}`)).filter((r) => r && alive(r));
  const ofLessons = (list) => { const s = Object.fromEntries(KEYS.map((k) => [k, Math.round((list.reduce((n, r) => n + r[k] / 2, 0) / list.length) * 10) / 10])); return { ...s, grade: grade5(s) }; };
  const ratingOut = (r) => ({ ...Object.fromEntries(KEYS.map((k) => [k, r[k]])), grade: grade5(r), comment: r.comment, teacher_name: r.teacher_name, given_at: r.given_at, updated_at: r.updated_at });
  function weekSheet(me, gid, w) {
    const lessons = lessonsIn(gid, w); const state = weekState(gid, w); const name = `${me.first_name} ${me.last_name}`;
    const before = addDays(w, -7);
    const students = weekRoster(gid).map((s, i) => {
      const n = s.client_id; const r = weekly.get(`${gid}:${n}:${w}`); const byLesson = lessonsRated(gid, n, w);
      const attendance = lessons.map((d, k) => ({ date: d, state: d > today() ? null : n === 2106 ? 'absent' : n === 2109 ? (k === lessons.length - 1 ? 'present' : null) : n === 2104 ? null : (n + k) % 7 === 0 ? 'late' : (n + k * 3) % 11 === 0 ? 'absent' : 'present' }));
      const taken = attendance.filter((a) => a.state); const came = taken.filter((a) => a.state !== 'absent').length; const late = taken.filter((a) => a.state === 'late').length;
      const not_due = !onWeekly(gid) ? 'not_required' : offWeek(gid) ? 'not_counted' : !lessons.length ? 'no_lessons' : n === 2109 ? 'joined_late' : taken.length && !came ? 'absent' : null;
      const lw = weekly.get(`${gid}:${n}:${before}`); const lwl = lessonsRated(gid, n, before);
      const last = lw ? { week: before, ...Object.fromEntries(KEYS.map((k) => [k, lw[k]])), grade: grade5(lw), mine: lw.teacher_name === name } : lwl.length ? { week: before, ...ofLessons(lwl), mine: true } : null;
      const own = (k) => (lw && lw.teacher_name === name ? { score: lw[k], code: 'last_rating', reason: `You gave ${lw[k]} last week`, facts: {} } : null);
      const scale = (part) => (part >= 1 ? 5 : part <= 0 ? 0 : Math.max(1, Math.min(4, Math.round(part * 5))));
      const checks = 2; const done = n % 5 === 0 ? 1 : n % 7 === 3 ? 0 : 2; const right = 60 + (n * 7) % 40;
      return { client_id: n, first_name: s.first_name, last_name: s.last_name, photo_url: null, due: !not_due, not_due, rated: !!r || byLesson.length > 0,
        grade: r ? grade5(r) : byLesson.length ? ofLessons(byLesson).grade : null, rating: r ? ratingOut(r) : null, attendance,
        lesson_ratings: byLesson.map((x) => ({ date: x.date, grade: ofLessons([x]).grade, teacher_name: x.teacher })), last_week: last,
        suggestions: {
          homework: n === 2104 ? null : i % 3 === 0 ? { score: scale((8 + (n % 5)) / 12), code: 'homework_app', reason: `Did ${1 + (n % 2)} of 2 homeworks in the app`, facts: { homeworks: 2, done: 1 + (n % 2), exercises: 12, exercises_done: 8 + (n % 5) } } : { score: scale(done / checks), code: 'homework_checks', reason: `${done} of ${checks} homework checks done`, facts: { checks, done } },
          progress: n === 2104 ? null : i % 4 === 1 ? { score: scale(right / 100), code: 'homework_answers', reason: `${Math.round(right / 5)} of 20 homework answers right`, facts: { answers: 20, right: Math.round(right / 5) } } : { score: scale(right / 100), code: 'level_check', reason: `Level check: ${right}%`, facts: { checks: 1, percent: right } },
          activity: own('activity'),
          attendance: taken.length ? { score: scale((came - late * 0.3) / taken.length), code: 'attendance', reason: `Came to ${came} of ${taken.length} lessons${late ? `, late ${late === 1 ? 'once' : late + ' times'}` : ''}`, facts: { lessons: taken.length, came, late } } : null,
          behavior: own('behavior'),
        } };
    });
    const due = students.filter((s) => s.due); const none = state === 'no_lessons';
    return { group: { id: gid, name: groupOf(gid).name }, required: onWeekly(gid), teachers: [teacherOf(gid)], week: w, until: addDays(w, SUNDAY), state, not_counted: offWeek(gid), opens_on: lessons[0] ?? null,
      closes_on: weekCloses(w), closes_at: midnightAfter(weekCloses(w)), accepts_until: new Date(Date.parse(midnightAfter(weekCloses(w))) + 12 * 3600e3).toISOString(), lessons,
      rated: students.filter((s) => s.rated).length, due: none ? 0 : due.length, missing: none || state === 'not_open' ? 0 : due.filter((s) => !s.rated).length, rules: rules(), students };
  }
  function weekView(me, w) {
    const from = weeklyFrom(); const now = monday(today());
    if (!from) return { on: false, weekly_from: null, week: w, until: addDays(w, SUNDAY), this_week: now, state: 'open', closes_on: weekCloses(w), closes_at: midnightAfter(weekCloses(w)), accepts_until: midnightAfter(weekCloses(w)), open_weeks: [], students: 0, rated: 0, due: 0, missing: 0, groups: [], rules: rules() };
    const groupsIn = (x) => me.groups.map((g) => { const s = weekSheet(me, g.id, x); return { id: g.id, name: g.name, office: g.office, required: s.required, state: s.state, not_counted: s.not_counted, pays: g.id !== 501, lessons: s.lessons, opens_on: s.opens_on, students: s.students.length, rated: s.rated, due: s.due, missing: s.missing }; });
    const groups = groupsIn(w); const sum = (k) => groups.reduce((n, g) => n + g[k], 0);
    const open_weeks = [now, addDays(now, -7)].filter((x) => x >= from && today() <= weekCloses(x)).map((x) => ({ week: x, until: addDays(x, SUNDAY), closes_on: weekCloses(x), closes_at: midnightAfter(weekCloses(x)), missing: groupsIn(x).reduce((n, g) => n + g.missing, 0) }));
    return { on: true, weekly_from: from, week: w, until: addDays(w, SUNDAY), this_week: now, state: today() > weekCloses(w) ? 'closed' : groups.every((g) => g.state === 'no_lessons') ? 'no_lessons' : w > now ? 'not_open' : 'open',
      closes_on: weekCloses(w), closes_at: midnightAfter(weekCloses(w)), accepts_until: new Date(Date.parse(midnightAfter(weekCloses(w))) + 12 * 3600e3).toISOString(), open_weeks,
      students: sum('students'), rated: sum('rated'), due: sum('due'), missing: sum('missing'), groups, rules: rules() };
  }
  const weekHistory = (client) => (weeklyFrom() ? [...weekly].filter(([k]) => Number(k.split(':')[1]) === client).map(([k, r]) => { const [gid, , w] = k.split(':'); return { client_id: client, group_id: Number(gid), date: r.given_at.slice(0, 10), week: w, until: addDays(w, SUNDAY), teacher: r.teacher_name, comment: r.comment, ...Object.fromEntries(KEYS.map((x) => [x, r[x] * 2])) }; }) : []);
  function weeksOf(me, m) {
    const out = [];
    for (let w = monday(today()); w >= addDays(monday(`${m}-01`), -7); w = addDays(w, -7)) {
      const until = addDays(w, SUNDAY); if (!until.startsWith(m)) continue;
      for (const g of me.groups) {
        const r = weekly.get(`${g.id}:${me.id}:${w}`); const l = lessonsRated(g.id, me.id, w);
        if (r) out.push({ week: w, until, group_id: g.id, group_name: g.name, from: 'week', ...half5(Object.fromEntries(KEYS.map((k) => [k, r[k] * 2]))), grade: grade5(r), comment: r.comment, teacher_name: r.teacher_name });
        else if (l.length) out.push({ week: w, until, group_id: g.id, group_name: g.name, from: 'lessons', ...ofLessons(l), comment: null, teacher_name: null });
      }
    }
    return out;
  }
  // Last week: rated for most, by the group's teacher; the week before too.
  for (const back of [7, 14]) {
    const w = addDays(monday(today()), -back);
    for (const gid of [501, 502, 504]) if (groupOf(gid)) weekRoster(gid).forEach((s, i) => {
      if (back === 7 && gid === 502 && [2, 9].includes(i)) return;
      if (s.client_id === 2109) return;
      const base = 3 + ((s.client_id + back) % 3) * 0.8; const v = (x) => Math.max(0, Math.min(5, Math.round(x)));
      const at = `${addDays(w, 5)}T11:00:00Z`;
      weekly.set(`${gid}:${s.client_id}:${w}`, { homework: v(base), progress: v(base + 0.4), activity: v(base + (i % 2)), attendance: v(base + 1), behavior: v(base + 0.7), comment: s.client_id === 1001 && back === 7 ? 'A good week. Keep showing your working.' : '', teacher_name: teacherOf(gid), given_at: at, updated_at: at, saved: Date.parse(at) });
    });
  }

  function weekRoute(url, req, res, json, err, me, body, query) {
    const askedWeek = query.get('week');
    if (url === '/v1/teacher/rating/week') { if (mode() === 'old') err(res, 404, 'not_found', 'not found'); else json(res, 200, weekView(me, monday(askedWeek || today()))); return true; }
    const wm = /^\/v1\/teacher\/groups\/(\d+)\/week-ratings(?:\/(\d{4}-\d{2}-\d{2}))?(?:\/(\d+))?$/.exec(url);
    if (!wm) return false;
    if (mode() === 'old') { err(res, 404, 'not_found', 'not found'); return true; }
    const gid = Number(wm[1]); const w = monday(wm[2] || askedWeek || today());
    if (!groupOf(gid)) { err(res, 404, 'not_found', 'no such group'); return true; }
    if (!me.groups.some((g) => g.id === gid)) { err(res, 403, 'forbidden', 'not your group'); return true; }
    if (!weeklyFrom() || w < weeklyFrom()) { err(res, 409, 'weekly_off', 'ratings go by lesson in that week'); return true; }
    if (req.method === 'GET') { json(res, 200, weekSheet(me, gid, w)); return true; }
    const state = weekState(gid, w); const shut = { closed: 'rating_closed', not_open: 'not_open', no_lessons: 'no_lessons' }[state];
    if (req.method === 'DELETE') {
      if (shut) err(res, 409, 'rating_closed', 'this week is closed'); else if (!weekly.delete(`${gid}:${Number(wm[3])}:${w}`)) err(res, 404, 'not_found', 'no rating'); else { takenBack.set(`${gid}:${Number(wm[3])}:${w}`, Date.now()); json(res, 204); }
      return true;
    }
    const list = body.ratings || [];
    if (!list.length || list.length > 100) { err(res, 422, 'invalid_rating', '1 to 100 ratings'); return true; }
    const inGroup = new Set(weekRoster(gid).map((s) => s.client_id)); const off = body.sent_at ? Date.now() - Date.parse(body.sent_at) : 0;
    const results = list.map((r) => {
      const key = `${gid}:${r.client_id}:${w}`; const old = weekly.get(key); const saved = r.saved_at && body.sent_at ? Date.parse(r.saved_at) + off : Date.now();
      const no = (code, message) => ({ client_id: r.client_id, status: 'refused', code, message, rating: old ? ratingOut(old) : null });
      if (!inGroup.has(r.client_id)) return no('not_in_group', 'not in this group');
      if (shut && !(shut === 'rating_closed' && saved < Date.parse(midnightAfter(weekCloses(w))) && Date.now() < Date.parse(midnightAfter(weekCloses(w))) + 12 * 3600e3)) return no(shut, `this week is ${state}`);
      if (KEYS.some((k) => !(Number.isInteger(r[k]) && r[k] >= 0 && r[k] <= 5)) || (r.comment || '').length > 500) return no('invalid_rating', 'five whole scores, 0 to 5');
      if (!old && takenBack.get(key) > saved) return { client_id: r.client_id, status: 'older', code: null, message: null, rating: null };
      if (old && old.saved > saved) return { client_id: r.client_id, status: 'older', code: null, message: null, rating: ratingOut(old) };
      const now = new Date().toISOString();
      const next = { ...Object.fromEntries(KEYS.map((k) => [k, r[k]])), comment: r.comment == null ? (old?.comment ?? '') : r.comment.trim(), teacher_name: `${me.first_name} ${me.last_name}`, given_at: old?.given_at ?? now, updated_at: now, saved };
      weekly.set(key, next);
      return { client_id: r.client_id, status: 'saved', code: null, message: null, rating: ratingOut(next) };
    });
    const s = weekSheet(me, gid, w);
    json(res, 200, { week: w, state: s.state, students: s.students.length, rated: s.rated, due: s.due, missing: s.missing, results }); return true;
  }

  function sheet(gid, day) {
    const now = today(); const from = addDays(now, -WINDOW);
    const mo = month(day.slice(0, 7));
    const lesson_days = []; for (let d = from; d <= now; d = addDays(d, 1)) if (lessonDay(gid, d)) lesson_days.push(d);
    const counts = new Map();
    for (const r of ratings.values()) if (r.group_id === gid && r.date >= addDays(now, -35) && r.date <= now) counts.set(r.date, (counts.get(r.date) || 0) + 1);
    return {
      group: { id: gid, name: groupOf(gid).name }, date: day, lesson: lessonDay(gid, day), editable: open(gid, day), closes_on: closesOn(day), required: required(gid, day), rules: rules(),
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
    if (!url.startsWith('/v1/teacher/rating') && !/^\/v1\/teacher\/groups\/\d+\/(week-)?ratings/.test(url)) return false;
    if (me.kind !== 'teacher') { err(res, 403, 'forbidden', 'only teachers rate lessons'); return true; }
    if (weekRoute(url, req, res, json, err, me, body, query)) return true;
    if (url === '/v1/teacher/rating/board') {
      if (!validMonth(m)) { err(res, 422, 'invalid_date', 'month is YYYY-MM'); return true; }
      const mo = month(m); json(res, 200, { month: m, rules: rules(), participants: mo.ranked.length, board: board(mo, 0) }); return true;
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
