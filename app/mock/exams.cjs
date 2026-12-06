// Fictional mid-term and final exams (spec 35) for the mock: one exam with
// three paper sittings, so every state shows. Reading and Writing's main
// sitting was eight days ago and is published (demo.student's result, a
// re-check to answer and one answered); its retake was yesterday and waits
// for demo.teacher, who keeps the room, to type the papers in; Math's main
// sitting is in three days. Made-up keys, answers and classmates; the rules
// and the shapes are the API's (internal/exams). Publishing is the office's,
// in the admin panel, so nothing here publishes.

const TZ = 5 * 3600e3; // Tashkent, no daylight saving
const DAY = 86400e3;
const iso = (t) => new Date(t).toISOString();
/** Today's school midnight moved by n days, at hh:mm school time. */
const at = (n, hh, mm = 0) => { const now = Date.now() + TZ; const midnight = now - (now % DAY); return midnight + n * DAY + (hh * 60 + mm) * 60e3 - TZ; };
const APPEAL_DAYS = 3;
const STATUS = new Set(['pending', 'checked', 'absent', 'late', 'annulled']);
const WORDS = { english: 'Reading and Writing', math: 'Math' };
const KIND = { midterm: 'Mid-term exam', final: 'Final exam' };

/** A made-up key of n questions; Math's every fifth is a grid-in. */
function keyOf(n, seed, subject) {
  return Array.from({ length: n }, (_, i) => (subject === 'math' && i % 5 === 4
    ? { number: i + 1, type: 'grid_in', correct: null, accepted: [String((i * 3 + seed) % 40 + 1), `${((i * 3 + seed) % 40 + 1) * 2}/2`] }
    : { number: i + 1, type: 'mcq', correct: 'ABCD'[(i * 7 + seed) % 4], accepted: [] }));
}
const right = (k, a) => {
  const given = (a || '').trim();
  if (!given) return false;
  if (k.type === 'mcq') return given.toUpperCase() === k.correct;
  const num = (s) => { const [p, q = '1'] = s.replace(/\s/g, '').split('/'); const v = Number(p) / Number(q); return Number.isFinite(v) ? v : NaN; };
  return k.accepted.some((x) => x.replace(/\s/g, '') === given.replace(/\s/g, '') || num(x) === num(given));
};
const marksOf = (key, answers) => key.map((k) => (!(answers[k.number] || '').trim() ? 'skipped' : right(k, answers[k.number]) ? 'right' : 'wrong'));
/** Answers to a key with `good` of them right and a few left blank. */
function answersFor(key, good, seed) {
  const out = {};
  key.forEach((k, i) => {
    if (i >= good && (i * 5 + seed) % 6 === 0) return; // blank
    if (k.type === 'mcq') out[k.number] = i < good ? k.correct : 'ABCD'[('ABCD'.indexOf(k.correct) + 1 + ((i + seed) % 3)) % 4];
    else out[k.number] = i < good ? k.accepted[0] : String(Number(k.accepted[0]) + 1);
  });
  return out;
}
/** A made-up section score, as a guide like the API's. */
const SCALE = (total, c) => Math.round((200 + (600 * c) / Math.max(1, total)) / 10) * 10;

