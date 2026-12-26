// Teachers book support lessons for their own students (spec 36.7), for the
// mock; support.cjs has the lessons and requests they share. demo.teacher's
// attached support teacher is demo.support (Malika), with a lesson booked, one
// that a student's own lesson now lies over, one over an extra lesson a student
// may have, one Malika cancelled and 24 weeks of past ones. Sarvar booked one for demo.student.
// `POST /v1/mock/switch` {"MOCK_BOOKING": "old" | "none" | "full"}: an API
// from before all this, a teacher without a support teacher, no free time;
// {"MOCK_TAKEN": "1"}: somebody takes the next time asked for just before.
// Made-up people and words; the shapes are the API's (internal/support).

const TZ = 5 * 3600e3;
const DAY = 86400e3;
const HOUR = 3600e3;
const MIN = 60e3;
const iso = (t) => new Date(t).toISOString();
const over = (a, b) => Date.parse(a.starts_at) < Date.parse(b.ends_at) && Date.parse(a.ends_at) > Date.parse(b.starts_at);

module.exports = function bookings(x) {
  const { T, made, student, teachers, topics, sessions, requests, others, session, request, at, json, err, notify, loginOf, studentName, topicOf, sessionOf, taken, when, inHours, text, newId, planner } = x;
  const mode = () => process.env.MOCK_BOOKING || 'on';
  const now = () => Date.now();
  const list = [];
  const malika = teachers.find((t) => t.id === made.id);
  const sarvar = { id: 81, name: 'Sarvar Karimov' };
  const nodira = { id: T.id, name: `${T.first_name} ${T.last_name}` };
  /** The n-th coming day that isn't a Sunday, at hh:mm. */
  const workday = (n, hh, mm) => { let d = 0; for (let left = n; left > 0; ) { d++; if (new Date(at(d, 12) + TZ).getUTCDay() !== 0) left--; } return at(d, hh, mm); };

  // What the students have besides: [weekday 1-7, from, to, name], and one lesson moved in HolliHop.
  const english = [[1, 14, 15.5, 'Pre-SAT English'], [3, 14, 15.5, 'Pre-SAT English'], [5, 14, 15.5, 'Pre-SAT English']];
  const week = { 2001: [...english, [2, 12, 13, 'One-to-one English']], 2002: [...english, [2, 9, 10.5, 'SAT Math'], [4, 9, 10.5, 'SAT Math']], 2003: english, 2004: [...english, [2, 16, 17.5, 'Foundation Math'], [4, 16, 17.5, 'Foundation Math'], [6, 9, 10.5, 'Foundation Math']], 2005: english };
  const moved = { student: 2004, starts_at: iso(workday(4, 15)), ends_at: iso(workday(4, 16, 30)), name: 'SAT Math' };
  // Extra lessons of their groups on days that aren't theirs: they may have them (`sure` false).
  const extra = [{ students: [2001, 2005], starts_at: iso(workday(2, 10)), ends_at: iso(workday(2, 11, 30)), name: 'Foundation Math' }, { students: [2003], starts_at: iso(workday(6, 16)), ends_at: iso(workday(6, 17)), name: 'Pre-SAT English' }];
  const lessonsOf = (id) => {
    const out = moved.student === id ? [{ kind: 'lesson', name: moved.name, starts_at: moved.starts_at, ends_at: moved.ends_at, sure: true }] : [];
    for (const e of extra) if (e.students.includes(id)) out.push({ kind: 'lesson', name: e.name, starts_at: e.starts_at, ends_at: e.ends_at, sure: false });
    for (let d = 0; d <= 14; d++) { const wd = ((new Date(at(d, 12) + TZ).getUTCDay() + 6) % 7) + 1; for (const [w, a, b, name] of week[id] || []) if (w === wd) out.push({ kind: 'lesson', name, starts_at: iso(at(d, 0, a * 60)), ends_at: iso(at(d, 0, b * 60)), sure: true }); }
    return out;
  };
  const busyOf = (id, but) => [...lessonsOf(id), ...requests.filter((r) => r.student_id === id && r.status === 'booked' && r.session_id !== but).map((r) => sessionOf(r.session_id)).filter((s) => s.status === 'scheduled').map((s) => ({ kind: 'support', name: topicOf(s.topic_id).name, starts_at: s.starts_at, ends_at: s.ends_at, sure: true }))].sort((a, b) => a.starts_at.localeCompare(b.starts_at));

  // Bookings ------------------------------------------------------------------
  const add = (teacher, s, ids, extra = {}) => {
    const b = { id: newId(), key: null, teacher, session_id: s.id, note: '', only_mine: false, cancelled_by: null, cancel_reason: '', created_at: iso(now() - DAY), ...extra };
    list.push(b);
    for (const id of ids) request(id, s.teacher_id, s.topic_id, now() - DAY, { session_id: s.id, status: s.status === 'done' ? 'done' : 'booked', booking_id: b.id, booked_by: teacher });
    return b;
  };
  const mine = (b) => requests.filter((r) => r.booking_id === b.id);
  const cancelOne = (r, who, reason) => Object.assign(r, { status: 'cancelled', cancelled_by: who === 'student' ? 'student' : who === 'office' ? 'admin' : 'teacher', cancelled_by_who: who, cancel_reason: reason });
  add(nodira, session(made.id, 1, workday(3, 11), 60, { booked: true, note: 'Bring your last test.' }), [2002, 2003], { note: 'Both lose the minus sign when they expand brackets' });
  const sP = session(made.id, 2, workday(4, 15, 30), 60, { booked: true });
  add(nodira, sP, [2004], { note: 'Vertex form, from the beginning' });
  const bC = add(nodira, session(made.id, 3, workday(5, 12), 60, { booked: true, status: 'cancelled', cancel_reason: 'I’m at a training that day.' }), [2005], { cancelled_by: 'support_teacher', cancel_reason: 'I’m at a training that day.' });
  for (const r of mine(bC)) cancelOne(r, 'support_teacher', bC.cancel_reason);
  const bH = add(nodira, session(made.id, 1, at(-3, 11), 60, { booked: true, status: 'done' }), [2001, 2002, 2003], { note: 'Word problems' });
  cancelOne(mine(bH)[0], 'student', 'I’m ill, sorry'); mine(bH)[2].status = 'missed';
  add(sarvar, session(made.id, 4, workday(3, 14), 60, { booked: true, note: 'Bring a ruler.' }), [student.id], { note: 'For Malika only: she guesses angles' });

  add(nodira, session(made.id, 5, workday(6, 16), 60, { booked: true }), [2003], { note: 'Go through the last mock with him' });
  for (let w = 1; w <= 24; w++) add(nodira, session(made.id, 1 + (w % 7), at(-3 - 7 * w, 12), 60, { booked: true, status: 'done' }), [2001 + (w % 5)]);

  const topicRef = (id) => { const t = topicOf(id); return { id: t.id, subject: t.subject, name: t.name }; };
  const teacherOf = (s) => teachers.find((t) => t.id === s.teacher_id);
  const problemOf = (b) => {
    const s = sessionOf(b.session_id);
    if (b.cancelled_by || s.status !== 'scheduled' || Date.parse(s.starts_at) <= now()) return null;
    const hit = mine(b).filter((r) => r.status === 'booked').map((r) => ({ id: r.student_id, name: studentName(r.student_id), l: lessonsOf(r.student_id).filter((l) => over(l, s)).sort((a, b) => Number(b.sure) - Number(a.sure))[0] })).filter((r) => r.l);
    const sure = hit.every((h) => h.l.sure);
    if (hit.length) return { code: 'lesson', message: `${hit.map((h) => h.name).join(' and ')} ${!sure ? 'may have' : hit.length > 1 ? 'have' : 'has'} ${hit[0].l.name} then.`, sure, students: hit.map(({ id, name }) => ({ id, name })) };
    if (!inHours(teacherOf(s), Date.parse(s.starts_at), Date.parse(s.ends_at))) return { code: 'hours', message: `${teacherOf(s).name} doesn’t work at that time any more.`, sure: true, students: [] };
    return null;
  };
  const out = (b) => {
    const s = sessionOf(b.session_id); const t = teacherOf(s);
    const started = Date.parse(s.starts_at) <= now();
    const status = b.cancelled_by ? 'cancelled' : s.status === 'done' || Date.parse(s.ends_at) <= now() ? 'held' : 'booked';
    return { id: b.id, status, session_id: s.id, starts_at: s.starts_at, ends_at: s.ends_at, topic: topicRef(s.topic_id), support_teacher: { id: t.id, name: t.name }, room: s.room, meeting_link: s.meeting_link, note: b.note, session_note: s.note, only_mine: b.only_mine,
      students: mine(b).map((r) => ({ id: r.student_id, name: studentName(r.student_id), status: r.status, cancelled_by: r.cancelled_by_who || null, cancel_reason: r.cancel_reason })),
      others: requests.filter((r) => r.session_id === s.id && r.booking_id !== b.id && r.status !== 'cancelled').length,
      can_change: !started && (status === 'booked' || ['support_teacher', 'office'].includes(b.cancelled_by)), can_cancel: !started && status === 'booked', problem: problemOf(b), cancelled_by: b.cancelled_by, cancel_reason: b.cancel_reason, created_at: b.created_at };
  };

  // Free times ----------------------------------------------------------------
  const free = (t, minutes, but) => {
    if (mode() === 'full') return [];
    const res = [];
    for (let d = 0; d <= 14; d++) for (let m = 0; m < 1440; m += 30) {
      const a = at(d, 0, m); const b = a + minutes * MIN;
      if (a <= now() + t.notice_hours * HOUR || a > now() + 14 * DAY || !inHours(t, a, b)) continue;
      const slot = { starts_at: iso(a), ends_at: iso(b) };
      if (!sessions.some((s) => s.id !== but && s.teacher_id === t.id && s.status === 'scheduled' && over(s, slot))) res.push(slot);
    }
    return res;
  };
  const people = (ids, chosen, but) => ids.map((id) => ({ id, name: studentName(id), photo_url: null, chosen: chosen.includes(id), busy: busyOf(id, but) }));
  const judged = (slot, listed, chosen) => { const has = (sure) => listed.filter((p) => p.busy.some((l) => l.sure === sure && over(l, slot))).map((p) => p.id); const busy = has(true); const maybe = has(false).filter((id) => !busy.includes(id)); const all = [...busy, ...maybe]; return { ...slot, suits: chosen.length ? !all.some((id) => chosen.includes(id)) : !all.length, busy, maybe }; };
  const best = (slots) => slots.sort((a, b) => Number(b.suits) - Number(a.suits) || a.busy.length - b.busy.length || a.starts_at.localeCompare(b.starts_at));
  const nearest = (t, minutes, ids, start, but) => { const l = people(ids, ids, but); return free(t, minutes, but).map((s) => judged(s, l, ids)).filter((s) => s.suits).sort((a, b) => Math.abs(Date.parse(a.starts_at) - start) - Math.abs(Date.parse(b.starts_at) - start)).slice(0, 3); };
  const refuse = (res, code, message, extra) => json(res, 409, { error: { code, message, request_id: 'mock', ...extra } });
  /** The first thing against these students at this time of the teacher; answers, and true when there was one. */
  const against = (res, t, ids, a, minutes, but, own) => {
    if (process.env.MOCK_TAKEN === '1') { process.env.MOCK_TAKEN = ''; session(t.id, topics[0].id, a, minutes, { open: false, capacity: 1 }); }
    const slot = { starts_at: iso(a), ends_at: iso(a + minutes * MIN) };
    if (a > now() + 14 * DAY) { err(res, 422, 'invalid_support', 'a lesson is booked 14 days ahead at most'); return true; }
    if (a <= now() + t.notice_hours * HOUR && !own) { err(res, 422, 'invalid_support', `choose a time at least ${t.notice_hours} hours from now`); return true; }
    if (!free(t, minutes, but).some((s) => s.starts_at === slot.starts_at)) { refuse(res, 'support_slot_taken', 'That time isn’t free any more.', { nearest: nearest(t, minutes, ids, a, but) }); return true; }
    const clashes = people(ids, ids, but).map((p) => ({ student: { id: p.id, name: p.name }, busy: p.busy.find((l) => l.sure && over(l, slot)) })).filter((c) => c.busy);
    if (clashes.length) { refuse(res, 'support_students_busy', 'A student has something else then.', { clashes, nearest: nearest(t, minutes, ids, a, but) }); return true; }
    return false;
  };
  const tell = (ids, title, body) => ids.forEach((id) => notify(loginOf(id), { title, body }));
  const ownStudents = Object.keys(others).map(Number);
  let lastTopic = null;
  const topicFrom = (body, t) => {
    if (body.topic_id) { const tp = topicOf(Number(body.topic_id)); return tp && (t.subjects.length === 0 || t.subjects.includes(tp.subject)) ? tp : null; }
    const name = String(body.topic_text || '').trim(); if (name.length < 3 || name.length > 80) return null;
    const subject = body.subject || t.subjects[0]; if (!subject) return null;
    let tp = topics.find((y) => y.written && y.subject === subject && y.name === name);
    if (!tp) topics.push((tp = { id: 1000 + topics.length, subject, name, description: '', minutes: 60, capacity: 20, written: true }));
    return tp;
  };

  function route(url, req, res, me, body) {
    if (mode() === 'old') return false;
    let m;
    const none = mode() === 'none' || me.id !== T.id;
    const t = malika;
    const withWhom = { support_teacher: none ? null : { id: t.id, name: t.name, photo_url: null, headline: t.headline, subjects: t.subjects, languages: t.languages, room: t.room, online: !!t.meeting_link, notice_hours: t.notice_hours }, why_not: none ? 'no_support_teacher' : null, message: none ? 'You don’t have a support teacher yet. Please ask the office.' : null };
    const q = new URL(req.url, 'http://x').searchParams;
    const all = () => list.filter((b) => b.teacher.id === me.id).map(out);
    if (url === '/v1/teacher/support-bookings' && req.method === 'GET') {
      const v = all(); const now_ = iso(now());
      const coming = v.filter((b) => b.status === 'booked' || (b.can_change && b.starts_at > now_)).sort((a, b) => a.starts_at.localeCompare(b.starts_at));
      const past = v.filter((b) => !coming.includes(b)).sort((a, b) => b.starts_at.localeCompare(a.starts_at)); const from = Number(q.get('offset')) || 0;
      json(res, 200, { ...withWhom, coming, past: past.slice(from, from + (Number(q.get('limit')) || 20)), past_total: past.length }); return true;
    }
    if (url === '/v1/teacher/support-bookings/options' && req.method === 'GET') {
      const b = q.get('booking_id') && list.find((y) => y.id === q.get('booking_id') && y.teacher.id === me.id);
      if (q.get('booking_id') && !b) { err(res, 404, 'not_found', 'no such booking'); return true; }
      const s = b && sessionOf(b.session_id); const but = b && !b.cancelled_by ? s.id : null;
      const asked = (q.get('students') || '').split(',').filter(Boolean).map(Number);
      const chosen = asked.length ? asked : b ? mine(b).filter((r) => r.status === 'booked' || b.cancelled_by).map((r) => r.student_id) : [];
      if (chosen.some((id) => !ownStudents.includes(id))) { err(res, 422, 'invalid_support', 'you can book for the students of your own groups'); return true; }
      const group = Number(q.get('group_id'));
      const ids = [...new Set([...(group ? (group === 504 ? [2001] : ownStudents) : []), ...chosen])];
      const topic = topicOf(Number(q.get('topic_id')) || (s && s.topic_id) || lastTopic) || null;
      const minutes = q.get('own_words') === 'true' ? 60 : s && !q.get('topic_id') ? (Date.parse(s.ends_at) - Date.parse(s.starts_at)) / MIN : topic ? topic.minutes : 60;
      const listed = none ? [] : people(ids, chosen, but);
      const slots = none ? [] : best(free(t, minutes, but).map((y) => judged(y, listed, chosen)));
      const recent = [...new Set(list.filter((y) => y.teacher.id === me.id).sort((y, z) => z.created_at.localeCompare(y.created_at)).map((y) => sessionOf(y.session_id).topic_id))].slice(0, 3).map(topicOf);
      const why = none ? {} : slots.length === 0 ? { why_not: 'no_free_time', message: `${t.name} has no free time in the next 14 days.` } : {};
      json(res, 200, { ...withWhom, ...why, subject: 'math', topics: topics.filter((y) => !y.written && t.subjects.includes(y.subject)), recent, topic: topic ? topic.id : null, minutes, own_words_minutes: 60, until: new Date(now() + 14 * DAY + TZ).toISOString().slice(0, 10), students: listed, slots,
        join: none ? [] : sessions.filter((y) => y.teacher_id === t.id && y.id !== but && y.status === 'scheduled' && y.open && Date.parse(y.starts_at) > now() + t.notice_hours * HOUR && taken(y) < y.capacity).map((y) => ({ session_id: y.id, topic: topicRef(y.topic_id), room: y.room, places: y.capacity - taken(y), taken: taken(y), same_topic: !!topic && topic.id === y.topic_id, ...judged({ starts_at: y.starts_at, ends_at: y.ends_at }, listed, chosen) })).sort((a, y) => Number(y.same_topic) - Number(a.same_topic)) }); return true;
    }
    if (url === '/v1/teacher/support-bookings' && req.method === 'POST') {
      const again = list.find((b) => b.key && b.key === body.key);
      if (again) { json(res, 200, out(again)); return true; }
      if (none) { refuse(res, 'no_support_teacher', withWhom.message); return true; }
      const ids = [...new Set((body.student_ids || []).map(Number))];
      if (!ids.length || ids.some((id) => !ownStudents.includes(id))) { err(res, 422, 'invalid_support', 'you can book for the students of your own groups'); return true; }
      let s;
      if (body.session_id) {
        s = sessionOf(body.session_id); if (!s) { err(res, 404, 'not_found', 'no such lesson'); return true; }
        if (s.capacity - taken(s) < ids.length) { refuse(res, 'support_full', 'There aren’t enough places.', { places: s.capacity - taken(s) }); return true; }
      } else {
        const tp = topicFrom(body, t); if (!tp) { err(res, 422, 'invalid_support', 'choose a topic, or write it in 3 to 80 characters'); return true; }
        const a = Date.parse(body.starts_at); if (against(res, t, ids, a, tp.minutes, null)) return true;
        s = session(t.id, tp.id, a, tp.minutes, { open: !body.only_mine, booked: true });
      }
      lastTopic = s.topic_id;
      const b = add({ id: me.id, name: `${me.first_name} ${me.last_name}` }, s, ids, { key: body.key, note: text(body.note, 500), only_mine: !!body.only_mine, created_at: iso(now()) });
      tell(ids, `Support lesson booked: ${topicOf(s.topic_id).name}`, `${when(Date.parse(s.starts_at))} with ${t.name}, Room ${s.room}. Booked by ${b.teacher.name}.`);
      notify(t.login, { title: `Booked by ${b.teacher.name}: ${topicOf(s.topic_id).name}`, body: `${when(Date.parse(s.starts_at))}: ${ids.map(studentName).join(', ')}` });
      json(res, 201, out(b)); return true;
    }
    if ((m = /^\/v1\/teacher\/support-bookings\/([0-9a-f-]+)(\/cancel)?$/.exec(url))) {
      const b = list.find((y) => y.id === m[1] && y.teacher.id === me.id);
      if (!b) { err(res, 404, 'not_found', 'no such booking'); return true; }
      if (!m[2] && req.method === 'GET') { json(res, 200, out(b)); return true; }
      const s = sessionOf(b.session_id); const v = out(b); const tp = topicOf(s.topic_id);
      if (m[2] && req.method === 'POST') {
        const reason = text(body.reason, 300);
        if (!reason) { err(res, 422, 'invalid_support', 'say why: your students and the support teacher read it'); return true; }
        if (!v.can_cancel) { refuse(res, 'support_closed', 'It has begun, or is cancelled already.'); return true; }
        const ids = mine(b).filter((r) => r.status === 'booked').map((r) => { cancelOne(r, 'teacher', reason); return r.student_id; });
        Object.assign(b, { cancelled_by: 'teacher', cancel_reason: reason });
        if (!v.others && s.booked) Object.assign(s, { status: 'cancelled', cancel_reason: reason });
        tell(ids, `Support lesson cancelled: ${tp.name}`, reason); notify(t.login, { title: `Booking cancelled: ${tp.name}`, body: `${b.teacher.name}: ${reason}` });
        json(res, 200, out(b)); return true;
      }
      if (!m[2] && req.method === 'PUT') {
        if (!v.can_change) { refuse(res, 'support_closed', 'It has begun, or is cancelled.'); return true; }
        const had = mine(b).filter((r) => r.status === 'booked' || v.status === 'cancelled').map((r) => r.student_id);
        const ids = body.student_ids ? [...new Set(body.student_ids.map(Number))] : had;
        if (!ids.length || ids.some((id) => !ownStudents.includes(id))) { err(res, 422, 'invalid_support', 'you can book for the students of your own groups'); return true; }
        const topic = body.topic_id || body.topic_text ? topicFrom(body, t) : tp; if (!topic) { err(res, 422, 'invalid_support', 'choose a topic, or write it in 3 to 80 characters'); return true; }
        if (body.only_mine !== undefined && body.only_mine && !body.starts_at && (v.others || !s.booked)) { err(res, 422, 'invalid_support', 'other students are in this lesson too: choose another time for a lesson of your own'); return true; }
        const moves = body.session_id || body.starts_at || topic.id !== tp.id;
        if (body.only_mine !== undefined && !body.session_id) { b.only_mine = !!body.only_mine; if (s.booked && !v.others) s.open = !b.only_mine; }
        let to = s;
        if (body.session_id) { to = sessionOf(body.session_id); if (to.capacity - taken(to) < ids.length) { refuse(res, 'support_full', 'There aren’t enough places.', { places: to.capacity - taken(to) }); return true; } }
        else if (moves) {
          const a = Date.parse(body.starts_at || s.starts_at); if (against(res, t, ids, a, topic.minutes, v.status === 'cancelled' ? null : s.id, !body.starts_at)) return true;
          if (v.status === 'booked' && !v.others && s.booked) Object.assign(s, { starts_at: iso(a), ends_at: iso(a + topic.minutes * MIN), topic_id: topic.id }); else to = session(t.id, topic.id, a, topic.minutes, { open: !b.only_mine, booked: true });
        }
        for (const r of mine(b)) if (r.status === 'booked' && !ids.includes(r.student_id)) { cancelOne(r, 'teacher', text(body.reason, 300)); tell([r.student_id], `Support lesson cancelled: ${tp.name}`, r.cancel_reason); }
        for (const id of ids) { const r = mine(b).find((y) => y.student_id === id); if (r) Object.assign(r, { status: 'booked', cancelled_by: null, cancelled_by_who: null, cancel_reason: '', session_id: to.id, topic_id: to.topic_id }); else request(id, t.id, to.topic_id, now(), { session_id: to.id, status: 'booked', booking_id: b.id, booked_by: b.teacher }); }
        if (to !== s && s.booked && s.status === 'scheduled' && !requests.some((r) => r.session_id === s.id && r.status === 'booked')) s.status = 'cancelled';
        Object.assign(b, { session_id: to.id, cancelled_by: null, cancel_reason: '', ...(body.note !== undefined ? { note: text(body.note, 500) } : {}) });
        if (moves) { tell(ids, `Support lesson moved: ${topicOf(to.topic_id).name}`, when(Date.parse(to.starts_at))); notify(t.login, { title: `Booking moved: ${topicOf(to.topic_id).name}`, body: when(Date.parse(to.starts_at)) }); }
        json(res, 200, out(b)); return true;
      }
    }
    return false;
  }

  /** The support teacher moves a whole lesson. */
  function move(url, req, res, t, body) {
    const m = mode() !== 'old' && /^\/v1\/teacher\/support\/sessions\/([0-9a-f-]+)\/(slots|move)$/.exec(url);
    if (!m) return false;
    const s = sessions.find((y) => y.id === m[1] && y.teacher_id === t.id);
    if (!s) { err(res, 404, 'not_found', 'no such session'); return true; }
    if (s.status !== 'scheduled' || Date.parse(s.starts_at) <= now()) { refuse(res, 'support_closed', 'It has begun, or is cancelled.'); return true; }
    const ids = requests.filter((r) => r.session_id === s.id && r.status === 'booked').map((r) => r.student_id);
    const minutes = (Date.parse(s.ends_at) - Date.parse(s.starts_at)) / MIN;
    if (m[2] === 'slots') { const l = people(ids, ids, s.id); json(res, 200, { minutes, until: new Date(now() + 14 * DAY + TZ).toISOString().slice(0, 10), students: l, slots: best(free(t, minutes, s.id).map((y) => judged(y, l, ids))) }); return true; }
    const a = Date.parse(body.starts_at); if (against(res, t, ids, a, minutes, s.id)) return true;
    Object.assign(s, { starts_at: iso(a), ends_at: iso(a + minutes * MIN) });
    tell(ids, `Support lesson moved: ${topicOf(s.topic_id).name}`, when(a));
    for (const b of list) if (b.session_id === s.id && b.teacher.id === T.id) notify('demo.teacher', { title: `Support lesson moved: ${topicOf(s.topic_id).name}`, body: when(a), link: `/support-bookings/${b.id}` });
    json(res, 200, planner(t)); return true;
  }

  /** The support teacher (or a student) let go of requests: bookings left without a student end, and their teacher hears it. */
  function left(rs, who, reason) {
    for (const r of rs) {
      const b = r.booking_id && list.find((y) => y.id === r.booking_id); if (!b) continue;
      r.cancelled_by_who = who;
      const s = sessionOf(b.session_id); const name = topicOf(s.topic_id).name; const last = !mine(b).some((y) => y.status === 'booked');
      if (last && !b.cancelled_by) { Object.assign(b, { cancelled_by: who, cancel_reason: reason }); if (who === 'student' && s.booked && !requests.some((y) => y.session_id === s.id && y.status === 'booked')) Object.assign(s, { status: 'cancelled', cancel_reason: '' }); }
      if (b.teacher.id === T.id && (last || who === 'student')) notify('demo.teacher', { title: who === 'student' ? `${studentName(r.student_id)} can’t come: ${name}` : `Support lesson cancelled: ${name}`, body: reason || when(Date.parse(s.starts_at)), link: `/support-bookings/${b.id}` });
    }
  }
  return { route, move, left, on: () => mode() !== 'old',
    inSession: (s) => (mode() === 'old' ? {} : { bookings: list.filter((b) => b.session_id === s.id && (!b.cancelled_by || s.status === 'cancelled')).map((b) => ({ id: b.id, teacher: b.teacher, note: b.note, problem: problemOf(b) })) }),
    inRequest: (r) => (mode() === 'old' ? {} : { booked_by: r.booked_by || null, cancelled_by_who: r.status === 'cancelled' ? r.cancelled_by_who || ({ admin: 'office', teacher: 'support_teacher' }[r.cancelled_by] ?? r.cancelled_by) : null }),
    /** The support teacher of demo.student's Sarvar. */
    yours: (t) => (mode() === 'old' ? {} : { yours: t === malika, yours_with: t === malika ? [sarvar] : [] }) };
};
