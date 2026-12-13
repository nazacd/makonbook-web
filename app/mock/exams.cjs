// Fictional monthly, mid-term and final exams (spec 35) for the mock: a
// mid-term with three paper sittings, so every state shows, and a monthly
// exam. Reading and Writing's main sitting was eight days ago and is
// published (demo.student's result, a re-check waiting and one answered);
// its retake was yesterday and waits for the examiners to type the papers
// in; Math's main sitting is in three days. The monthly exam was twenty days
// ago. The course grades (spec 40) are worked out by the API's rules from
// those results and made-up earlier ones.
// Made-up keys, answers and classmates; the rules and the shapes are the
// API's (internal/exams). Typing, checking, re-checks and publishing are the
// examiners', in the admin panel (D59), so the mock has the students' side
// only.

const TZ = 5 * 3600e3; // Tashkent, no daylight saving
const DAY = 86400e3;
const iso = (t) => new Date(t).toISOString();
/** Today's school midnight moved by n days, at hh:mm school time. */
const at = (n, hh, mm = 0) => { const now = Date.now() + TZ; const midnight = now - (now % DAY); return midnight + n * DAY + (hh * 60 + mm) * 60e3 - TZ; };
const APPEAL_DAYS = 3;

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

// The course grade's rules (spec 40.2) with the API's starting weights and scale.
const WEIGHTS = { rating: 10, monthly: 20, midterm: 30, final: 40 };
const LETTERS = [[93, 'A', 4], [90, 'A−', 3.7], [87, 'B+', 3.3], [83, 'B', 3], [80, 'B−', 2.7], [77, 'C+', 2.3], [73, 'C', 2], [70, 'C−', 1.7], [67, 'D+', 1.3], [65, 'D', 1], [0, 'F', 0]];
const r1 = (x) => Math.round(x * 10) / 10;
/** A course's grade from the ratings' mean and its results; parts with nothing are left out. */
function courseGrade(rating, results) {
  const parts = { rating: rating ? { percent: rating.percent, count: rating.count } : null, monthly: null, midterm: null, final: null };
  for (const k of ['monthly', 'midterm', 'final']) {
    const rs = results.filter((r) => r.kind === k);
    if (rs.length) parts[k] = { percent: r1(rs.reduce((t, r) => t + r.percent, 0) / rs.length), count: rs.length };
  }
  const there = Object.keys(parts).filter((k) => parts[k] && WEIGHTS[k] > 0);
  const total = there.reduce((t, k) => t + WEIGHTS[k], 0);
  for (const k of Object.keys(parts)) if (parts[k]) parts[k].weight = there.includes(k) ? r1((WEIGHTS[k] * 100) / total) : 0;
  if (!there.length) return { grade: null, parts, results };
  const percent = r1(there.reduce((t, k) => t + WEIGHTS[k] * parts[k].percent, 0) / total);
  const [, letter, points] = LETTERS.find(([from]) => percent >= from);
  return { grade: { percent, letter, points }, parts, results };
}
const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

