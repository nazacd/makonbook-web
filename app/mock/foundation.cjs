// The Foundation course (spec 41) for the mock: a made-up course of two units
// and four lessons (every block type, a made-up figure, a two-part example, a
// mistake with "from", \hla/\hlb, the teacher's part), served at the API's
// paths with the API's filtering (internal/foundation/service.go): students
// get no teacher notes and no answers but those of worked examples; "your
// turn" help comes from the reveal path, for those items only; a free
// (registered) account opens the first 3 lessons.
//
// The real course is SATMAKON's and never committed. To read it locally, point
// MOCK_FOUNDATION_PACKAGE at a course package file (satmakon.package/1, made
// by the curriculum repository's tools/export_course.py) outside this repo;
// it is served the same way. MOCK_FOUNDATION=off answers 404, as the API does
// while its FOUNDATION_V2 is off.
const fs = require('fs');

const FREE_LESSONS = 3;
const COURSE_ID = 'math-foundation-v2';
// The route's country ids to flag codes, as the API's countryCodes.
const CODES = { uzbekistan: 'uz', kazakhstan: 'kz', china: 'cn', 'south-korea': 'kr', japan: 'jp', 'hong-kong-china': 'hk', singapore: 'sg' };

// --- The made-up course, in the package's own format ---------------------
function madeUp() {
  const items = {};
  const sets = {
    'D1-01-S01': { id: 'D1-01-S01', book: 'Practice Book', chapter: 'D1-01', title: 'Brackets', title_ru: 'Скобки', from: 1, to: 40, instruction: 'Open the brackets.', instruction_ru: 'Раскройте скобки.', topic: 'brackets', sat_skill: 'Equivalent expressions' },
    'D1-01-S02': { id: 'D1-01-S02', book: 'Practice Book', chapter: 'D1-01', title: 'Brackets', title_ru: 'Скобки', from: 41, to: 80, instruction: 'Simplify, then find the value for \\(a = 2\\).', instruction_ru: 'Упростите и найдите значение при a = 2.', topic: 'evaluate', sat_skill: 'Equivalent expressions' },
    'D1-02-S01': { id: 'D1-02-S01', book: 'Practice Book', chapter: 'D1-02', title: 'Equations', title_ru: 'Уравнения', from: 1, to: 40, instruction: 'Solve the equation.', instruction_ru: 'Решите уравнение.', topic: 'linear-equations', sat_skill: 'Linear equations in one variable' },
    'D1-02-S02': { id: 'D1-02-S02', book: 'Practice Book', chapter: 'D1-02', title: 'Points', title_ru: 'Точки', from: 41, to: 60, instruction: 'Read the coordinates of the point.', instruction_ru: 'Найдите координаты точки.', topic: 'coordinates', sat_skill: null },
  };
  const counters = {};
  const item = (set, problem, answer, extra = {}) => {
    const s = sets[set];
    counters[set] = (counters[set] || s.from - 1) + 1;
    const number = counters[set];
    const id = `${set.slice(0, 5)}-${String(number).padStart(4, '0')}`;
    items[id] = { id, set, number, page: 10 + Math.floor(number / 8), difficulty: number % 3 === 0 ? 'hard' : number % 2 ? 'easy' : 'medium', check: 'auto', problem, answer, verified: 'computed', ...extra };
    return id;
  };
  const open = (a, b) => item('D1-01-S01', `\\(${a}(x + ${b})\\)`, `\\(${a}x + ${a * b}\\)`);
  const minus = (a, b) => item('D1-01-S01', `\\(-${a}(x - ${b})\\)`, `\\(-${a}x + ${a * b}\\)`);
  const solve = (a, b, c) => item('D1-02-S01', `\\(${a}x + ${b} = ${c}\\)`, `\\(x = ${(c - b) / a}\\)`);

  const figures = {
    'figures/lessons/d-01-01-area.svg': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 170" font-family="Helvetica, Arial, sans-serif" font-size="16"><rect x="20" y="30" width="170" height="90" fill="#dbe6fb" stroke="#2f5fd0" stroke-width="2"/><rect x="190" y="30" width="110" height="90" fill="#fbe3d3" stroke="#d9621a" stroke-width="2"/><text x="105" y="80" text-anchor="middle" fill="#2f5fd0">3 · x</text><text x="245" y="80" text-anchor="middle" fill="#d9621a">3 · 2</text><text x="105" y="22" text-anchor="middle">x</text><text x="245" y="22" text-anchor="middle">2</text><text x="10" y="80" text-anchor="end">3</text><text x="160" y="150" text-anchor="middle">3(x + 2) = 3x + 6</text></svg>`,
    'figures/lessons/d-01-01-line.svg': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 110" font-family="Helvetica, Arial, sans-serif" font-size="15"><line x1="15" y1="55" x2="305" y2="55" stroke="#333" stroke-width="2"/>${[-3, -2, -1, 0, 1, 2, 3].map((n, i) => `<line x1="${40 + i * 40}" y1="48" x2="${40 + i * 40}" y2="62" stroke="#333" stroke-width="2"/><text x="${40 + i * 40}" y="85" text-anchor="middle">${n}</text>`).join('')}<circle cx="80" cy="55" r="6" fill="#2f5fd0"/><circle cx="240" cy="55" r="6" fill="#d9621a"/><path d="M80 40 C 120 10, 200 10, 240 40" fill="none" stroke="#666" stroke-dasharray="4 4"/><text x="160" y="20" text-anchor="middle">4 steps</text></svg>`,
    'figures/D1-02-0041.svg': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 220 220" font-family="Helvetica, Arial, sans-serif" font-size="13"><g stroke="#ddd">${[0, 1, 2, 3, 4, 5, 6, 7, 8].map((k) => `<line x1="${20 + k * 22.5}" y1="20" x2="${20 + k * 22.5}" y2="200"/><line x1="20" y1="${20 + k * 22.5}" x2="200" y2="${20 + k * 22.5}"/>`).join('')}</g><line x1="20" y1="110" x2="200" y2="110" stroke="#333" stroke-width="2"/><line x1="110" y1="20" x2="110" y2="200" stroke="#333" stroke-width="2"/><circle cx="155" cy="65" r="5" fill="#2f5fd0"/><text x="162" y="60">P</text><text x="196" y="125">x</text><text x="116" y="28">y</text></svg>`,
    'figures/D1-02-0042-answer.svg': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 220 220" font-family="Helvetica, Arial, sans-serif" font-size="13"><line x1="20" y1="110" x2="200" y2="110" stroke="#333" stroke-width="2"/><line x1="110" y1="20" x2="110" y2="200" stroke="#333" stroke-width="2"/><circle cx="65" cy="87.5" r="5" fill="#d9621a"/><text x="40" y="80">Q(−2, 1)</text></svg>`,
  };

  // Lesson 1: every block type.
  const ex1 = open(3, 2);
  const try1 = [open(5, 4), open(2, 7)];
  const ex2 = item('D1-01-S02', '\\(2(a + 3) - a\\), \\(a = 2\\)', '\\(a + 6\\); \\(8\\)');
  const try2 = [item('D1-01-S02', '\\(3(a + 1) - 2a\\), \\(a = 2\\)', '\\(a + 3\\); \\(5\\)'), item('D1-01-S02', '\\(4(a - 1) + a\\), \\(a = 2\\)', '\\(5a - 4\\); \\(6\\)', { answer: '\\(5a + 4\\); \\(14\\)', answer_corrected: '\\(5a - 4\\); \\(6\\)', verified: 'book-error', note: 'The made-up book prints a wrong sign here.' })];
  const ex3 = minus(2, 5);
  const try3 = [minus(3, 1), minus(4, 2)];
  const l1 = {
    id: 'd-01-01', number: 1, unit: 'd-01', week: 1, title: 'Brackets and a number outside', minutes: 75, pace: 'medium', status: 'review',
    sat_skills: ['Equivalent expressions'], prerequisites: [], objectives: ['Students can open a bracket with a number in front of it.', 'Students can simplify an expression and then find its value.'],
    steps: [
      { title: 'Open a bracket: \\(a(b + c) = ab + ac\\)', sets: [{ id: 'D1-01-S01', from: 1, to: 20 }], examples: [ex1], try: try1 },
      { title: 'Simplify, then find the value', sets: [{ id: 'D1-01-S02', from: 41, to: 60 }], examples: [ex2], try: try2 },
      { title: 'A minus in front of the bracket', sets: [{ id: 'D1-01-S01', from: 21, to: 40 }], examples: [ex3], try: try3 },
    ],
    content: {
      relations: 'identities',
      intro: { title: 'Share a number fairly', body: ['Three friends each buy a book and a pen. You can add the prices first, or count the books and the pens apart. Both ways give the **same** total.', 'Today you write this idea with letters: \\(3(x + 2) = 3x + 6\\).'], recall: [] },
      vocabulary: [
        { term: 'bracket', ru: 'скобка', meaning: 'The signs \\(( \\; )\\) around a part of an expression.' },
        { term: 'term', ru: 'слагаемое', meaning: 'A part of a sum. In \\(3x + 6\\) the terms are \\(3x\\) and \\(6\\).' },
        { term: 'value', ru: 'значение', meaning: 'The number an expression gives when you put numbers in place of the letters.' },
      ],
      steps: [
        { blocks: [
          { type: 'text', body: ['Multiply the number in front by **each** term in the bracket: the \\(\\hla{\\text{first}}\\) term and the \\(\\hlb{\\text{second}}\\) term.', '\\[ 3(\\hla{x} + \\hlb{2}) = 3 \\cdot \\hla{x} + 3 \\cdot \\hlb{2} = 3x + 6 \\]'] },
          { type: 'rule', title: 'Open a bracket', formula: '\\[ a(b + c) = ab + ac \\]', body: ['The number in front multiplies every term inside.'] },
          { type: 'figure', src: 'figures/lessons/d-01-01-area.svg', alt: 'A rectangle 3 high, split into a part x wide and a part 2 wide.', caption: 'The area of the whole rectangle is the sum of the two parts.' },
          { type: 'figure', src: 'figures/lessons/d-01-01-line.svg', alt: 'A number line from -3 to 3 with a jump of 4 steps from -2 to 2.', caption: 'From \\(-2\\) to \\(2\\) is \\(4\\) steps.' },
          { type: 'list', style: 'bullets', title: 'Say what multiplies what', items: ['\\(2(x + 5)\\): \\(2\\) times \\(x\\), and \\(2\\) times \\(5\\)', '\\(4(y + 1)\\): \\(4\\) times \\(y\\), and \\(4\\) times \\(1\\)'] },
          { type: 'example', item: ex1, lines: [
            { do: 'Multiply \\(3\\) by the first term.', math: '\\(3(x + 2) = 3 \\cdot x + 3 \\cdot 2\\)', why: 'The number in front multiplies **each** term.' },
            { do: 'Work out \\(3 \\cdot 2\\) on the side.', math: '\\(3 \\cdot 2 = 6\\)', side: true },
            { do: 'Write the result.', math: '\\(= 3x + 6\\)' },
          ], check: 'Put \\(x = 1\\): \\(3(1 + 2) = 9\\) and \\(3 + 6 = 9\\).' },
          { type: 'try', items: try1.map((id) => ({ item: id })) },
          { type: 'mistake', title: 'Only the first term is multiplied', from: '\\(3(x + 2) = 12\\)', wrong: '\\(3x + 2 = 12\\)', right: '\\(3x + 6 = 12\\)', why: 'The \\(3\\) multiplies the \\(2\\) too.' },
        ] },
        { blocks: [
          { type: 'text', body: ['First make the expression short. Then put the number in. There is less to calculate.'] },
          { type: 'list', style: 'steps', title: 'How to find the value', items: ['Open the brackets.', 'Collect like terms.', 'Put the number in place of the letter.'] },
          { type: 'example', item: ex2, lines: [
            { do: 'Open the bracket.', math: '\\(2(a + 3) - a = 2a + 6 - a\\)' },
            { do: 'Collect like terms.', math: '\\(= a + 6\\)', why: '\\(2a - a = a\\).' },
            { do: 'Put \\(2\\) in place of \\(a\\).', math: '\\(a + 6 = 2 + 6 = 8\\)', part: 2 },
          ] },
          { type: 'try', items: try2.map((id) => ({ item: id })) },
        ] },
        { blocks: [
          { type: 'text', body: ['A minus in front changes the sign of **every** term inside.'] },
          { type: 'example', item: ex3, lines: [
            { do: 'Multiply \\(-2\\) by each term.', math: '\\(-2(x - 5) = -2 \\cdot x + (-2) \\cdot (-5) = -2x + 10\\)', why: 'Minus times minus is plus.' },
          ] },
          { type: 'try', items: try3.map((id) => ({ item: id })) },
          { type: 'mistake', title: 'The sign of the second term stays', wrong: '\\(-2(x - 5) = -2x - 10\\)', right: '\\(-2(x - 5) = -2x + 10\\)', why: '\\((-2) \\cdot (-5) = 10\\), a plus.' },
          { type: 'video', src: 'a block type this app does not know yet: drawn as nothing' },
        ] },
      ],
      summary: { rules: [{ title: 'Open a bracket', formula: '\\[ a(b + c) = ab + ac \\]' }, { title: 'A minus in front', formula: '\\[ -(b - c) = -b + c \\]' }], points: ['The number in front multiplies every term.', 'Simplify first, then put the number in.'] },
      sat: { body: ['The SAT asks which expression is **equivalent** to another. Opening brackets is the first move.'] },
    },
    reveal: {
      [try1[0]]: { hint: 'What does \\(5\\) multiply?', solution: [{ math: '\\(5(x + 4) = 5x + 20\\)', why: '\\(5 \\cdot 4 = 20\\).' }] },
      [try1[1]]: { hint: null, solution: [{ math: '\\(2(x + 7) = 2x + 14\\)' }] },
      [try2[0]]: { hint: 'Open the bracket first.', solution: [{ math: '\\(3(a + 1) - 2a = 3a + 3 - 2a = a + 3\\)' }, { math: '\\(a + 3 = 2 + 3 = 5\\)' }] },
      [try2[1]]: { hint: 'Open the bracket first.', solution: [{ math: '\\(4(a - 1) + a = 4a - 4 + a = 5a - 4\\)' }, { math: '\\(5a - 4 = 10 - 4 = 6\\)' }] },
      [try3[0]]: { hint: 'Which term changes its sign?', solution: [{ math: '\\(-3(x - 1) = -3x + 3\\)' }] },
      [try3[1]]: { hint: 'Both terms change their sign.', solution: [{ math: '\\(-4(x - 2) = -4x + 8\\)' }] },
    },
    teacher: {
      timing: [{ part: 'warm-up', minutes: 5, note: 'Two quick questions about multiplication.' }, { part: 'step', step: 1, minutes: 20, note: 'Draw the rectangle before the rule.' }, { part: 'step', step: 2, minutes: 12 }, { part: 'step', step: 3, minutes: 10, note: 'Write the wrong line on the board first.' }, { part: 'classwork', minutes: 15 }, { part: 'level-check', minutes: 10 }, { part: 'summary', minutes: 3 }],
      board: ['\\(a(b + c) = ab + ac\\)', 'Simplify first, then put the number in.'],
      ask: [{ step: 1, q: 'What does the \\(3\\) in \\(3(x + 2)\\) multiply?', a: 'Both terms: \\(x\\) and \\(2\\).' }, { step: 3, q: 'What is \\((-2) \\cdot (-5)\\)?', a: '\\(10\\).' }],
      stuck: [{ sign: 'The student multiplies only the first term.', help: 'Ask them to draw an arrow from the number to each term.' }],
      fast: 'Give them two brackets with a minus in front.',
      support: 'Use numbers only first: \\(3(10 + 2)\\).',
      homework: 'The core homework takes about 20 minutes.',
    },
  };
  l1.practice = {
    warm_up: [],
    classwork: [open(6, 1), open(7, 3), minus(5, 2), item('D1-01-S02', '\\(5(a + 2) - 4a\\), \\(a = 2\\)', '\\(a + 10\\); \\(12\\)')],
    homework_core: [open(8, 2), minus(6, 3)],
    homework_extra: [minus(9, 4)],
    level_check: { items: [open(2, 9), minus(3, 7), item('D1-01-S02', '\\(6(a - 1) - 5a\\), \\(a = 2\\)', '\\(a - 6\\); \\(-4\\)')], pass: 0.8 },
  };

  // Lessons 2 to 4: one or two steps each.
  const small = ({ id, number, unit, week, title, step, set, gen, intro, recall, figure }) => {
    const ex = gen(0);
    const tries = [gen(1), gen(2)];
    const exItem = items[ex];
    return {
      id, number, unit, week, title, minutes: 60, pace: 'short', status: 'review', sat_skills: [], prerequisites: recall ? [recall] : [], objectives: [`Students can ${step.toLowerCase()}.`],
      steps: [{ title: step, sets: [{ id: set, from: 1, to: 40 }], examples: [ex], try: tries }],
      content: {
        relations: 'free',
        intro: { title: intro, body: ['A short made-up lesson for the mock.'], recall: recall ? [{ lesson: recall, text: 'Open a bracket: \\(a(b + c) = ab + ac\\).' }] : [] },
        vocabulary: [{ term: 'equation', ru: 'уравнение', meaning: 'Two expressions with \\(=\\) between them.' }],
        steps: [{ blocks: [
          { type: 'text', body: ['Do the same to both sides, and the equation stays true.'] },
          ...(figure ? [{ type: 'figure', src: figure, alt: 'A grid with a point P.', caption: 'Read \\(x\\) first, then \\(y\\).' }] : []),
          { type: 'example', item: ex, lines: [{ do: 'Start with the exercise.', math: exItem.problem }, { do: 'Finish.', math: exItem.answer }] },
          { type: 'try', items: tries.map((t) => ({ item: t })) },
        ] }],
        summary: { rules: [], points: ['Do the same to both sides.'] },
      },
      reveal: Object.fromEntries(tries.map((t) => [t, { hint: 'What is the first move?', solution: [{ math: items[t].answer }] }])),
      teacher: { timing: [{ part: 'warm-up', minutes: 5 }, { part: 'step', step: 1, minutes: 25 }, { part: 'classwork', minutes: 20 }, { part: 'level-check', minutes: 8 }, { part: 'summary', minutes: 2 }], board: ['Do the same to both sides.'], ask: [], stuck: [], fast: 'More exercises from the extra homework.', support: 'Work with whole numbers first.', homework: 'About 15 minutes.' },
      practice: { warm_up: [ex1], classwork: [gen(3), gen(4)], homework_core: [gen(5)], homework_extra: [], level_check: { items: [gen(6), gen(7)], pass: 0.8 } },
    };
  };
  const eq = (k) => solve(k + 2, k + 1, (k + 2) * 3 + k + 1);
  const pt = (k) => (k === 2 ? item('D1-02-S02', '', '', { text: 'Mark the point \\(Q(-2, 1)\\).', answer_figure: 'figures/D1-02-0042-answer.svg', check: 'teacher' }) : item('D1-02-S02', '', `\\(P(${2 + k}, ${2 + k})\\)`, { text: 'Name the coordinates of \\(P\\).', figure: 'figures/D1-02-0041.svg' }));
  const lessons = [
    l1,
    small({ id: 'd-01-02', number: 2, unit: 'd-01', week: 1, title: 'Equations in one step', step: 'Solve an equation in one step', set: 'D1-02-S01', gen: eq, intro: 'Keep the balance', recall: 'd-01-01' }),
    small({ id: 'd-02-01', number: 3, unit: 'd-02', week: 2, title: 'Equations in two steps', step: 'Solve an equation in two steps', set: 'D1-02-S01', gen: (k) => eq(k + 10), intro: 'Undo, then undo again', recall: 'd-01-02' }),
    small({ id: 'd-02-02', number: 4, unit: 'd-02', week: 2, title: 'Points on a grid', step: 'Read the coordinates of a point', set: 'D1-02-S02', gen: pt, intro: 'Find your seat', recall: null, figure: 'figures/D1-02-0041.svg' }),
  ];
  lessons.forEach((l) => l.steps.forEach((st, k) => [...st.examples, ...st.try].forEach((id) => Object.assign(items[id], { lesson: l.id, step: k + 1 }))));
  const checkpoint = (n) => ({ items: Array.from({ length: n }, (_, k) => open(k + 2, k + 3)), pass: 0.8 });
  return {
    schema: 'satmakon.package/1',
    course: { id: 'm-f', subject: 'math', level: 'foundation', title: 'Foundation Math', weeks: 2, lessons_per_week: 2, books: ['Practice Book'], lessons: 4, units: 2, minutes: 255, exercises: Object.keys(items).length },
    countries: [{ id: 'uzbekistan', name: 'Uzbekistan', units: ['d-01'] }, { id: 'kazakhstan', name: 'Kazakhstan', units: ['d-02'] }],
    units: [
      { id: 'd-01', number: 1, week: 1, month: 1, book: 'Practice Book', title: 'Brackets and equations', summary: 'Open brackets, simplify, and solve an equation in one step.', stop: { university: 'Lakeside Institute of Numbers', city: 'Samarkand', country: 'Uzbekistan' }, lessons: ['d-01-01', 'd-01-02'], checkpoint: checkpoint(5) },
      { id: 'd-02', number: 2, week: 2, month: 2, book: 'Practice Book', title: 'Equations and the grid', summary: 'Two-step equations, then points on a grid.', stop: { university: 'Steppe College of Science', city: 'Astana', country: 'Kazakhstan' }, lessons: ['d-02-01', 'd-02-02'], checkpoint: checkpoint(4) },
    ],
    tests: [{ id: 't-1', month: 1, book: 'Practice Book', after_lesson: 'd-01-02', items: checkpoint(6).items, pass: 0.75 }, { id: 't-2', month: 2, book: 'Practice Book', after_lesson: 'd-02-02', items: checkpoint(6).items, pass: 0.75 }],
    lessons, sets, items, figures,
    macros: { '\\hla': '\\textcolor{2f5fd0}{#1}', '\\hlb': '\\textcolor{d9621a}{#1}' },
  };
}