module.exports = function exams(shared) {
  const { people, json, err } = shared;
  const notify = (login, n) => shared.notify && shared.notify(login, { kind: 'exam', ...n });
  const student = people['demo.student'];
  const teacher = people['demo.teacher'];
  const tName = `${teacher.first_name} ${teacher.last_name}`;
  const g502 = { id: 502, name: 'MS NODIRA PRE SAT ENGLISH 14:00 MWF' };
  const g504 = { id: 504, name: 'MS NODIRA IV ALI VALIYEV 12:00 TT' };
  const g501 = { id: 501, name: 'MR SARVAR FOUND MATH 17:00 TTS' };
  const year = (() => { const d = new Date(Date.now() + TZ); const y = d.getUTCFullYear() - (d.getUTCMonth() >= 8 ? 0 : 1); return `${y}/${y + 1}`; })();
  const exam = { id: 'e0000000-0000-4000-8000-000000000001', kind: 'midterm', academic_year: year, title: `Mid-term exam ${year}` };
  let seatId = 1;
  const seat = (s, client_id, first_name, last_name, group, status, good, extra = {}) => {
    const answers = good == null ? {} : answersFor(s.key, good, client_id % 7);
    const typed = good != null;
    return { id: seatId++, client_id, first_name, last_name, group, answers, status, reason: '', entered_by: typed ? tName : null, entered_at: typed ? iso(Date.parse(s.starts_at) + 3 * 3600e3) : null, checked_by: status === 'checked' ? tName : null, checked_at: status === 'checked' ? iso(Date.parse(s.starts_at) + 4 * 3600e3) : null, ...extra };
  };
  const session = (id, subject, retake, code, day, hh, n, extra) => ({ id, exam, subject, retake, test_code: code, starts_at: iso(at(day, hh)), minutes: 70, room: '', teacher: null, publish_at: null, published_at: null, published_by: null, key: keyOf(n, id.length + day, subject), seats: [], changes: [], ...extra });

  const engMain = session('50000000-0000-4000-8000-000000000001', 'english', false, 'EXAM-RW-1', -8, 10, 27, { room: '7', teacher: { id: teacher.id, name: tName }, published_at: iso(at(-2, 18)), published_by: 'Aziza Office' });
  engMain.seats = [
    seat(engMain, student.id, student.first_name, student.last_name, g502, 'checked', 19),
    seat(engMain, 2002, 'Madina', 'Karimova', g502, 'checked', 23),
    seat(engMain, 2003, 'Jasur', 'Rahimov', g502, 'absent', null),
    seat(engMain, 2004, 'Nilufar', 'Tosheva', g502, 'checked', 15),
    seat(engMain, 2005, 'Bekzod', 'Yusupov', g502, 'checked', 21),
    seat(engMain, 2001, 'Ali', 'Valiyev', g504, 'late', null),
  ];
  const engRetake = session('50000000-0000-4000-8000-000000000002', 'english', true, 'EXAM-RW-2', -1, 15, 27, { room: '7', teacher: { id: teacher.id, name: tName } });
  engRetake.seats = [
    seat(engRetake, 2003, 'Jasur', 'Rahimov', g502, 'pending', null),
    seat(engRetake, 2004, 'Nilufar', 'Tosheva', g502, 'pending', 18),
    seat(engRetake, 2001, 'Ali', 'Valiyev', g504, 'pending', null),
  ];
  const mathMain = session('50000000-0000-4000-8000-000000000003', 'math', false, 'EXAM-M-1', 3, 9, 22, { room: 'ROOM 11', teacher: { id: 70, name: 'Sarvar Karimov' } });
  mathMain.seats = [seat(mathMain, student.id, student.first_name, student.last_name, g501, 'pending', null), seat(mathMain, 2002, 'Madina', 'Karimova', g501, 'pending', null)];
  const sessions = [engMain, engRetake, mathMain];
  const byName = (a, b) => a.last_name.localeCompare(b.last_name) || a.first_name.localeCompare(b.first_name);
  for (const s of sessions) s.seats.sort(byName);

  let appealId = 1;
  const appeals = [
    { id: appealId++, seat_id: engMain.seats.find((x) => x.client_id === 2002).id, session_id: engMain.id, reason: 'Question 12: I chose C on the sheet, but it shows B.', status: 'open', response: '', resolved_by: null, created_at: iso(at(-1, 19, 20)), resolved_at: null },
    { id: appealId++, seat_id: engMain.seats.find((x) => x.client_id === 2004).id, session_id: engMain.id, reason: 'I think question 3 had two right answers.', status: 'rejected', response: 'I looked at it again with the key: only A is right there.', resolved_by: tName, created_at: iso(at(-2, 20)), resolved_at: iso(at(-1, 9, 30)) },
  ];

  const endsAt = (s) => Date.parse(s.starts_at) + s.minutes * 60e3;
  const scored = (st) => (st.status === 'pending' || st.status === 'checked') && !!st.entered_at;
  const resultOf = (s, st) => {
    if (!scored(st)) return null;
    const c = marksOf(s.key, st.answers).filter((m) => m === 'right').length; const t = s.key.length;
    return { correct: c, total: t, percent: Math.round((c * 100) / t), sat: SCALE(t, c) };
  };
  const counts = (list) => {
    const c = { seats: 0, pending: 0, entered: 0, checked: 0, absent: 0, late: 0, annulled: 0 };
    for (const st of list) { c.seats++; c[st.status]++; if (st.status === 'pending' && st.entered_at) c.entered++; }
    return c;
  };
  const sessionOut = (s) => {
    const c = counts(s.seats); const over = Date.now() >= endsAt(s);
    const waiting = !over ? 'The exam is not over yet.' : c.pending ? `${c.pending} ${c.pending === 1 ? 'student is' : 'students are'} not checked yet.` : '';
    return { id: s.id, exam_id: exam.id, subject: s.subject, retake: s.retake, test_code: s.test_code, starts_at: s.starts_at, ends_at: iso(endsAt(s)), minutes: s.minutes, room: s.room, teacher: s.teacher, publish_at: s.publish_at, published_at: s.published_at, published_by: s.published_by, counts: c, ready: !s.published_at && !waiting, waiting: s.published_at ? '' : waiting };
  };
  // A teacher's papers in a sitting: their groups', or all for whoever keeps the room.
  const keeper = (s, me) => !!s.teacher && s.teacher.id === me.id;
  const minePapers = (s, me) => s.seats.filter((st) => keeper(s, me) || me.groups.some((g) => g.id === st.group.id));
  const teacherOut = (s, me) => ({ ...sessionOut(s), exam, keeper: keeper(s, me), mine: counts(minePapers(s, me)), open: Date.now() >= endsAt(s) && !s.published_at });
  const seatOut = (s, st) => ({ id: st.id, student: { client_id: st.client_id, first_name: st.first_name, last_name: st.last_name }, group: st.group, answers: st.answers, status: st.status, reason: st.reason, entered: !!st.entered_at, result: resultOf(s, st), entered_by: st.entered_by, entered_at: st.entered_at, checked_by: st.checked_by, checked_at: st.checked_at });
  const sheetOut = (s, me) => {
    const over = Date.now() >= endsAt(s); const mine = minePapers(s, me); const ids = new Set(mine.map((x) => x.id));
    return { ...teacherOut(s, me), questions: s.key.length, key: over ? s.key : [], seats: mine.map((st) => ({ ...seatOut(s, st), marks: over ? marksOf(s.key, st.answers) : [] })), changes: s.changes.filter((c) => ids.has(c.seat_id)) };
  };
  const studentOut = (s, st, full) => {
    const now = Date.now(); const pub = !!s.published_at; const ap = appeals.find((a) => a.seat_id === st.id);
    const o = { seat_id: st.id, exam, subject: s.subject, retake: s.retake, starts_at: s.starts_at, ends_at: iso(endsAt(s)), minutes: s.minutes, room: s.room, group_name: st.group.name, state: 'waiting', reason: '', result: null, marks: [], appeal: ap ? { reason: ap.reason, status: ap.status, response: ap.response, created_at: ap.created_at, resolved_at: ap.resolved_at } : null, can_appeal: false, appeal_until: null };
    if (pub && st.status === 'checked') {
      const until = Date.parse(s.published_at) + APPEAL_DAYS * DAY;
      Object.assign(o, { state: 'published', result: resultOf(s, st), appeal_until: iso(until), can_appeal: !ap && now < until });
      if (full) o.marks = marksOf(s.key, st.answers);
    } else if (pub && st.status === 'annulled') Object.assign(o, { state: 'annulled', reason: st.reason });
    else if (now < Date.parse(s.starts_at)) o.state = 'upcoming';
    else if (now < endsAt(s)) o.state = 'in_progress';
    else if (st.status === 'absent' || st.status === 'late') o.state = st.status;
    return o;
  };
  const seatsOf = (me) => sessions.flatMap((s) => s.seats.filter((st) => st.client_id === me.id).map((st) => [s, st]));
  const findSeat = (id) => { for (const s of sessions) { const st = s.seats.find((x) => x.id === id); if (st) return [s, st]; } return [null, null]; };
  const clean = (answers, n) => {
    const out = {};
    for (const [k, v] of Object.entries(answers || {})) {
      const num = Number(k); if (!Number.isInteger(num) || num < 1 || num > n || String(num) !== k) continue;
      let x = String(v).split(/\s+/).filter(Boolean).join(' ').slice(0, 12); if (/^[a-z]$/i.test(x)) x = x.toUpperCase(); if (x) out[k] = x;
    }
    return out;
  };
  const journal = (s, st, old, next, reason, by) => {
    const keys = [...new Set([...Object.keys(old), ...Object.keys(next)])].sort((a, b) => a - b);
    for (const k of keys) if ((old[k] || '') !== (next[k] || '')) s.changes.push({ seat_id: st.id, field: k, old: old[k] || '', new: next[k] || '', reason, by, at: iso(Date.now()) });
  };
  const name = (st) => `${st.first_name} ${st.last_name}`;
  const sittingWords = (s) => `${KIND[exam.kind]}, ${WORDS[s.subject]}${s.retake ? ' retake' : ''}`;

  /** Handles the exams' routes; true when it answered. */
  return function route(url, req, res, me, body) {
    let m;
    if (url === '/v1/me/exams' || /^\/v1\/me\/exams\/\d+(\/appeal)?$/.test(url)) {
      if (me.kind !== 'student') { err(res, 403, 'forbidden', 'not a student'); return true; }
      if (me.status === 'registered') { err(res, 403, 'enrolled_only', "exams are for SAT MAKON's students"); return true; }
      if (url === '/v1/me/exams') { json(res, 200, { exams: seatsOf(me).map(([s, st]) => studentOut(s, st, false)).sort((a, b) => b.starts_at.localeCompare(a.starts_at)) }); return true; }
      const id = Number(url.split('/')[4]);
      const [s, st] = findSeat(id);
      if (!s || st.client_id !== me.id) { err(res, 404, 'not_found', 'no such paper'); return true; }
      if (url.endsWith('/appeal')) {
        if (req.method !== 'POST') return false;
        const reason = String(body.reason || '').trim();
        if (!reason || reason.length > 1000) { err(res, 422, 'invalid_exam', 'Write why, in 1 to 1000 characters.'); return true; }
        const o = studentOut(s, st, false);
        if (!o.can_appeal) { err(res, 409, 'appeal_closed', 'A re-check is asked for once, within 3 days of the results.'); return true; }
        appeals.push({ id: appealId++, seat_id: st.id, session_id: s.id, reason, status: 'open', response: '', resolved_by: null, created_at: iso(Date.now()), resolved_at: null });
        notify(teacher.login, { title: `Re-check requested: ${name(st)}`, body: sittingWords(s), link: '/term-exams/rechecks' });
      }
      json(res, 200, studentOut(s, st, true)); return true;
    }
    if (!url.startsWith('/v1/teacher/exam-')) return false;
    if (me.kind !== 'teacher') { err(res, 403, 'forbidden', 'only teachers check exam papers'); return true; }
    if (url === '/v1/teacher/exam-sessions') { json(res, 200, { sessions: sessions.filter((s) => minePapers(s, me).length).map((s) => teacherOut(s, me)) }); return true; }
    if (url === '/v1/teacher/exam-appeals' || /^\/v1\/teacher\/exam-appeals\/\d+\/keep$/.test(url)) {
      const out = () => appeals.filter((a) => { const [s, st] = findSeat(a.seat_id); return s && minePapers(s, me).includes(st); }).map((a) => {
        const [s, st] = findSeat(a.seat_id);
        return { ...a, student: { client_id: st.client_id, first_name: st.first_name, last_name: st.last_name }, group_name: st.group.name, exam, subject: s.subject, retake: s.retake, result: resultOf(s, st) };
      }).sort((a, b) => (b.status === 'open') - (a.status === 'open') || b.created_at.localeCompare(a.created_at));
      if (url.endsWith('/keep') && req.method === 'POST') {
        const a = appeals.find((x) => x.id === Number(url.split('/')[4]));
        if (!a || !out().some((x) => x.id === a.id)) { err(res, 404, 'not_found', 'no such re-check'); return true; }
        if (a.status !== 'open') { err(res, 409, 'appeal_answered', 'This re-check is answered.'); return true; }
        const response = String(body.response || '').trim();
        if (!response) { err(res, 422, 'invalid_exam', 'Write why the result stays.'); return true; }
        Object.assign(a, { status: 'rejected', response, resolved_by: `${me.first_name} ${me.last_name}`, resolved_at: iso(Date.now()) });
        const [s, st] = findSeat(a.seat_id);
        if (st.client_id === student.id) notify(student.login, { title: 'Re-check answered', body: `${sittingWords(s)}: your result stays.`, link: `/term-exams/${st.id}` });
      }
      json(res, 200, { appeals: out() }); return true;
    }
    const by = `${me.first_name} ${me.last_name}`;
    if ((m = /^\/v1\/teacher\/exam-seats\/(\d+)\/correction$/.exec(url)) && req.method === 'POST') {
      const [s, st] = findSeat(Number(m[1]));
      if (!s || !minePapers(s, me).includes(st)) { err(res, 404, 'not_found', 'no such paper'); return true; }
      if (!s.published_at) { err(res, 409, 'exam_not_published', "The results aren't published yet: use the answer sheet."); return true; }
      const reason = String(body.reason || '').trim(); const status = body.status;
      if (!reason) { err(res, 422, 'invalid_exam', 'Write why the paper is corrected.'); return true; }
      if (!STATUS.has(status) || status === 'pending') { err(res, 422, 'invalid_exam', 'The status is checked, absent, late or annulled.'); return true; }
      const answers = clean(body.answers, s.key.length);
      journal(s, st, st.answers, answers, reason, by);
      if (status !== st.status) s.changes.push({ seat_id: st.id, field: 'status', old: st.status, new: status, reason, by, at: iso(Date.now()) });
      Object.assign(st, { answers, status, reason: status === 'annulled' ? reason : '', entered_at: st.entered_at || iso(Date.now()), entered_by: st.entered_by || by, checked_by: status === 'checked' ? by : null, checked_at: status === 'checked' ? iso(Date.now()) : null });
      const open = appeals.find((a) => a.seat_id === st.id && a.status === 'open');
      if (open) Object.assign(open, { status: 'accepted', response: reason, resolved_by: by, resolved_at: iso(Date.now()) });
      if (st.client_id === student.id) notify(student.login, { title: open ? 'Re-check answered' : 'Result corrected', body: `${sittingWords(s)}: ${reason}`, link: `/term-exams/${st.id}` });
      json(res, 200, sheetOut(s, me)); return true;
    }
    if (!(m = /^\/v1\/teacher\/exam-sessions\/([0-9a-f-]+)(\/seats|\/checked)?$/.exec(url))) return false;
    const s = sessions.find((x) => x.id === m[1]);
    if (!s || !minePapers(s, me).length) { err(res, 404, 'not_found', 'no such sitting'); return true; }
    if (!m[2] && req.method === 'GET') { json(res, 200, sheetOut(s, me)); return true; }
    if (Date.now() < endsAt(s)) { err(res, 409, 'exam_not_over', 'The sheet opens when the exam is over.'); return true; }
    if (s.published_at) { err(res, 409, 'exam_published', 'The results are published: correct a paper instead.'); return true; }
    const mine = minePapers(s, me);
    if (m[2] === '/checked' && req.method === 'POST') {
      for (const st of mine) if (st.status === 'pending' && st.entered_at) { s.changes.push({ seat_id: st.id, field: 'status', old: 'pending', new: 'checked', reason: '', by, at: iso(Date.now()) }); Object.assign(st, { status: 'checked', checked_by: by, checked_at: iso(Date.now()) }); }
      json(res, 200, sheetOut(s, me)); return true;
    }
    if (m[2] === '/seats' && req.method === 'PUT') {
      const list = Array.isArray(body.seats) ? body.seats : [];
      for (const inp of list) {
        const st = mine.find((x) => x.id === inp.id);
        if (!st) { err(res, 403, 'forbidden', 'not your paper'); return true; }
        if (!STATUS.has(inp.status)) { err(res, 422, 'invalid_exam', `${name(st)}: the status is pending, checked, absent, late or annulled`); return true; }
        if (inp.status === 'annulled' && !String(inp.reason || '').trim()) { err(res, 422, 'invalid_exam', `${name(st)}: write why the paper is annulled`); return true; }
      }
      for (const inp of list) {
        const st = mine.find((x) => x.id === inp.id);
        const answers = clean(inp.answers, s.key.length); const reason = inp.status === 'annulled' ? String(inp.reason).trim().slice(0, 300) : '';
        const changed = JSON.stringify(answers) !== JSON.stringify(st.answers); const statusChanged = inp.status !== st.status || reason !== st.reason;
        if (!changed && !statusChanged) continue;
        if (changed && st.entered_at) journal(s, st, st.answers, answers, '', by);
        if (statusChanged) s.changes.push({ seat_id: st.id, field: 'status', old: st.status, new: inp.status, reason, by, at: iso(Date.now()) });
        if (!st.entered_at && (Object.keys(answers).length || inp.status === 'checked')) Object.assign(st, { entered_at: iso(Date.now()), entered_by: by });
        Object.assign(st, { answers, status: inp.status, reason });
        if (inp.status === 'checked') { if (changed || statusChanged) Object.assign(st, { checked_by: by, checked_at: iso(Date.now()) }); } else Object.assign(st, { checked_by: null, checked_at: null });
      }
      json(res, 200, sheetOut(s, me)); return true;
    }
    return false;
  };
};
