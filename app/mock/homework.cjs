// The homework checks (spec 43.3) for the mock: on a lesson day the support
// teacher marks each student's homework done or not done in the phone app.
// The web only reads them: a student's own marks, a group's for its teachers.
// Made-up names and marks for the demo's two groups. A group's checks have
// `attendance` here, ahead of the API, which gives it to the support teacher
// only (none with MOCK_HOMEWORK=first). The marking calls aren't here (the
// phone app has them); MOCK_HOMEWORK=off answers 404 to all of it, as the API
// from before it does.

const DAY = 86400e3;
const TZ = 5 * 3600e3;
const WEEKDAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];

module.exports = function homework({ people, roster, json, err }) {
  const marker = { id: 84, name: 'Kamola Saidova' };
  const other = { id: 81, name: 'Sarvar Karimov' };
  const groups = () => people['demo.teacher'].groups.filter((g) => g.id === 501 || g.id === 502);
  const personOut = ([client_id, first_name, last_name]) => ({ client_id, first_name, last_name });

  /** A group's checks: its last lesson days, today's too when it has one. */
  function checksOf(g) {
    const slot = g.schedule[0];
    const days = [];
    for (let k = 0; k < 21 && days.length < 5; k++) {
      const t = new Date(Date.now() + TZ - k * DAY);
      if (slot.weekdays.includes(WEEKDAYS[t.getUTCDay()])) days.push(t.toISOString().slice(0, 10));
    }
    const demo = people['demo.student'];
    const students = [...roster.map(personOut), { client_id: demo.id, first_name: demo.first_name, last_name: demo.last_name }].sort((a, b) => a.last_name.localeCompare(b.last_name));
    return days.map((day, i) => {
      // The newest is still open (half marked), one was left unfinished; the rest are finished.
      const status = i === 0 ? 'open' : i === 3 ? 'closed' : 'finished';
      const at = (hhmm, plus = 0) => new Date(Date.parse(`${day}T${hhmm}:00+05:00`) + plus * 60e3).toISOString();
      const list = students.map((s, k) => {
        const absent = i > 0 && k === 5; // needs no mark
        const marked = !absent && (status === 'finished' || k < 3);
        const by = i === 2 && k > 3 ? other : marker;
        return { ...s, mark: marked ? { done: (k + i) % 4 !== 1, by, marked_at: at(slot.begin_time, 5 + k) } : null, ...(process.env.MOCK_HOMEWORK === 'first' ? {} : { attendance: absent ? 'absent' : k === 4 ? 'late' : 'present' }) };
      });
      const n = list.filter((s) => s.mark).length;
      return {
        id: `c${g.id}0000-0000-4000-8000-${day.replace(/-/g, '').padStart(12, '0')}`, group: { id: g.id, name: g.name, office: g.office }, day,
        starts_at: at(slot.begin_time), ends_at: at(slot.end_time), opens_at: at(slot.begin_time, -15), status,
        covers_from: days[i + 1] ?? null, finished_at: status === 'finished' ? at(slot.begin_time, 25) : null,
        marked: n, not_done: list.filter((s) => s.mark && !s.mark.done).length, can_mark_now: false, support_teacher: marker, students: list,
      };
    });
  }

  return function route(url, req, res, me) {
    let m;
    const mineOnly = url === '/v1/me/homework-checks';
    const group = (m = url.match(/^\/v1\/teacher\/groups\/(\d+)\/homework-checks$/)) ? Number(m[1]) : null;
    const support = url === '/v1/teacher/homework-checks';
    if (!mineOnly && group == null && !support) return false;
    if (process.env.MOCK_HOMEWORK === 'off') return err(res, 404, 'not_found', 'not found'), true;
    if (req.method !== 'GET') return err(res, 405, 'method_not_allowed', req.method), true;
    if (mineOnly) {
      if (me.kind !== 'student') return err(res, 403, 'forbidden', 'not a student'), true;
      const marks = groups()
        .filter((g) => (me.groups || []).some((x) => x.id === g.id))
        .flatMap((g) => checksOf(g).filter((c) => c.status !== 'open').flatMap((c) => c.students.filter((s) => s.client_id === me.id && s.mark).map((s) => ({ check_id: c.id, day: c.day, group: c.group, done: s.mark.done, by: s.mark.by.name, marked_at: s.mark.marked_at }))))
        .sort((a, b) => b.marked_at.localeCompare(a.marked_at));
      return json(res, 200, { marks }), true;
    }
    if (me.kind !== 'teacher') return err(res, 403, 'forbidden', 'not a teacher'), true;
    if (support) return me.support ? json(res, 200, { day: new Date(Date.now() + TZ).toISOString().slice(0, 10), checks: [] }) : err(res, 403, 'not_support_teacher', 'not a support teacher'), true;
    if (!me.groups.some((g) => g.id === group)) return err(res, 403, 'forbidden', 'not your group'), true;
    const g = groups().find((x) => x.id === group);
    return json(res, 200, { checks: g ? checksOf(g) : [] }), true;
  };
};