let pkg = null;
function course() {
  if (pkg) return pkg;
  const file = process.env.MOCK_FOUNDATION_PACKAGE;
  if (file) {
    pkg = JSON.parse(fs.readFileSync(file, 'utf8'));
    console.log(`foundation: the course package ${file} (${pkg.lessons.length} lessons)`);
  } else pkg = madeUp();
  return pkg;
}

// --- The API's shapes and filtering ------------------------------------
const percent = (pass) => Math.round(pass * 100);
const free = (me) => me.kind === 'student' && me.status === 'registered';
const opens = (me, n) => !(free(me) && n > FREE_LESSONS);

function map(me) {
  const p = course();
  const byId = Object.fromEntries(p.lessons.map((l) => [l.id, l]));
  return {
    course: { id: COURSE_ID, subject: p.course.subject, level: p.course.level, title: p.course.title, weeks: p.course.weeks, lessons_per_week: p.course.lessons_per_week, lessons: p.course.lessons, units: p.course.units, books: p.course.books },
    version: 1,
    free_lessons: free(me) ? FREE_LESSONS : null,
    countries: p.countries.map((c) => ({ id: c.id, name: c.name, code: CODES[c.id] || null, units: c.units })),
    units: p.units.map((u) => ({
      id: u.id, number: u.number, week: u.week, month: u.month, title: u.title, summary: u.summary, stop: u.stop,
      lessons: u.lessons.map((id) => { const l = byId[id]; const ok = opens(me, l.number); return { id, number: l.number, title: l.title, minutes: l.minutes, state: ok ? 'open' : 'locked', lock: ok ? null : 'enrolled_only' }; }),
      checkpoint: { questions: u.checkpoint.items.length, pass_percent: percent(u.checkpoint.pass) },
    })),
    tests: p.tests.map((t) => ({ id: t.id, month: t.month, after_lesson: t.after_lesson, questions: t.items.length, pass_percent: percent(t.pass) })),
    macros: p.macros,
  };
}