module.exports = function exams(shared) {
  const { people, json, err } = shared;
  const student = people['demo.student'];
  const teacher = people['demo.teacher'];
  const tName = `${teacher.first_name} ${teacher.last_name}`;
  const examiner = 'Kamola Examiner';
  const g502 = { id: 502, name: 'MS NODIRA PRE SAT ENGLISH 14:00 MWF' };
  const g504 = { id: 504, name: 'MS NODIRA IV ALI VALIYEV 12:00 TT' };
  const g501 = { id: 501, name: 'MR SARVAR FOUND MATH 17:00 TTS' };
  const year = (() => { const d = new Date(Date.now() + TZ); const y = d.getUTCFullYear() - (d.getUTCMonth() >= 8 ? 0 : 1); return `${y}/${y + 1}`; })();
  const exam = { id: 'e0000000-0000-4000-8000-000000000001', kind: 'midterm', academic_year: year, title: `Mid-term exam ${year}` };
  let seatId = 1;
  const seat = (s, client_id, first_name, last_name, group, status, good, extra = {}) => {
    const answers = good == null ? {} : answersFor(s.key, good, client_id % 7);
    const typed = good != null;
    return { id: seatId++, client_id, first_name, last_name, group, answers, status, reason: '', entered_by: typed ? examiner : null, entered_at: typed ? iso(Date.parse(s.starts_at) + 3 * 3600e3) : null, checked_by: status === 'checked' ? examiner : null, checked_at: status === 'checked' ? iso(Date.parse(s.starts_at) + 4 * 3600e3) : null, ...extra };
  };
  const session = (id, subject, retake, code, day, hh, n, extra) => ({ id, exam, subject, retake, test_code: code, starts_at: iso(at(day, hh)), minutes: 70, room: '', teacher: null, publish_at: null, published_at: null, published_by: null, key: keyOf(n, id.length + day, subject), seats: [], ...extra });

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
  const monthDay = -20;
  const monthly = { id: 'e0000000-0000-4000-8000-000000000002', kind: 'monthly', academic_year: year, title: `Monthly exam, ${MONTH_NAMES[new Date(at(monthDay, 12)).getUTCMonth()]}` };
  const engMonthly = session('50000000-0000-4000-8000-000000000004', 'english', false, 'EXAM-RW-M', monthDay, 14, 22, { exam: monthly, room: '7', teacher: { id: teacher.id, name: tName }, published_at: iso(at(monthDay + 3, 18)), published_by: 'Aziza Office' });
  engMonthly.seats = [
    seat(engMonthly, student.id, student.first_name, student.last_name, g502, 'checked', 17),
    seat(engMonthly, 2002, 'Madina', 'Karimova', g502, 'checked', 20),
    seat(engMonthly, 2004, 'Nilufar', 'Tosheva', g502, 'checked', 12),
  ];
  const sessions = [engMain, engRetake, mathMain, engMonthly];
  const byName = (a, b) => a.last_name.localeCompare(b.last_name) || a.first_name.localeCompare(b.first_name);
  for (const s of sessions) s.seats.sort(byName);

  let appealId = 1;
  const appeals = [
    { id: appealId++, seat_id: engMain.seats.find((x) => x.client_id === 2002).id, session_id: engMain.id, reason: 'Question 12: I chose C on the sheet, but it shows B.', status: 'open', response: '', resolved_by: null, created_at: iso(at(-1, 19, 20)), resolved_at: null },
    { id: appealId++, seat_id: engMain.seats.find((x) => x.client_id === 2004).id, session_id: engMain.id, reason: 'I think question 3 had two right answers.', status: 'rejected', response: 'I looked at it again with the key: only A is right there.', resolved_by: examiner, created_at: iso(at(-2, 20)), resolved_at: iso(at(-1, 9, 30)) },
  ];

  const endsAt = (s) => Date.parse(s.starts_at) + s.minutes * 60e3;
  const scored = (st) => (st.status === 'pending' || st.status === 'checked') && !!st.entered_at;
  const resultOf = (s, st) => {
    if (!scored(st)) return null;
    const c = marksOf(s.key, st.answers).filter((m) => m === 'right').length; const t = s.key.length;
    return { correct: c, total: t, percent: Math.round((c * 100) / t), sat: SCALE(t, c) };
  };
  const studentOut = (s, st, full) => {
    const now = Date.now(); const pub = !!s.published_at; const ap = appeals.find((a) => a.seat_id === st.id);
    const o = { seat_id: st.id, exam: s.exam, subject: s.subject, retake: s.retake, starts_at: s.starts_at, ends_at: iso(endsAt(s)), minutes: s.minutes, room: s.room, group_name: st.group.name, state: 'waiting', reason: '', result: null, marks: [], appeal: ap ? { reason: ap.reason, status: ap.status, response: ap.response, created_at: ap.created_at, resolved_at: ap.resolved_at } : null, can_appeal: false, appeal_until: null };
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
  /** demo.student's courses: English and Math now, and the English course that ended with its final. */
  const dayOf = (n) => iso(at(n, 12)).slice(0, 10);
  const lastFinal = -45;
  const checked = (s, me) => {
    const st = s.seats.find((x) => x.client_id === me.id);
    const r = st && s.published_at && st.status === 'checked' ? resultOf(s, st) : null;
    return r && { exam_id: s.exam.id, kind: s.exam.kind, title: s.exam.title, date: s.starts_at.slice(0, 10), status: 'checked', score: r.correct, maximum: r.total, percent: r1((r.correct * 100) / r.total), dropped: false };
  };
  const made = (n, kind, title, day, score, maximum) => ({ exam_id: `e0000000-0000-4000-8000-0000000001${String(n).padStart(2, '0')}`, kind, title, date: dayOf(day), status: 'checked', score, maximum, percent: r1((score * 100) / maximum), dropped: false });
  const gradesOf = (me) => {
    const english = [checked(engMonthly, me), checked(engMain, me)].filter(Boolean);
    const math = [
      { exam_id: 'e0000000-0000-4000-8000-000000000110', kind: 'monthly', title: `Monthly exam, ${MONTH_NAMES[new Date(at(-44, 12)).getUTCMonth()]}`, date: dayOf(-44), status: 'absent', score: null, maximum: null, percent: 0, dropped: false },
      made(11, 'monthly', `Monthly exam, ${MONTH_NAMES[new Date(at(-13, 12)).getUTCMonth()]}`, -13, 15, 22),
    ];
    const before = [made(1, 'monthly', 'Monthly exam, Reading and Writing', -101, 17, 22), made(2, 'midterm', 'Mid-term exam, Reading and Writing', -87, 36, 54), made(3, 'monthly', 'Monthly exam, Reading and Writing', -73, 19, 22), made(4, 'final', 'Final exam, Reading and Writing', lastFinal, 41, 54)];
    const now = { number: 2, from: dayOf(lastFinal + 1), to: null, finals: [], current: true, so_far: true };
    return [
      { group: { id: g502.id, name: g502.name }, course: now, ...courseGrade({ percent: 82, count: 7 }, english) },
      { group: { id: g501.id, name: g501.name }, course: { ...now, number: 1, from: null }, ...courseGrade({ percent: 74, count: 6 }, math) },
      { group: { id: g502.id, name: g502.name }, course: { number: 1, from: null, to: dayOf(lastFinal), finals: [{ id: before[3].exam_id, kind: 'final', title: before[3].title, date: before[3].date, published: true }], current: false, so_far: false }, ...courseGrade({ percent: 80, count: 19 }, before) },
    ];
  };
  const seatsOf = (me) => sessions.flatMap((s) => s.seats.filter((st) => st.client_id === me.id).map((st) => [s, st]));
  const findSeat = (id) => { for (const s of sessions) { const st = s.seats.find((x) => x.id === id); if (st) return [s, st]; } return [null, null]; };

  /** Handles the exams' routes; true when it answered. */
  return function route(url, req, res, me, body) {
    if (url === '/v1/me/grades' && req.method === 'GET') {
      if (me.kind !== 'student') { err(res, 403, 'forbidden', 'not a student'); return true; }
      if (me.status === 'registered') { err(res, 403, 'enrolled_only', "grades are for SAT MAKON's students"); return true; }
      json(res, 200, { courses: me.id === student.id ? gradesOf(me) : [], weights: WEIGHTS }); return true;
    }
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
      }
      json(res, 200, studentOut(s, st, true)); return true;
    }
    return false;
  };
};
