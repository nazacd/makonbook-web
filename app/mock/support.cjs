// Fictional support lessons (spec 36) for the mock. HolliHop has no mark for
// a support teacher, so the office chooses them (in the API's admin panel);
// here four of Novza's are: demo.teacher (Nodira, Reading and Writing), two
// made-up ones for Math and both subjects, and demo.support, whose account
// the office made (spec 36.6) and who has a request waiting and a session. demo.student
// has a lesson booked with Sarvar, a request waiting for Nodira, a lesson had
// with Kamola to rate and one Sarvar cancelled; demo.teacher has students
// waiting, a session tomorrow, one that ended an hour ago to close, and the
// past with ratings. Made-up people and words; the rules and the shapes are
// the API's (internal/support).

const TZ = 5 * 3600e3; // Tashkent, no daylight saving
const DAY = 86400e3;
const HOUR = 3600e3;
const iso = (t) => new Date(t).toISOString();
/** Today's school midnight moved by n days, at hh:mm school time. */
const at = (n, hh, mm = 0) => { const now = Date.now() + TZ; const midnight = now - (now % DAY); return midnight + n * DAY + (hh * 60 + mm) * 60e3 - TZ; };
const OPEN_LIMIT = 5;
const PLAN_AHEAD = 60 * DAY;
const MISSED_WITHIN = 7 * DAY;
const CLOSE_AFTER = DAY;
let uid = 1;
const newId = () => `5a000000-0000-4000-8000-${String(uid++).padStart(12, '0')}`;