const STUDENT_FIELDS = ['id', 'set', 'number', 'page', 'difficulty', 'check', 'problem', 'text', 'text_ru', 'figure', 'lesson', 'step', 'excluded'];
const ANSWER_FIELDS = ['answer', 'answer_figure', 'answer_corrected', 'verified'];
const pick = (o, keys) => Object.fromEntries(keys.filter((k) => o[k] !== undefined).map((k) => [k, o[k]]));

function figureRefs(x, out = []) {
  if (Array.isArray(x)) x.forEach((c) => figureRefs(c, out));
  else if (x && typeof x === 'object') {
    if (x.type === 'figure' && typeof x.src === 'string') out.push(x.src);
    Object.values(x).forEach((c) => figureRefs(c, out));
  }
  return out;
}

function lesson(me, lessonId, teacher) {
  const p = course();
  const idx = p.lessons.findIndex((l) => l.id === lessonId);
  if (idx < 0) return { status: 404, code: 'not_found' };
  const l = p.lessons[idx];
  if (!opens(me, l.number)) return { status: 403, code: 'enrolled_only' };
  const unit = p.units.find((u) => u.id === l.unit);
  const { content, reveal, teacher: notes, ...plan } = l;
  const examples = new Set(l.steps.flatMap((s) => s.examples));
  const pr = l.practice;
  const ids = [...new Set([...l.steps.flatMap((s) => [...s.examples, ...s.try]), ...pr.warm_up, ...pr.classwork, ...pr.homework_core, ...pr.homework_extra, ...pr.level_check.items])].sort();
  const figures = figureRefs(content);
  const items = {};
  const setIds = new Set();
  for (const id of ids) {
    const it = p.items[id];
    if (!it) continue;
    const v = pick(it, STUDENT_FIELDS);
    if (teacher || examples.has(id)) {
      Object.assign(v, pick(it, ANSWER_FIELDS));
      if (it.answer_figure) figures.push(it.answer_figure);
    }
    if (teacher && it.note) v.note = it.note;
    if (it.figure) figures.push(it.figure);
    setIds.add(it.set);
    items[id] = v;
  }
  const body = {
    version: 1, lesson: plan, unit: { id: unit.id, number: unit.number, title: unit.title, stop: unit.stop },
    previous: idx > 0 ? p.lessons[idx - 1].id : null, next: idx + 1 < p.lessons.length ? p.lessons[idx + 1].id : null,
    content, items,
    sets: Object.fromEntries([...setIds].filter((s) => p.sets[s]).map((s) => [s, p.sets[s]])),
    figures: Object.fromEntries([...new Set(figures)].filter((f) => p.figures[f]).map((f) => [f, p.figures[f]])),
    macros: p.macros,
  };
  if (teacher) Object.assign(body, { teacher: notes, reveal });
  return { status: 200, body };
}