module.exports = function support(shared) {
  const { people, json, err } = shared;
  const notify = (login, n) => login && shared.notify && shared.notify(login, { kind: 'support', link: '/support', ...n });
  const student = people['demo.student'];
  const teacherLogin = 'demo.teacher';
  for (const p of Object.values(people)) if (p.kind === 'teacher') p.support = p.login === teacherLogin || p.username === teacherLogin;
  people[teacherLogin].support = true;
  const made = people['demo.support'];
  made.support = true;

  const office = { id: 1, name: 'Novza' };
  // The API's own topics (its migration 00065, the old MakonBook's list).
  const topics = [
    { id: 1, subject: 'math', name: 'Algebra', description: 'Linear equations, inequalities, functions and systems', minutes: 60, capacity: 20 },
    { id: 2, subject: 'math', name: 'Advanced Math', description: 'Equivalent expressions, nonlinear equations and functions', minutes: 60, capacity: 20 },
    { id: 3, subject: 'math', name: 'Problem-Solving and Data Analysis', description: 'Ratios, rates, percentages, probability and data', minutes: 60, capacity: 20 },
    { id: 4, subject: 'math', name: 'Geometry and Trigonometry', description: 'Area and volume, lines and angles, triangles, circles', minutes: 60, capacity: 20 },
    { id: 5, subject: 'math', name: 'Review Math mistakes', description: 'The Math questions you got wrong, one by one', minutes: 60, capacity: 20 },
    { id: 6, subject: 'math', name: 'Time management', description: 'Pacing through the Math modules', minutes: 60, capacity: 20 },
    { id: 7, subject: 'math', name: 'Module strategy', description: 'How to work through the two modules', minutes: 60, capacity: 20 },
    { id: 8, subject: 'math', name: 'Full test review', description: 'The Math of a mock test you took, question by question', minutes: 60, capacity: 20 },
    { id: 9, subject: 'math', name: 'Other question', description: 'Anything else, told in your note', minutes: 60, capacity: 20 },
    { id: 10, subject: 'english', name: 'Information and Ideas', description: 'Central ideas, details, command of evidence and inferences', minutes: 60, capacity: 20 },
    { id: 11, subject: 'english', name: 'Craft and Structure', description: 'Words in context, text structure and purpose, cross-text connections', minutes: 60, capacity: 20 },
    { id: 12, subject: 'english', name: 'Expression of Ideas', description: 'Rhetorical synthesis and transitions', minutes: 60, capacity: 20 },
    { id: 13, subject: 'english', name: 'Standard English Conventions', description: 'Boundaries, form, structure and sense', minutes: 60, capacity: 20 },
    { id: 14, subject: 'english', name: 'Review Reading and Writing mistakes', description: 'The Reading and Writing questions you got wrong, one by one', minutes: 60, capacity: 20 },
    { id: 15, subject: 'english', name: 'Time management', description: 'Pacing through the Reading and Writing modules', minutes: 60, capacity: 20 },
    { id: 16, subject: 'english', name: 'Module strategy', description: 'How to work through the two modules', minutes: 60, capacity: 20 },
    { id: 17, subject: 'english', name: 'Full test review', description: 'The Reading and Writing of a mock test you took, question by question', minutes: 60, capacity: 20 },
    { id: 18, subject: 'english', name: 'Other question', description: 'Anything else, told in your note', minutes: 60, capacity: 20 },
  ];
  const T = people[teacherLogin];
  const teachers = [
    { id: T.id, login: teacherLogin, name: `${T.first_name} ${T.last_name}`, subjects: ['english'], headline: 'Reading and Writing: evidence, transitions and punctuation', bio: 'I teach Pre-SAT English at Novza. Bring the questions you got wrong on a mock test and we go through the reasoning together, one rule at a time.', languages: 'Uzbek, Russian, English', room: '7', meeting_link: '', notice_hours: 2, active: true,
      hours: [{ weekday: 1, starts: '15:30', ends: '18:30' }, { weekday: 3, starts: '15:30', ends: '18:30' }, { weekday: 5, starts: '15:30', ends: '18:30' }, { weekday: 6, starts: '10:00', ends: '13:00' }] },
    { id: 81, login: null, name: 'Sarvar Karimov', subjects: ['math'], headline: 'Math support: algebra, data and word problems', bio: 'Foundation and SAT Math. I start from the mistake you made and build the method from there.', languages: 'Uzbek, Russian', room: '11', meeting_link: 'https://meet.example.com/sarvar-support', notice_hours: 3, active: true,
      hours: [{ weekday: 2, starts: '14:00', ends: '17:00' }, { weekday: 4, starts: '14:00', ends: '17:00' }, { weekday: 6, starts: '14:00', ends: '17:00' }] },
    { id: 84, login: null, name: 'Kamola Saidova', subjects: [], headline: 'Both subjects, for students starting out', bio: '', languages: 'Uzbek, English', room: '3', meeting_link: '', notice_hours: 2, active: true,
      hours: [{ weekday: 1, starts: '10:00', ends: '13:00' }, { weekday: 2, starts: '10:00', ends: '13:00' }, { weekday: 4, starts: '10:00', ends: '13:00' }] },
  ];
  teachers.push({ id: made.id, login: 'demo.support', name: `${made.first_name} ${made.last_name}`, subjects: ['math'], headline: 'Math support for the first months', bio: '', languages: 'Uzbek, Russian', room: '5', meeting_link: '', notice_hours: 2, active: true,
    hours: [1, 2, 3, 4, 5, 6].map((weekday) => ({ weekday, starts: '09:00', ends: '18:00' })) });
  const others = { 2001: 'Ali Valiyev', 2002: 'Madina Karimova', 2003: 'Jasur Rahimov', 2004: 'Nilufar Tosheva', 2005: 'Bekzod Yusupov' };
  const studentName = (id) => (id === student.id ? `${student.first_name} ${student.last_name}` : others[id] || 'A student');

  const sessions = [];
  const requests = [];
  const session = (teacher, topic, starts, minutes, extra = {}) => {
    const t = teachers.find((x) => x.id === teacher); const tp = topics.find((x) => x.id === topic);
    const s = { id: newId(), teacher_id: teacher, topic_id: topic, starts_at: iso(starts), ends_at: iso(starts + minutes * 60e3), capacity: tp.capacity, room: t.room, meeting_link: t.meeting_link, note: '', open: true, status: 'scheduled', cancel_reason: '', ...extra };
    sessions.push(s); return s;
  };
  const request = (studentId, teacher, topic, created, extra = {}) => {
    const r = { id: newId(), student_id: studentId, teacher_id: teacher, topic_id: topic, note: '', session_id: null, status: 'waiting', created_at: iso(created), cancelled_by: null, cancel_reason: '', rating: null, feedback: '', rated_at: null, ...extra };
    requests.push(r); return r;
  };
  // demo.student's lessons.
  const sB = session(81, 1, at(2, 15), 60, { capacity: 4 });
  request(student.id, 81, 1, Date.now() - 2 * DAY, { session_id: sB.id, status: 'booked', note: 'Systems of equations, the word problems especially' });
  request(2003, 81, 1, Date.now() - 3 * DAY, { session_id: sB.id, status: 'booked' });
  request(student.id, T.id, 11, Date.now() - DAY, { note: 'Paired passages: I run out of time' });
  const sC = session(84, 2, at(-6, 11), 60, { status: 'done' });
  request(student.id, 84, 2, Date.now() - 9 * DAY, { session_id: sC.id, status: 'done' });
  request(2005, 84, 2, Date.now() - 8 * DAY, { session_id: sC.id, status: 'done', rating: 5, feedback: 'Finally understood the vertex form.', rated_at: iso(at(-6, 13)) });
  const sCx = session(81, 4, at(-12, 15), 60, { status: 'cancelled', cancel_reason: 'I’m at a training that day. Ask again and I’ll plan a new time.' });
  request(student.id, 81, 4, Date.now() - 14 * DAY, { status: 'cancelled', cancelled_by: 'teacher', cancel_reason: sCx.cancel_reason });
  // demo.teacher's students.
  request(2004, T.id, 11, Date.now() - 3 * DAY, { note: 'Two-text questions' });
  request(2005, T.id, 10, Date.now() - 2 * HOUR, { note: 'I keep choosing answers that go too far' });
  const sA = session(T.id, 12, at(1, 16), 60, { note: 'Bring your last mock test.' });
  request(2001, T.id, 12, Date.now() - 4 * DAY, { session_id: sA.id, status: 'booked' });
  request(2002, T.id, 12, Date.now() - 3 * DAY, { session_id: sA.id, status: 'booked', note: 'However vs therefore' });
  const sNow = session(T.id, 13, Math.floor((Date.now() - 2 * HOUR) / 60e3) * 60e3, 60);
  request(2004, T.id, 13, Date.now() - 5 * DAY, { session_id: sNow.id, status: 'booked' });
  request(2001, T.id, 13, Date.now() - 5 * DAY, { session_id: sNow.id, status: 'booked', note: 'Semicolons' });
  const sF = session(T.id, 12, at(-5, 16), 60, { status: 'done' });
  request(2002, T.id, 12, Date.now() - 8 * DAY, { session_id: sF.id, status: 'done', rating: 5, feedback: 'Very clear, and the examples were from real tests.', rated_at: iso(at(-5, 19)) });
  request(2003, T.id, 12, Date.now() - 8 * DAY, { session_id: sF.id, status: 'missed' });
  session(T.id, 13, at(-9, 16), 45, { status: 'cancelled', cancel_reason: 'Teachers’ meeting' });
  const sG = session(T.id, 10, at(-20, 15, 30), 60, { status: 'done' });
  request(2001, T.id, 10, Date.now() - 22 * DAY, { session_id: sG.id, status: 'done', rating: 4, feedback: '', rated_at: iso(at(-19, 10)) });

  // demo.support's students.
  request(2003, made.id, 1, Date.now() - DAY, { note: 'Systems of equations' });
  const sM = session(made.id, 5, at(2, 10), 60);
  request(2002, made.id, 5, Date.now() - 2 * DAY, { session_id: sM.id, status: 'booked' });

  // Teachers' bookings share the lessons and requests; an API from before them has none.
  let booking;
  const seen = (x) => !(x.booked || x.booking_id) || booking.on();
  const now = () => Date.now();
  const teacherOf = (id) => teachers.find((t) => t.id === id);
  const topicOf = (id) => topics.find((t) => t.id === id);
  const sessionOf = (id) => sessions.find((s) => s.id === id);
  const teaches = (t, subject) => t.subjects.length === 0 || t.subjects.includes(subject);
  const taken = (s) => requests.filter((r) => r.session_id === s.id && ['booked', 'done', 'missed'].includes(r.status)).length;
  const when = (t) => { const d = new Date(t + TZ); return `${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d.getUTCDay()]} ${d.getUTCDate()} ${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][d.getUTCMonth()]}, ${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}`; };
  const loginOf = (studentId) => (studentId === student.id ? student.login || 'demo.student' : null);
  /** A session nobody closed is closed as done a day after it ends. */
  const closeOld = () => {
    for (const s of sessions) if (s.status === 'scheduled' && Date.parse(s.ends_at) + CLOSE_AFTER < now()) {
      s.status = 'done';
      for (const r of requests) if (r.session_id === s.id && r.status === 'booked') r.status = 'done';
    }
  };
  /** Whether the student is booked in another session overlapping [a, b). */
  const clash = (studentId, a, b, except) => requests.some((r) => r.student_id === studentId && r.status === 'booked' && r.session_id !== except && (() => { const s = sessionOf(r.session_id); return s && s.status === 'scheduled' && Date.parse(s.starts_at) < b && Date.parse(s.ends_at) > a; })());
  const openOf = (studentId) => requests.filter((r) => r.student_id === studentId && !r.booking_id && (r.status === 'waiting' || (r.status === 'booked' && Date.parse(sessionOf(r.session_id).ends_at) > now())));

  // Students ------------------------------------------------------------------
  const requestOut = (r) => {
    const t = teacherOf(r.teacher_id); const tp = topicOf(r.topic_id); const s = r.session_id && sessionOf(r.session_id);
    const out = { id: r.id, status: r.status, teacher: { id: t.id, name: t.name }, topic: { id: tp.id, subject: tp.subject, name: tp.name }, note: r.note, created_at: r.created_at,
      session: s ? { id: s.id, starts_at: s.starts_at, ends_at: s.ends_at, room: s.room, meeting_link: s.meeting_link, note: s.note, status: s.status } : null,
      can_cancel: false, cancel_until: null, cancelled_by: r.cancelled_by, cancel_reason: r.cancel_reason, rating: r.rating, feedback: r.feedback, can_rate: false, ...booking.inRequest(r) };
    if (r.status === 'waiting') out.can_cancel = true;
    if (r.status === 'booked' && s) { const until = Date.parse(s.starts_at) - t.notice_hours * HOUR; out.cancel_until = iso(until); out.can_cancel = now() < until; }
    if (r.status === 'done') out.can_rate = r.rating == null && !!s && now() >= Date.parse(s.ends_at);
    return out;
  };
  const studentView = (me) => {
    closeOld();
    const card = (t) => ({ ...booking.yours(t), id: t.id, name: t.name, photo_url: null, office, headline: t.headline, bio: t.bio, subjects: t.subjects, languages: t.languages, room: t.room, notice_hours: t.notice_hours,
      lessons_done: sessions.filter((s) => s.teacher_id === t.id && s.status === 'done').length, hours: t.hours,
      sessions: sessions.filter((s) => s.teacher_id === t.id && s.status === 'scheduled' && s.open && Date.parse(s.starts_at) > now() + t.notice_hours * HOUR && taken(s) < s.capacity)
        .sort((a, b) => a.starts_at.localeCompare(b.starts_at)).map((s) => ({ id: s.id, topic_id: s.topic_id, starts_at: s.starts_at, ends_at: s.ends_at, seats_left: s.capacity - taken(s) })) });
    return { teachers: teachers.filter((t) => t.active).sort((a, b) => a.name.localeCompare(b.name)).map(card).sort((a, b) => Number(!!b.yours) - Number(!!a.yours)), topics: topics.filter((t) => !t.written),
      requests: requests.filter((r) => r.student_id === me.id && seen(r)).sort((a, b) => b.created_at.localeCompare(a.created_at)).map(requestOut), open_limit: OPEN_LIMIT };
  };

  // Support teachers -------------------------------------------------------------
  const sessionOut = (s) => ({ id: s.id, topic: topicOf(s.topic_id), starts_at: s.starts_at, ends_at: s.ends_at, capacity: s.capacity, taken: taken(s), room: s.room, meeting_link: s.meeting_link, note: s.note, open: s.open, status: s.status, cancel_reason: s.cancel_reason, ...booking.inSession(s),
    students: requests.filter((r) => r.session_id === s.id).sort((a, b) => a.created_at.localeCompare(b.created_at)).map((r) => ({ request_id: r.id, student: { id: r.student_id, name: studentName(r.student_id) }, status: r.status, note: r.note, cancelled_by: r.cancelled_by, ...(booking.on() ? { booked_by: r.booked_by || null } : {}) })) });
  const planner = (t) => {
    closeOld();
    const waiting = new Map();
    for (const r of requests.filter((x) => x.teacher_id === t.id && x.status === 'waiting').sort((a, b) => a.created_at.localeCompare(b.created_at))) {
      const l = waiting.get(r.topic_id) || []; l.push({ id: r.id, student: { id: r.student_id, name: studentName(r.student_id) }, note: r.note, created_at: r.created_at }); waiting.set(r.topic_id, l);
    }
    const mine = sessions.filter((s) => s.teacher_id === t.id && seen(s));
    const rated = requests.filter((r) => r.teacher_id === t.id && r.rating != null).sort((a, b) => b.rated_at.localeCompare(a.rated_at));
    return {
      profile: { id: t.id, name: t.name, photo_url: null, office, headline: t.headline, bio: t.bio, subjects: t.subjects, languages: t.languages, room: t.room, meeting_link: t.meeting_link, notice_hours: t.notice_hours, active: t.active },
      hours: t.hours, topics: topics.filter((x) => !x.written && teaches(t, x.subject)),
      waiting: [...waiting].map(([id, list]) => ({ topic: topicOf(id), requests: list })).sort((a, b) => b.requests.length - a.requests.length || a.requests[0].created_at.localeCompare(b.requests[0].created_at)),
      sessions: mine.filter((s) => s.status === 'scheduled').sort((a, b) => a.starts_at.localeCompare(b.starts_at)).map(sessionOut),
      history: mine.filter((s) => s.status !== 'scheduled' && Date.parse(s.starts_at) > now() - 60 * DAY).sort((a, b) => b.starts_at.localeCompare(a.starts_at)).map(sessionOut),
      reviews: { average: rated.length ? Math.round((rated.reduce((n, r) => n + r.rating, 0) / rated.length) * 10) / 10 : 0, count: rated.length, recent: rated.slice(0, 20).map((r) => ({ rating: r.rating, feedback: r.feedback, topic: topicOf(r.topic_id).name, at: r.rated_at })) },
    };
  };
  const mins = (hhmm) => { const m = /^(\d{1,2}):(\d{2})$/.exec(String(hhmm)); return m ? Number(m[1]) * 60 + Number(m[2]) : NaN; };
  const inHours = (t, a, b) => { const d = new Date(a + TZ); const day = ((d.getUTCDay() + 6) % 7) + 1; const from = d.getUTCHours() * 60 + d.getUTCMinutes(); const to = from + (b - a) / 60e3;
    return new Date(a + TZ).getUTCDate() === new Date(b - 1 + TZ).getUTCDate() && t.hours.some((w) => w.weekday === day && mins(w.starts) <= from && to <= mins(w.ends)); };
  const text = (v, max) => String(v ?? '').trim().slice(0, max);
  const link = (v) => { const s = String(v ?? '').trim(); return !s || /^https?:\/\/\S+$/.test(s) ? s : null; };

  booking = require('./support-bookings.cjs')({ T, made, student, teachers, topics, sessions, requests, others, session, request, at, json, err, notify, loginOf, studentName, topicOf, sessionOf, taken, when, inHours, text, newId, planner });

  function route(url, req, res, me, body) {
    let m;
    // Students.
    if (url.startsWith('/v1/me/support')) {
      if (me.kind !== 'student') { err(res, 403, 'forbidden', 'students only'); return true; }
      if (me.status === 'registered') { err(res, 403, 'enrolled_only', 'support lessons are for students in groups'); return true; }
      if (url === '/v1/me/support' && req.method === 'GET') { json(res, 200, studentView(me)); return true; }
      if (url === '/v1/me/support/requests' && req.method === 'POST') {
        closeOld();
        const t = teacherOf(Number(body.teacher_id)); const tp = topicOf(Number(body.topic_id));
        if (!t || !t.active) { err(res, 404, 'not_found', 'no such support teacher'); return true; }
        if (!tp) { err(res, 422, 'invalid_support', 'choose one of the topics'); return true; }
        if (!teaches(t, tp.subject)) { err(res, 422, 'invalid_support', "this teacher doesn't give lessons in that subject"); return true; }
        const open = openOf(me.id);
        if (open.some((r) => r.teacher_id === t.id && r.topic_id === tp.id)) { err(res, 409, 'support_requested', "You've asked this teacher for this topic already."); return true; }
        if (open.length >= OPEN_LIMIT) { err(res, 409, 'support_too_many', `You have ${OPEN_LIMIT} requests open already.`); return true; }
        const join = sessions.filter((s) => s.teacher_id === t.id && s.topic_id === tp.id && s.status === 'scheduled' && s.open && Date.parse(s.starts_at) > now() + t.notice_hours * HOUR && taken(s) < s.capacity)
          .sort((a, b) => a.starts_at.localeCompare(b.starts_at)).find((s) => !clash(me.id, Date.parse(s.starts_at), Date.parse(s.ends_at), s.id));
        const r = request(me.id, t.id, tp.id, now(), { note: text(body.note, 500), session_id: join ? join.id : null, status: join ? 'booked' : 'waiting' });
        notify(t.login, join ? { title: `${studentName(me.id)} joined: ${tp.name}`, body: when(Date.parse(join.starts_at)) } : { title: `New support request: ${tp.name}`, body: studentName(me.id) + (r.note ? `: ${r.note}` : '') });
        json(res, 201, requestOut(r)); return true;
      }
      if ((m = /^\/v1\/me\/support\/requests\/([0-9a-f-]+)\/(cancel|rating)$/.exec(url)) && req.method === 'POST') {
        const r = requests.find((x) => x.id === m[1] && x.student_id === me.id);
        if (!r) { err(res, 404, 'not_found', 'no such request'); return true; }
        const s = r.session_id && sessionOf(r.session_id); const t = teacherOf(r.teacher_id); const tp = topicOf(r.topic_id);
        if (m[2] === 'cancel') {
          if (r.status !== 'waiting' && r.status !== 'booked') { err(res, 409, 'support_closed', 'This request is closed.'); return true; }
          if (r.status === 'booked' && now() >= Date.parse(s.starts_at) - t.notice_hours * HOUR) { err(res, 409, 'support_too_late', 'Too late to cancel online: tell your teacher.'); return true; }
          Object.assign(r, { status: 'cancelled', cancelled_by: 'student', cancel_reason: text(body.reason, 300) });
          booking.left([r], 'student', r.cancel_reason);
          notify(t.login, { title: `${studentName(me.id)} cancelled: ${tp.name}`, body: r.cancel_reason || (s ? when(Date.parse(s.starts_at)) : 'The request was taken back.') });
          json(res, 200, requestOut(r)); return true;
        }
        const rating = Number(body.rating);
        if (!Number.isInteger(rating) || rating < 1 || rating > 5) { err(res, 422, 'invalid_support', 'a rating is 1 to 5'); return true; }
        if (r.status !== 'done' || r.rating != null || !s || now() < Date.parse(s.ends_at)) { err(res, 409, 'support_closed', 'Only a lesson you had is rated, once.'); return true; }
        Object.assign(r, { rating, feedback: text(body.feedback, 1000), rated_at: iso(now()) });
        json(res, 200, requestOut(r)); return true;
      }
      return false;
    }
    if (!url.startsWith('/v1/teacher/support')) return false;
    if (me.kind !== 'teacher') { err(res, 403, 'forbidden', 'teachers only'); return true; }
    if (url.startsWith('/v1/teacher/support-bookings')) return booking.route(url, req, res, me, body);
    const t = teacherOf(me.id);
    if (!t || !me.support) { err(res, 403, 'not_support_teacher', 'not a support teacher'); return true; }
    const answer = () => { json(res, 200, planner(t)); return true; };
    if (booking.move(url, req, res, t, body)) return true;
    if (url === '/v1/teacher/support' && req.method === 'GET') return answer();
    if (url === '/v1/teacher/support/profile' && req.method === 'PUT') {
      const l = link(body.meeting_link); if (l == null) { err(res, 422, 'invalid_support', 'the link is an http(s) address'); return true; }
      Object.assign(t, { headline: text(body.headline, 120), bio: text(body.bio, 2000), languages: text(body.languages, 120), room: text(body.room, 80), meeting_link: l });
      return answer();
    }
    if (url === '/v1/teacher/support/hours' && req.method === 'PUT') {
      const hours = Array.isArray(body.hours) ? body.hours : [];
      if (hours.length > 21) { err(res, 422, 'invalid_support', '21 windows at most'); return true; }
      for (const w of hours) {
        const a = mins(w.starts); const b = w.ends === '24:00' ? 1440 : mins(w.ends);
        if (!(w.weekday >= 1 && w.weekday <= 7) || !(a >= 0) || !(b <= 1440) || b - a < 30) { err(res, 422, 'invalid_support', 'a window is a day and two times like 15:00, 30 minutes at least'); return true; }
        if (hours.some((x) => x !== w && x.weekday === w.weekday && mins(x.starts) < b && (x.ends === '24:00' ? 1440 : mins(x.ends)) > a)) { err(res, 422, 'invalid_support', `two windows on ${['', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'][w.weekday]} overlap`); return true; }
      }
      t.hours = hours.map((w) => ({ weekday: w.weekday, starts: w.starts, ends: w.ends }));
      return answer();
    }
    if (url === '/v1/teacher/support/sessions' && req.method === 'POST') {
      closeOld();
      const tp = topicOf(Number(body.topic_id));
      if (!tp || !teaches(t, tp.subject)) { err(res, 422, 'invalid_support', 'choose one of your topics'); return true; }
      const minutes = Number(body.minutes) || tp.minutes; const capacity = Number(body.capacity) || tp.capacity;
      if (minutes < 15 || minutes > 180) { err(res, 422, 'invalid_support', 'a session is 15 to 180 minutes'); return true; }
      if (capacity < 1 || capacity > 50) { err(res, 422, 'invalid_support', 'a session has 1 to 50 seats'); return true; }
      const l = link(body.meeting_link); if (l == null) { err(res, 422, 'invalid_support', 'the link is an http(s) address'); return true; }
      const a = Math.floor(Date.parse(body.starts_at) / 60e3) * 60e3; const b = a + minutes * 60e3;
      if (!(a > now()) || a > now() + PLAN_AHEAD) { err(res, 422, 'invalid_support', 'a session starts in the next 60 days'); return true; }
      if (!inHours(t, a, b)) { err(res, 422, 'invalid_support', 'that time is outside your weekly hours: add it to your hours first'); return true; }
      if (sessions.some((s) => s.teacher_id === t.id && s.status === 'scheduled' && Date.parse(s.starts_at) < b && Date.parse(s.ends_at) > a)) { err(res, 409, 'support_clash', 'You have another session at that time.'); return true; }
      const s = session(t.id, tp.id, a, minutes, { capacity, room: text(body.room, 80) || t.room, meeting_link: l || t.meeting_link, note: text(body.note, 1000), open: !!body.open });
      let joined = 0; let clashed = 0;
      for (const r of requests.filter((x) => x.teacher_id === t.id && x.topic_id === tp.id && x.status === 'waiting').sort((x, y) => x.created_at.localeCompare(y.created_at))) {
        if (joined >= capacity) break;
        if (clash(r.student_id, a, b, s.id)) { clashed++; continue; }
        Object.assign(r, { session_id: s.id, status: 'booked' }); joined++;
        notify(loginOf(r.student_id), { title: `Support lesson booked: ${tp.name}`, body: `${when(a)} with ${t.name}${s.room ? `, Room ${s.room}` : s.meeting_link ? ', online' : ''}` });
      }
      json(res, 201, { planner: planner(t), session: s.id, joined, clashed }); return true;
    }
    if ((m = /^\/v1\/teacher\/support\/sessions\/([0-9a-f-]+)(\/done|\/cancel)?$/.exec(url))) {
      const s = sessions.find((x) => x.id === m[1] && x.teacher_id === t.id);
      if (!s) { err(res, 404, 'not_found', 'no such session'); return true; }
      const tp = topicOf(s.topic_id);
      if (!m[2] && req.method === 'PUT') {
        if (s.status !== 'scheduled' || now() >= Date.parse(s.ends_at)) { err(res, 409, 'support_closed', 'This session is over or cancelled.'); return true; }
        const capacity = Number(body.capacity);
        if (!(capacity >= 1 && capacity <= 50)) { err(res, 422, 'invalid_support', 'a session has 1 to 50 seats'); return true; }
        if (capacity < taken(s)) { err(res, 422, 'invalid_support', `${taken(s)} students are in it already`); return true; }
        const l = link(body.meeting_link); if (l == null) { err(res, 422, 'invalid_support', 'the link is an http(s) address'); return true; }
        const changed = s.room !== text(body.room, 80) || s.meeting_link !== l || s.note !== text(body.note, 1000);
        Object.assign(s, { capacity, room: text(body.room, 80), meeting_link: l, note: text(body.note, 1000), open: !!body.open });
        if (changed) for (const r of requests.filter((x) => x.session_id === s.id && x.status === 'booked')) notify(loginOf(r.student_id), { title: `Support lesson changed: ${tp.name}`, body: when(Date.parse(s.starts_at)) + (s.note ? `. ${s.note}` : '') });
        return answer();
      }
      if (m[2] === '/done' && req.method === 'POST') {
        if (s.status !== 'scheduled' || now() < Date.parse(s.starts_at)) { err(res, 409, 'support_closed', 'A session is closed once it has started.'); return true; }
        s.status = 'done';
        for (const r of requests) if (r.session_id === s.id && r.status === 'booked') r.status = 'done';
        return answer();
      }
      if (m[2] === '/cancel' && req.method === 'POST') {
        if (s.status !== 'scheduled') { err(res, 409, 'support_closed', 'This session is over or cancelled already.'); return true; }
        const reason = text(body.reason, 300);
        Object.assign(s, { status: 'cancelled', cancel_reason: reason });
        // Those a teacher booked don't wait: their teacher is told and chooses another time.
        const booked = requests.filter((x) => x.session_id === s.id && x.status === 'booked' && x.booking_id);
        for (const r of booked) { Object.assign(r, { status: 'cancelled', cancelled_by: 'teacher', cancel_reason: reason }); notify(loginOf(r.student_id), { title: `Support lesson cancelled: ${tp.name}`, body: `${reason} Your teacher can choose another time.` }); }
        booking.left(booked, 'support_teacher', reason);
        for (const r of requests.filter((x) => x.session_id === s.id && x.status === 'booked')) {
          const again = requests.some((x) => x !== r && x.student_id === r.student_id && x.teacher_id === r.teacher_id && x.topic_id === r.topic_id && x.status === 'waiting');
          if (again) Object.assign(r, { status: 'cancelled', cancelled_by: 'teacher', cancel_reason: reason }); else Object.assign(r, { status: 'waiting', session_id: null });
          notify(loginOf(r.student_id), { title: `Support lesson cancelled: ${tp.name}`, body: `${when(Date.parse(s.starts_at))} is cancelled.${again ? '' : ' Your request waits for a new time.'}${reason ? ` ${reason}` : ''}` });
        }
        return answer();
      }
      return false;
    }
    if ((m = /^\/v1\/teacher\/support\/requests\/([0-9a-f-]+)\/(cancel|missed)$/.exec(url))) {
      const r = requests.find((x) => x.id === m[1] && x.teacher_id === t.id);
      if (!r) { err(res, 404, 'not_found', 'no such request'); return true; }
      const s = r.session_id && sessionOf(r.session_id);
      if (m[2] === 'cancel' && req.method === 'POST') {
        if (r.status !== 'waiting' && (r.status !== 'booked' || s.status !== 'scheduled')) { err(res, 409, 'support_closed', "This request can't be cancelled any more."); return true; }
        const reason = text(body.reason, 300);
        Object.assign(r, { status: 'cancelled', cancelled_by: 'teacher', cancel_reason: reason });
        booking.left([r], 'support_teacher', reason);
        notify(loginOf(r.student_id), { title: `Support request cancelled: ${topicOf(r.topic_id).name}`, body: reason ? `${t.name}: ${reason}` : `${t.name} cancelled it.` });
        return answer();
      }
      if (m[2] === 'missed' && req.method === 'PUT') {
        if (!s || now() < Date.parse(s.starts_at) || now() > Date.parse(s.ends_at) + MISSED_WITHIN || s.status === 'cancelled') { err(res, 409, 'support_closed', 'A student is marked as not come from the start of the lesson until a week after.'); return true; }
        if (body.missed && (r.status === 'booked' || r.status === 'done')) r.status = 'missed';
        else if (!body.missed && r.status === 'missed') r.status = s.status === 'done' ? 'done' : 'booked';
        return answer();
      }
    }
    return false;
  }
  /** The sync joined a support teacher with their HolliHop card: everything of theirs goes on under the new id. */
  route.joined = (from, to) => {
    for (const t of teachers) if (t.id === from) t.id = to;
    for (const x of [...sessions, ...requests]) if (x.teacher_id === from) x.teacher_id = to;
  };
  return route;
};