function revealOf(me, lessonId, itemId) {
  const p = course();
  const l = p.lessons.find((x) => x.id === lessonId);
  if (!l) return { status: 404, code: 'not_found' };
  if (!opens(me, l.number)) return { status: 403, code: 'enrolled_only' };
  const help = (l.reveal || {})[itemId];
  const it = p.items[itemId];
  if (!help || !it) return { status: 404, code: 'not_found' };
  return { status: 200, body: { item: itemId, hint: help.hint ?? null, solution: help.solution || [], ...pick(it, ANSWER_FIELDS), answer: it.answer ?? '', answer_figure_svg: it.answer_figure ? p.figures[it.answer_figure] ?? null : null } };
}

/** Answers the Foundation paths; false for any other. */
module.exports = function route(url, req, res, me, { json, err }) {
  if (!url.startsWith('/v1/me/foundation') && !url.startsWith('/v1/teacher/foundation')) return false;
  if (req.method !== 'GET') return err(res, 405, 'method_not_allowed', 'GET'), true;
  if (process.env.MOCK_FOUNDATION === 'off') return err(res, 404, 'not_found', 'not found'), true;
  const send = (r) => (r.status === 200 ? json(res, 200, r.body) : err(res, r.status, r.code, r.code === 'enrolled_only' ? 'this lesson is open to enrolled students only' : 'not found'));
  let m;
  if ((m = url.match(/^\/v1\/teacher\/foundation\/lessons\/([^/]+)$/))) {
    if (me.kind !== 'teacher') return err(res, 403, 'forbidden', 'only teachers see the teacher’s lesson'), true;
    return send(lesson(me, decodeURIComponent(m[1]), true)), true;
  }
  // The student paths keep out registered students without a phone, as the API's RequireContent.
  if (me.kind === 'student' && me.status === 'registered' && !me.phone) return err(res, 403, 'phone_required', 'prove a phone number first'), true;
  if (url === '/v1/me/foundation') return json(res, 200, map(me)), true;
  if ((m = url.match(/^\/v1\/me\/foundation\/lessons\/([^/]+)$/))) return send(lesson(me, decodeURIComponent(m[1]), false)), true;
  if ((m = url.match(/^\/v1\/me\/foundation\/lessons\/([^/]+)\/items\/([^/]+)\/reveal$/))) return send(revealOf(me, decodeURIComponent(m[1]), decodeURIComponent(m[2]))), true;
  return err(res, 404, 'not_found', 'not found'), true;
};
