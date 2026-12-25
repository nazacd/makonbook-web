// The Foundation course (spec 41) for the mock: a made-up course of six units
// in four countries, twelve lessons and three month tests (every block type, a made-up figure, a two-part example, a
// mistake with "from", \hla/\hlb, the teacher's part), served at the API's
// paths with the API's filtering (internal/foundation/service.go): students
// get no teacher notes and no answers but those of worked examples; "your
// turn" help comes from the reveal path, for those items only; a free
// (registered) account opens the first 3 lessons.
//
// Practice (spec 41.6–41.13) follows the API's rules: lesson order (the
// lesson before done, or the group's lesson; a free account strictly in
// order), "your turn" checks, own-pace attempts (2 tries; form and
// unreadable use none; final, then the answer), tests (saved as you go,
// marked on submit, the pass mark, late after the time limit), retakes from
// the lesson's free pool, extra practice, the lesson done (level check
// passed and core homework final), the group's position ("Today: lesson
// N"), due dates, and a teacher's read-only view of a student's work. The
// demo teacher teaches the demo student's Foundation group (501); its
// made-up classmates get made-up work. Marking is mock/foundation-marker.cjs
// (made up, simple); MOCK_MARKER=off answers 503 marker_unavailable.
//
// Homework mistakes (spec 43) follow the API's rule: an exercise of the core
// homework wrong after two tries is a mistake to revise: its solution
// opened, gone over with Mako (an enrolled student), then three similar
// problems right, or none left. How Mako answers is MOCK_MAKO: `ok` (the
// default), `slow` (8 seconds), `down` and `busy` (no answer, the student goes
// on), `limit` (429 with next_at), `off` (not set up: nobody needs him).
// MOCK_HOMEWORK=off plays the API from before all this, MOCK_HOMEWORK=first
// its first version (no `done`, no `mako_next_at`, no lines of the worked
// examples). Lesson 2's homework has an exercise of a set the lesson never
// works through, so its solution is the answer alone. Both can be changed
// while the mock runs: POST /v1/mock/switch {"MOCK_MAKO":"limit"}.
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
    'D1-01-S02': { id: 'D1-01-S02', book: 'Practice Book', chapter: 'D1-01', title: 'Brackets', title_ru: 'Скобки', from: 101, to: 140, instruction: 'Simplify, then find the value for \\(a = 2\\).', instruction_ru: 'Упростите и найдите значение при a = 2.', topic: 'evaluate', sat_skill: 'Equivalent expressions' },
    'D1-02-S01': { id: 'D1-02-S01', book: 'Practice Book', chapter: 'D1-02', title: 'Equations', title_ru: 'Уравнения', from: 1, to: 40, instruction: 'Solve the equation.', instruction_ru: 'Решите уравнение.', topic: 'linear-equations', sat_skill: 'Linear equations in one variable' },
    'D1-02-S02': { id: 'D1-02-S02', book: 'Practice Book', chapter: 'D1-02', title: 'Points', title_ru: 'Точки', from: 41, to: 60, instruction: 'Read the coordinates of the point.', instruction_ru: 'Найдите координаты точки.', topic: 'coordinates', sat_skill: null },
    // Made-up sets for the other answer fields (a set of numbers, a sign, yes or no, pairs, a line, values).
    'D1-03-S01': { id: 'D1-03-S01', book: 'Practice Book', chapter: 'D1-03', title: 'Mixed', title_ru: 'Разное', from: 1, to: 10, instruction: 'Solve the inequality.', instruction_ru: 'Решите неравенство.', topic: 'inequalities', sat_skill: null },
    'D1-03-S02': { id: 'D1-03-S02', book: 'Practice Book', chapter: 'D1-03', title: 'Mixed', title_ru: 'Разное', from: 11, to: 20, instruction: 'Compare the numbers: put \\(<\\), \\(>\\) or \\(=\\).', instruction_ru: 'Сравните числа.', topic: 'compare', sat_skill: null },
    'D1-03-S03': { id: 'D1-03-S03', book: 'Practice Book', chapter: 'D1-03', title: 'Mixed', title_ru: 'Разное', from: 21, to: 30, instruction: 'Answer yes or no.', instruction_ru: 'Ответьте да или нет.', topic: 'roots', sat_skill: null },
    'D1-03-S04': { id: 'D1-03-S04', book: 'Practice Book', chapter: 'D1-03', title: 'Mixed', title_ru: 'Разное', from: 31, to: 40, instruction: 'Solve the system.', instruction_ru: 'Решите систему.', topic: 'systems', sat_skill: null },
    'D1-03-S05': { id: 'D1-03-S05', book: 'Practice Book', chapter: 'D1-03', title: 'Mixed', title_ru: 'Разное', from: 41, to: 50, instruction: 'Write the equation of the line.', instruction_ru: 'Напишите уравнение прямой.', topic: 'lines', sat_skill: null },
    'D1-03-S06': { id: 'D1-03-S06', book: 'Practice Book', chapter: 'D1-03', title: 'Mixed', title_ru: 'Разное', from: 51, to: 60, instruction: 'Find every value of \\(a\\).', instruction_ru: 'Найдите все значения \\(a\\).', topic: 'parameters', sat_skill: null },
    // The later stops' lessons (made up, like the rest).
    'D1-04-S01': { id: 'D1-04-S01', book: 'Practice Book', chapter: 'D1-04', title: 'More equations', title_ru: 'Ещё уравнения', from: 1, to: 400, instruction: 'Solve the equation.', instruction_ru: 'Решите уравнение.', topic: 'linear-equations', sat_skill: 'Linear equations in one variable' },
  };
  // Each set's answer form and fields (the package's `form` and `input`, made up the same way).
  const FIELDS = {
    'D1-01-S01': { form: 'expand', input: { parts: [{ kind: 'expression', vars: ['x'] }] } },
    'D1-01-S02': { form: 'simplify', input: { parts: [{ kind: 'expression', label: 'Simplified', vars: ['a'] }, { kind: 'number', label: 'The value' }] } },
    'D1-02-S01': { form: 'solutions', input: { parts: [{ kind: 'solutions', vars: ['x'] }] } },
    'D1-02-S02': { form: 'free', input: { parts: [{ kind: 'points', vars: ['P'] }] } },
    'D1-03-S01': { form: 'interval', input: { parts: [{ kind: 'interval', vars: ['x'] }] } },
    'D1-03-S02': { form: 'free', input: { parts: [{ kind: 'sign' }] } },
    'D1-03-S03': { form: 'free', input: { parts: [{ kind: 'yesno' }] } },
    'D1-03-S04': { form: 'pairs', input: { parts: [{ kind: 'pairs', vars: ['x', 'y'] }] } },
    'D1-03-S05': { form: 'line', input: { parts: [{ kind: 'line', vars: ['x', 'y'] }] } },
    'D1-03-S06': { form: 'free', input: { parts: [{ kind: 'values', vars: ['a'] }] } },
    'D1-04-S01': { form: 'solutions', input: { parts: [{ kind: 'solutions', vars: ['x'] }] } },
  };
  const counters = {};
  const item = (set, problem, answer, extra = {}) => {
    const s = sets[set];
    counters[set] = (counters[set] || s.from - 1) + 1;
    const number = counters[set];
    const id = `${set.slice(0, 5)}-${String(number).padStart(4, '0')}`;
    if (items[id]) throw new Error(`the made-up course has ${id} twice: widen ${set}'s numbers`);
    items[id] = { id, set, number, page: 10 + Math.floor(number / 8), difficulty: number % 3 === 0 ? 'hard' : number % 2 ? 'easy' : 'medium', check: 'auto', problem, answer, verified: 'computed', ...FIELDS[set], ...extra };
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
      { title: 'Simplify, then find the value', sets: [{ id: 'D1-01-S02', from: 101, to: 120 }], examples: [ex2], try: try2 },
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
  const pt = (k) => (k === 2 ? item('D1-02-S02', '', '', { text: 'Mark the point \\(Q(-2, 1)\\).', answer_figure: 'figures/D1-02-0042-answer.svg', check: 'teacher', form: undefined, input: { parts: [{ kind: 'self' }] } }) : item('D1-02-S02', '', `\\(P(${2 + k}, ${2 + k})\\)`, { text: 'Name the coordinates of \\(P\\).', figure: 'figures/D1-02-0041.svg' }));
  const lessons = [
    l1,
    small({ id: 'd-01-02', number: 2, unit: 'd-01', week: 1, title: 'Equations in one step', step: 'Solve an equation in one step', set: 'D1-02-S01', gen: eq, intro: 'Keep the balance', recall: 'd-01-01' }),
    small({ id: 'd-02-01', number: 3, unit: 'd-02', week: 2, title: 'Equations in two steps', step: 'Solve an equation in two steps', set: 'D1-02-S01', gen: (k) => eq(k + 10), intro: 'Undo, then undo again', recall: 'd-01-02' }),
    small({ id: 'd-02-02', number: 4, unit: 'd-02', week: 2, title: 'Points on a grid', step: 'Read the coordinates of a point', set: 'D1-02-S02', gen: pt, intro: 'Find your seat', recall: null, figure: 'figures/D1-02-0041.svg' }),
    // Four more stops of two lessons each, so the map has its countries, walls and three month tests.
    ...[
      ['d-03', 'Equations with a bracket', 'Equations with letters on both sides'],
      ['d-04', 'Bigger numbers', 'Checking an answer'],
      ['d-05', 'Equations from words', 'Two equations, one answer'],
      ['d-06', 'Mixed equations', 'The last review'],
    ].flatMap(([unit, a, b], u) =>
      [a, b].map((title, k) =>
        small({ id: `${unit}-0${k + 1}`, number: 5 + 2 * u + k, unit, week: 3 + u, title, step: 'Solve the equation', set: 'D1-04-S01', gen: (j) => item('D1-04-S01', `\\(${j + 2 + u}x + ${k + 1} = ${(j + 2 + u) * (u + 2) + k + 1}\\)`, `\\(x = ${u + 2}\\)`), intro: 'Keep going', recall: null }),
      ),
    ),
  ];
  lessons.forEach((l) => l.steps.forEach((st, k) => [...st.examples, ...st.try].forEach((id) => Object.assign(items[id], { lesson: l.id, step: k + 1 }))));
  // Every exercise of a lesson's practice links to the step that teaches its set (a wrong level check answer goes back there).
  lessons.forEach((l) => {
    const stepOf = (it) => {
      const k = l.steps.findIndex((st) => st.sets.some((x) => x.id === it.set && it.number >= x.from && it.number <= x.to));
      const any = l.steps.findIndex((st) => st.sets.some((x) => x.id === it.set));
      return (k >= 0 ? k : any) + 1;
    };
    const pr = l.practice;
    for (const id of [...pr.classwork, ...pr.homework_core, ...pr.homework_extra, ...pr.level_check.items]) if (items[id].step == null && stepOf(items[id]) > 0) Object.assign(items[id], { lesson: l.id, step: stepOf(items[id]) });
  });
  // Lesson 1's pool: more exercises of its sets, for a level check's retake and extra practice.
  for (let k = 0; k < 6; k++) Object.assign(items[open(k + 3, k + 5)], { lesson: 'd-01-01' }), Object.assign(items[minus(k + 2, k + 4)], { lesson: 'd-01-01' });
  for (let k = 0; k < 3; k++) items[item('D1-01-S02', `\\(${k + 2}(a + 2) - ${k + 1}a\\), \\(a = 2\\)`, `\\(a + ${2 * k + 4}\\); \\(${2 * k + 6}\\)`)].lesson = 'd-01-01';
  // Lesson 2's pool too (made up): an extra stop after it has a fresh set and a new level check. The later lessons have none, so theirs come out short.
  for (let k = 0; k < 8; k++) items[eq(k + 30)].lesson = 'd-01-02';
  // Lesson 3 has a pool too (its extra stop's level check counts for the lesson); lesson 5 only one exercise like
  // its level check's first (its extra stop's level check has 1 of the 2 it needs: practice only).
  for (let k = 0; k < 8; k++) items[eq(k + 50)].lesson = 'd-02-01';
  {
    const l5 = lessons.find((l) => l.id === 'd-03-01');
    const first = items[l5.practice.level_check.items[0]];
    items[item('D1-04-S01', '\\(9x + 4 = 31\\)', '\\(x = 3\\)', { difficulty: first.difficulty })].lesson = 'd-03-01';
  }
  // Lesson 3's class work also has the other answer fields (all made up; `accept` is the mock's own key, never sent).
  lessons[2].practice.classwork.push(
    item('D1-03-S01', '\\(2x > 6\\)', '\\(x > 3\\)', { accept: ['x>3', '(3;oo)', '(3,oo)'] }),
    item('D1-03-S02', '\\(\\frac{2}{3}\\) and \\(\\frac{3}{4}\\)', '\\(<\\)', { accept: ['<'] }),
    item('D1-03-S03', 'Is \\(x = 2\\) a root of \\(x^2 = 4\\)?', 'yes', { accept: ['yes'] }),
    item('D1-03-S04', '\\(x + y = 5\\), \\(x - y = 1\\)', '\\((3; 2)\\)', { accept: ['(3;2)', '(3,2)', 'x=3,y=2', 'x=3;y=2'] }),
    item('D1-03-S05', 'The line through \\((0; 1)\\) with slope \\(2\\).', '\\(y = 2x + 1\\)', { accept: ['y=2x+1', 'y=1+2x', '2x-y+1=0'] }),
    item('D1-03-S06', '\\(a^2 = 9\\)', '\\(a = \\pm 3\\)', { accept: ['3;-3', '-3;3', '±3', 'a=±3', 'a=3;a=-3'] }),
  );
  // Lesson 2's homework has one of a set no step of it works through: a mistake there has no worked exercise to show.
  lessons[1].practice.homework_core.push(item('D1-03-S01', '\\(3x < 12\\)', '\\(x < 4\\)', { accept: ['x<4', '(-oo;4)', '(-oo,4)'] }));
  const checkpoint = (n) => ({ items: Array.from({ length: n }, (_, k) => open(k + 2, k + 3)), pass: 0.8 });
  return {
    schema: 'satmakon.package/1',
    course: { id: 'm-f', subject: 'math', level: 'foundation', title: 'Foundation Math', weeks: 6, lessons_per_week: 2, books: ['Practice Book'], lessons: lessons.length, units: 6, minutes: lessons.reduce((n, l) => n + l.minutes, 0), exercises: Object.keys(items).length },
    // Made-up universities in real countries (the flags); three of them have a made-up logo (mock/api.cjs).
    countries: [
      { id: 'uzbekistan', name: 'Uzbekistan', units: ['d-01', 'd-02'] },
      { id: 'kazakhstan', name: 'Kazakhstan', units: ['d-03'] },
      { id: 'south-korea', name: 'South Korea', units: ['d-04', 'd-05'] },
      { id: 'japan', name: 'Japan', units: ['d-06'] },
    ],
    units: [
      { id: 'd-01', number: 1, week: 1, month: 1, book: 'Practice Book', title: 'Brackets and equations', summary: 'Open brackets, simplify, and solve an equation in one step.', stop: { university: 'Lakeside Institute of Numbers', city: 'Samarkand', country: 'Uzbekistan' }, lessons: ['d-01-01', 'd-01-02'], checkpoint: checkpoint(5) },
      { id: 'd-02', number: 2, week: 2, month: 1, book: 'Practice Book', title: 'Equations and the grid', summary: 'Two-step equations, then points on a grid.', stop: { university: 'Silk Road Polytechnic', city: 'Bukhara', country: 'Uzbekistan' }, lessons: ['d-02-01', 'd-02-02'], checkpoint: checkpoint(4) },
      { id: 'd-03', number: 3, week: 3, month: 2, book: 'Practice Book', title: 'Brackets in equations', summary: 'Equations with a bracket, and letters on both sides.', stop: { university: 'Steppe College of Science', city: 'Astana', country: 'Kazakhstan' }, lessons: ['d-03-01', 'd-03-02'], checkpoint: checkpoint(4) },
      { id: 'd-04', number: 4, week: 4, month: 2, book: 'Practice Book', title: 'Bigger numbers', summary: 'The same steps with bigger numbers, and checking the answer.', stop: { university: 'Han River Institute of Mathematics', city: 'Seoul', country: 'South Korea' }, lessons: ['d-04-01', 'd-04-02'], checkpoint: checkpoint(4) },
      { id: 'd-05', number: 5, week: 5, month: 3, book: 'Practice Book', title: 'Equations from words', summary: 'Write the equation from a short story, then solve it.', stop: { university: 'Pine Hill University', city: 'Busan', country: 'South Korea' }, lessons: ['d-05-01', 'd-05-02'], checkpoint: checkpoint(4) },
      { id: 'd-06', number: 6, week: 6, month: 3, book: 'Practice Book', title: 'Mixed equations', summary: 'Everything so far, mixed.', stop: { university: 'Cherry Valley College', city: 'Kyoto', country: 'Japan' }, lessons: ['d-06-01', 'd-06-02'], checkpoint: checkpoint(4) },
    ],
    tests: [
      { id: 't-1', month: 1, book: 'Practice Book', after_lesson: 'd-02-02', items: checkpoint(6).items, pass: 0.75 },
      { id: 't-2', month: 2, book: 'Practice Book', after_lesson: 'd-04-02', items: checkpoint(6).items, pass: 0.75 },
      { id: 't-3', month: 3, book: 'Practice Book', after_lesson: 'd-06-02', items: checkpoint(6).items, pass: 0.75 },
    ],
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

// --- The API's shapes, filtering and rules ------------------------------
const marker = require('./foundation-marker.cjs');

const DAY = 86400e3;
const OWN_PACE = new Set(['warm_up', 'classwork', 'homework_core', 'homework_extra', 'extra_practice', 'stop_review', 'stop_fresh', 'homework_similar']);
const STOP_KINDS = ['stop_review', 'stop_fresh', 'stop_level_check'];
const KINDS = ['warm_up', 'classwork', 'homework_core', 'homework_extra', 'level_check', 'extra_practice', 'checkpoint', 'month_test', ...STOP_KINDS];
const TRIES = 2;
const SIMILAR_NEEDED = 3;
/** The API from before spec 43: no homework rule, no checks. */
const homeworkOff = () => process.env.MOCK_HOMEWORK === 'off';
const homeworkFirst = () => process.env.MOCK_HOMEWORK === 'first';
const mako = () => process.env.MOCK_MAKO || 'ok';
const DIFFICULTY = { easy: 0, medium: 1, hard: 2 };
const percent = (pass) => Math.round(pass * 100);
const free = (me) => me.kind === 'student' && me.status === 'registered';
const isoNow = () => new Date().toISOString();
const schoolDay = (t = Date.now()) => new Date(t + 5 * 3600e3).toISOString().slice(0, 10);
/** A checkpoint's or month test's time: 3 minutes an item, rounded up to 5 (at least 5). */
const timeLimit = (n) => Math.max(5, Math.ceil((n * 3) / 5) * 5);
const isFoundationGroup = (g) => /FOUND/i.test(g.discipline) && /MATH/i.test(g.discipline);

const STUDENT_FIELDS = ['id', 'set', 'number', 'page', 'difficulty', 'check', 'problem', 'text', 'text_ru', 'figure', 'lesson', 'step', 'excluded', 'form', 'input'];
const ANSWER_FIELDS = ['answer', 'answer_figure', 'answer_corrected', 'verified'];
const pick = (o, keys) => Object.fromEntries(keys.filter((k) => o[k] !== undefined).map((k) => [k, o[k]]));
const isSelf = (it) => it.input?.parts?.length === 1 && it.input.parts[0].kind === 'self';
/** An item the API can mark: it has fields (an old package without them answers 409 not_markable). */
const markable = (it) => !!it?.input?.parts?.length;

function figureRefs(x, out = []) {
  if (Array.isArray(x)) x.forEach((c) => figureRefs(c, out));
  else if (x && typeof x === 'object') {
    if (x.type === 'figure' && typeof x.src === 'string') out.push(x.src);
    Object.values(x).forEach((c) => figureRefs(c, out));
  }
  return out;
}

// What the mock remembers (in memory, like the rest of the mock).
const attempts = new Map(); // id -> attempt
const answers = []; // every check, newest last
const positions = new Map(); // group id -> anchor
const dues = new Map(); // id -> due date
const revisions = new Map(); // "client lesson/item" -> { opened, explained, asked, exhausted } (spec 43.1)
const flows = new Map(); // group id -> { actions, stops, seeded_lesson } (spec 42.3)
let actionSeq = 1;
let stopSeq = 1;
let answerSeq = 1;
let attemptSeq = 1;
const uuid = () => `f0000000-0000-4000-8000-${String(attemptSeq++).padStart(12, '0')}`;

module.exports = function foundation(ctx) {
  const { people, roster, award, notify } = ctx;
  const logoUrl = ctx.logoUrl || (() => null);
  const picked = ctx.picked || (() => []);

  const lessonList = () => course().lessons;
  const lessonById = (id) => lessonList().find((l) => l.id === id);
  const lessonByNumber = (n) => lessonList().find((l) => l.number === n);
  const unitOf = (id) => course().units.find((u) => u.id === id);
  const testOf = (id) => course().tests.find((t) => t.id === id);
  const itemOf = (id) => course().items[id];
  const groupById = (gid) => Object.values(people).flatMap((p) => p.groups || []).find((g) => g.id === gid);
  const teaches = (me, gid) => me.kind === 'teacher' && me.groups.some((g) => g.id === gid);
  /** A Foundation group's students now: the made-up classmates, and the demo students in it. */
  const rosterOf = (gid) => {
    const list = roster.map(([client_id, first_name, last_name]) => ({ client_id, first_name, last_name }));
    for (const p of Object.values(people)) if (p.kind === 'student' && p.groups.some((g) => g.id === gid)) list.push({ client_id: p.id, first_name: p.first_name, last_name: p.last_name, login: p.login });
    return list.sort((a, b) => a.last_name.localeCompare(b.last_name));
  };

  // --- A group's lesson flow (spec 42.3) ------------------------------
  // The old count's anchor (41.10), read once to seed a group's flow: lesson 1
  // a few days ago, one lesson held since. The one-tap change is retired (410).
  function oldCount(gid) {
    let a = positions.get(gid);
    if (!a) (a = { lesson: 1, held: 1 }), positions.set(gid, a);
    return Math.min(lessonList().length, a.lesson + a.held);
  }
  const teacherRef = (me) => (me ? { id: me.id, name: `${me.first_name} ${me.last_name}` } : null);
  /** The group's flow, made (and seeded from the old count) the first time it is needed. */
  function flowOf(gid) {
    let f = flows.get(gid);
    if (f) return f;
    f = { actions: [], stops: [], seeded_lesson: null };
    flows.set(gid, f);
    if (isFoundationGroup(groupById(gid))) {
      const n = oldCount(gid);
      f.seeded_lesson = n;
      const at = (days) => new Date(Date.now() - days * DAY).toISOString();
      for (const l of lessonList().filter((x) => x.number < n)) {
        f.actions.push({ id: actionSeq++, action: 'start', place: l.id, teacher: null, by_migration: true, at: at(3 * (n - l.number) + 2), undoes: null, undone_at: null });
        f.actions.push({ id: actionSeq++, action: 'done', place: l.id, teacher: null, by_migration: true, at: at(3 * (n - l.number)), undoes: null, undone_at: null });
      }
      f.actions.push({ id: actionSeq++, action: 'start', place: lessonByNumber(n).id, teacher: null, by_migration: true, at: at(1), undoes: null, undone_at: null });
    }
    return f;
  }
  const liveStops = (f) => f.stops.filter((x) => !x.removed_at);
  const stopNumber = (f, x) => (x.removed_at ? null : liveStops(f).filter((y) => y.lesson_id === x.lesson_id).indexOf(x) + 1);
  const stopName = (n, lessonNumber) => (n != null ? `Extra stop ${n} after lesson ${lessonNumber}` : `Extra stop after lesson ${lessonNumber}`);
  /** The group's places in order: each lesson, then the extra stops added after it, with their state. */
  function placesOf(gid) {
    const f = flowOf(gid);
    const live = f.actions.filter((a) => a.action !== 'undo' && !a.undone_at);
    const out = [];
    for (const l of lessonList()) {
      out.push({ id: l.id, kind: 'lesson', lesson_id: l.id, lesson: l.number, extra_stop: null, title: `Lesson ${l.number}: ${l.title}` });
      for (const x of liveStops(f).filter((y) => y.lesson_id === l.id)) {
        const n = stopNumber(f, x);
        out.push({ id: x.id, kind: 'extra_stop', lesson_id: l.id, lesson: l.number, extra_stop: n, title: stopName(n, l.number) });
      }
    }
    // The state is a replay of the actions not undone, in order (Undo only ever undoes the last one).
    const mark = (a, outside = false) => ({ at: a.at, teacher: a.teacher, by_migration: a.by_migration, outside });
    const st = new Map(out.map((p) => [p.id, { state: 'not_yet', started: null, done: null }]));
    for (const a of live) {
      const x = st.get(a.place);
      if (a.action === 'start' && x) Object.assign(x, { state: 'learning', started: mark(a) });
      else if (a.action === 'done' && x) Object.assign(x, { state: 'done', done: mark(a) });
      else if (a.action === 'set') {
        // Before the lesson: done (taught outside the app where it wasn't); the lesson: learning; after it: not yet.
        const at = out.findIndex((p) => p.id === a.place);
        out.forEach((p, i) => {
          const y = st.get(p.id);
          if (i < at) {
            if (y.state !== 'done') Object.assign(y, { state: 'done', done: mark(a, true) });
          } else if (i === at) Object.assign(y, { state: 'learning', started: mark(a), done: null });
          else Object.assign(y, { state: 'not_yet', started: null, done: null });
        });
      }
    }
    for (const p of out) Object.assign(p, { skipped: false }, st.get(p.id)); // the made-up course never changes version
    return out;
  }
  const placeTitle = (gid, id) => {
    const p = placesOf(gid).find((x) => x.id === id);
    if (p) return p.title;
    const x = flowOf(gid).stops.find((y) => y.id === id);
    return x ? stopName(null, lessonById(x.lesson_id).number) : id;
  };
  function nextOf(gid) {
    const f = flowOf(gid);
    const ps = placesOf(gid);
    const current = ps.find((p) => p.state === 'learning') ?? null;
    const firstOpen = ps.findIndex((p) => p.state !== 'done');
    const lastDone = firstOpen < 0 ? ps[ps.length - 1] : firstOpen > 0 ? ps[firstOpen - 1] : null;
    const undo = [...f.actions].reverse().find((a) => a.action !== 'undo' && !a.undone_at) ?? null;
    return { ps, current, start: !current && firstOpen >= 0 ? ps[firstOpen].id : null, done: current?.id ?? null, extra_stop_after: current ? current.id : (lastDone?.id ?? null), undo };
  }
  const ACTION_DEFAULTS = { by_admin: null, setup: false, from: null, from_title: null, jump: null, reason: null, needs_review: false, reviewed_at: null, reviewed_by: null };
  const actionOut = (gid, a) => {
    const { prev: _p, ...rest } = a;
    return { ...ACTION_DEFAULTS, ...rest, place_title: placeTitle(gid, a.place) };
  };
  /** "Where is your group?": set up once a set, or a teacher's own start or done, is in the flow. */
  function setupOf(gid) {
    const f = flowOf(gid);
    const done = f.actions.some((a) => !a.undone_at && (a.action === 'set' || ((a.action === 'start' || a.action === 'done') && !a.by_migration)));
    // The setup's guess: the seed's lesson, else lesson 1 (where the group is now is `at`).
    const l = (f.seeded_lesson && lessonByNumber(f.seeded_lesson)) || lessonList()[0];
    return { done, suggested: l.id, lesson: l.number, title: l.title };
  }
  /** The course start and ends (spec 42.6), made up simply: a lesson day every 2 days. */
  function snapshot(gid, ps) {
    const f = flowOf(gid);
    const firstStart = f.actions.find((a) => (a.action === 'start' || a.action === 'set') && !a.undone_at);
    const start = firstStart ? Date.parse(firstStart.at) : Date.now();
    const planned = start + (lessonList().length - 1) * 2 * DAY;
    const left = ps.filter((p) => p.state !== 'done').length;
    const expected = Date.now() + Math.max(0, left - 1) * 2 * DAY;
    return { started_on: schoolDay(start), planned_end: schoolDay(planned), expected_end: schoolDay(expected), late_days: Math.round((Date.parse(schoolDay(expected)) - Date.parse(schoolDay(planned))) / DAY), beyond_schedule: false };
  }
  /** What setting the group's lesson does (spec 42.3); `apply` keeps it. */
  function lessonChange(gid, lessonId, reason, me, apply) {
    const l = lessonById(lessonId);
    if (!l) return { status: 404, code: 'not_found' };
    if (typeof reason === 'string' && reason.length > 500) return { status: 422, code: 'invalid_answer', fields: { reason: 'at most 500 characters' } };
    const n = nextOf(gid);
    const ps = n.ps;
    const setup = !setupOf(gid).done;
    const fromPlace = n.current ?? ps.find((x) => x.id === n.start) ?? ps[ps.length - 1];
    const fromLesson = fromPlace.lesson;
    const at = ps.findIndex((p) => p.id === l.id);
    const outside = ps.filter((p, i) => i < at && p.state !== 'done').map((p) => p.id);
    const reopened = ps.filter((p, i) => i >= at && (p.state === 'done' || (p.state === 'learning' && i > at))).map((p) => p.id);
    const after = ps.map((p, i) => ({ ...p, state: i < at ? 'done' : i === at ? 'learning' : 'not_yet' }));
    const jump = l.number - fromLesson;
    const needs = !setup && Math.abs(jump) >= 3;
    const change = {
      lesson: l.id, number: l.number, title: l.title, from: fromPlace.id, from_title: fromPlace.title, from_lesson: fromLesson, jump, setup, needs_reason: needs, needs_review: needs,
      outside, reopened, extra_stops: reopened.filter((id) => ps.find((p) => p.id === id).kind === 'extra_stop'),
      before: snapshot(gid, ps), after: snapshot(gid, after), late_change: null, students: rosterOf(gid).length,
    };
    change.late_change = change.after.late_days - change.before.late_days;
    if (!apply) return { status: 200, body: change };
    if (needs && !(reason || '').trim()) return { status: 422, code: 'reason_required', fields: { reason: 'say why the group moves 3 lessons or more' } };
    flowOf(gid).actions.push({ id: actionSeq++, action: 'set', place: l.id, teacher: teacherRef(me), by_migration: false, at: isoNow(), undoes: null, undone_at: null, setup, from: fromPlace.id, from_title: fromPlace.title, jump, reason: (reason || '').trim() || null, needs_review: needs, reviewed_at: null, reviewed_by: null, by_admin: null });
    notifyGroup(gid, `Your group is at lesson ${l.number}: ${l.title}`, `/foundation/lessons/${l.id}`);
    return { status: 200, body: { ...change, flow: flowOut(gid) } };
  }
  /** Where the group is now: the place learning, else the next to start, else the last. */
  function atOf(n) {
    const p = n.current ?? n.ps.find((x) => x.id === n.start) ?? n.ps[n.ps.length - 1];
    return p ? { id: p.id, kind: p.kind, lesson_id: p.lesson_id, lesson: p.lesson, title: p.title, state: p.state } : null;
  }
  function flowOut(gid) {
    const f = flowOf(gid);
    const n = nextOf(gid);
    const firstStart = f.actions.find((a) => a.action === 'start' && !a.undone_at);
    return {
      group: { id: gid, name: groupById(gid).name }, course: COURSE_ID, places: n.ps, current: n.current?.id ?? null, at: atOf(n), setup: setupOf(gid),
      next: { start: n.start, done: n.done, extra_stop_after: n.extra_stop_after, undo: n.undo ? actionOut(gid, n.undo) : null },
      started_on: firstStart ? schoolDay(Date.parse(firstStart.at)) : null, seeded_lesson: f.seeded_lesson,
      log: [...f.actions].reverse().map((a) => actionOut(gid, a)),
    };
  }
  /** Where a group is: the lesson of the place learning, else of the next to start (the last lesson once everything is done). */
  function position(gid) {
    const n = nextOf(gid);
    const p = n.current ?? n.ps.find((x) => x.id === n.start) ?? n.ps[n.ps.length - 1];
    const l = lessonById(p.lesson_id);
    const f = flowOf(gid);
    const last = f.actions[f.actions.length - 1];
    // The old count's fields, kept (deprecated) for the apps released before the flow and filled from it.
    const anchor = { lesson: l.number, since: schoolDay(Date.parse((n.current?.started ?? null)?.at ?? last?.at ?? isoNow())), set_by: n.current?.started?.teacher ? 'teacher' : 'schedule', teacher_id: n.current?.started?.teacher?.id ?? null, updated_at: last?.at ?? isoNow() };
    return { lesson: l.number, lesson_id: l.id, title: l.title, place: n.current?.id ?? null, place_title: n.current?.title ?? null, lesson_today: true, anchor, held: 0, counted: 'schedule' };
  }
  /** The places a group opens to its students: started or done, or the place before them done (early start). */
  function openedBy(gid) {
    const ps = placesOf(gid);
    return new Set(ps.filter((p, i) => p.state !== 'not_yet' || (i > 0 && ps[i - 1].state === 'done')).map((p) => p.id));
  }
  /** The furthest lesson the group has started. */
  const furthestStarted = (gid) => Math.max(0, ...placesOf(gid).filter((p) => p.kind === 'lesson' && p.state !== 'not_yet').map((p) => p.lesson));
  const groupStateOf = (gid, id) => placesOf(gid).find((p) => p.id === id)?.state ?? null;

  function notifyGroup(gid, title, link) {
    if (!notify) return;
    for (const s of rosterOf(gid)) if (s.login) notify(s.login, { kind: 'assignment', title, body: groupById(gid).name, link });
  }

  /** An extra stop's exercises, chosen once when it is added (spec 42.5). */
  function buildStop(gid, lesson, me) {
    makeMates();
    const f = flowOf(gid);
    const ids = new Set(rosterOf(gid).map((x) => x.client_id));
    const earlier = f.stops.filter((x) => x.lesson_id === lesson.id);
    // 1. The lesson's exercises the group got wrong most often (markable ones only), most first.
    const missed = {};
    for (const x of answers) {
      if (!ids.has(x.client_id) || x.lesson_id !== lesson.id || x.result !== 'wrong' || !OWN_PACE.has(x.kind)) continue; // own-pace work only, never a test's
      const it = itemOf(x.item_id);
      if (!markable(it) || isSelf(it)) continue;
      const m = (missed[x.item_id] ||= { students: new Set(), wrong: 0 });
      m.students.add(x.client_id);
      m.wrong++;
    }
    const review = Object.keys(missed).sort((a, b) => missed[b].students.size - missed[a].students.size || missed[b].wrong - missed[a].wrong || a.localeCompare(b)).slice(0, 8);
    // 2 and 3. The lesson's free pool, never an exercise the group has had or an earlier stop took.
    const seen = new Set([...attempts.values()].filter((a) => ids.has(a.client_id)).flatMap((a) => a.items));
    const taken = new Set(earlier.flatMap((x) => [...x.fresh, ...x.level_check]));
    const pool = candidates(lesson).filter((id) => !seen.has(id) && !taken.has(id));
    const used = new Set();
    const lcItems = lesson.practice.level_check.items;
    const level_check = [];
    for (const id of lcItems) {
      const it = itemOf(id);
      const c = pool.find((x) => !used.has(x) && itemOf(x).set === it.set && itemOf(x).difficulty === it.difficulty);
      if (c) used.add(c), level_check.push(c);
    }
    const bySet = {};
    for (const id of pool.filter((x) => !used.has(x))) (bySet[itemOf(id).set] ||= []).push(id);
    const fresh = [];
    for (let k = 0; fresh.length < 12 && Object.values(bySet).some((l) => l.length > k); k++) for (const l of Object.values(bySet)) if (l[k] && fresh.length < 12) fresh.push(l[k]);
    const short = [];
    const notes = [];
    if (!review.length) short.push('review'), notes.push('Nobody in the group got this lesson’s exercises wrong, so there is no review.');
    if (fresh.length < 12) short.push('fresh'), notes.push(fresh.length ? `The lesson’s pool had only ${fresh.length} unused exercises for the fresh set.` : 'The lesson’s pool had no unused exercises left for the fresh set.');
    const need = Math.ceil((lcItems.length * 2) / 3);
    if (level_check.length < lcItems.length) short.push('level_check'), notes.push(level_check.length ? `Only ${level_check.length} of the level check’s ${lcItems.length} exercises had an unseen one of the same set and difficulty.${level_check.length < need ? ` It needs ${need} to count for the lesson, so it is practice only.` : ''}` : 'No unseen exercises of the level check’s sets were left, so this stop has no level check.');
    const x = { id: `e0000000-0000-4000-8000-${String(stopSeq++).padStart(12, '0')}`, group_id: gid, lesson_id: lesson.id, teacher: teacherRef(me), created_at: isoNow(), removed_at: null, review, fresh, level_check, pass: lesson.practice.level_check.pass, short, notes, missed: Object.fromEntries(review.map((id) => [id, { students: missed[id].students.size, wrong: missed[id].wrong }])) };
    f.stops.push(x);
    return x;
  }
  /** An extra stop as the API shows it (the teacher's own view adds the exercises). */
  function stopOut(x, teacher) {
    const f = flowOf(x.group_id);
    const l = lessonById(x.lesson_id);
    const p = course();
    const out = {
      id: x.id, lesson_id: l.id, lesson: l.number, lesson_title: l.title, number: stopNumber(f, x), group: { id: x.group_id, name: groupById(x.group_id).name }, teacher: x.teacher,
      created_at: x.created_at, removed_at: x.removed_at, state: x.removed_at ? 'not_yet' : groupStateOf(x.group_id, x.id), version: 1,
      review: x.review, fresh: x.fresh, level_check: x.level_check, pass_percent: percent(x.pass), short: x.short, notes: x.notes, ...countsOf(x),
    };
    if (teacher) {
      const ids = [...x.review, ...x.fresh, ...x.level_check];
      const figures = new Set();
      const items = Object.fromEntries(ids.map((id) => {
        const it = p.items[id];
        if (it.figure) figures.add(it.figure);
        if (it.answer_figure) figures.add(it.answer_figure);
        return [id, { ...pick(it, STUDENT_FIELDS), ...pick(it, ANSWER_FIELDS), ...(it.note ? { note: it.note } : {}) }];
      }));
      Object.assign(out, {
        missed: x.missed, items,
        sets: Object.fromEntries([...new Set(ids.map((id) => p.items[id].set))].filter((k) => p.sets[k]).map((k) => [k, p.sets[k]])),
        figures: Object.fromEntries([...figures].filter((k) => p.figures[k]).map((k) => [k, p.figures[k]])),
        passages: {},
      });
    }
    return out;
  }
  /** Two thirds of the lesson's level check, rounded up: the size a stop's level check needs to count for the lesson. */
  function countsOf(x) {
    const need = Math.ceil((lessonById(x.lesson_id).practice.level_check.items.length * 2) / 3);
    return { counts_for_lesson: x.level_check.length > 0 && x.level_check.length >= need, level_check_size: x.level_check.length, level_check_needed: need };
  }
  /** A student's own standing in an extra stop. */
  function stopProgress(cid, x) {
    const practice = {};
    for (const kind of STOP_KINDS) {
      const list = mine(cid, x.id, kind);
      const open = list.find((a) => !a.finished_at);
      const last = open || finished(list).pop();
      const size = { stop_review: x.review, stop_fresh: x.fresh, stop_level_check: x.level_check }[kind].length;
      practice[kind] = last
        ? { status: open ? 'in_progress' : 'done', attempt_id: last.id, final: last.items.filter((id) => last.state[id].final).length, total: last.items.length, correct: last.finished_at ? last.correct : null, percent: last.finished_at ? last.percent : null }
        : { status: 'new', attempt_id: null, final: 0, total: size, correct: null, percent: null };
    }
    const lcs = finished(mine(cid, x.id, 'stop_level_check'));
    const level_check = { best: lcs.length ? Math.max(...lcs.map((a) => a.percent)) : null, passed: lcs.some((a) => a.passed), tries: lcs.length, pass_percent: percent(x.pass) };
    // Without a level check: every part finished (a stop with no exercises at all is never done).
    const done = x.level_check.length ? level_check.passed : STOP_KINDS.some((k) => practice[k].total > 0) && STOP_KINDS.every((k) => practice[k].total === 0 || practice[k].status === 'done');
    return { practice, level_check, done };
  }
  /** The live extra stops of a person's groups. */
  const stopsFor = (gids) => gids.flatMap((g) => liveStops(flowOf(g)));
  /** An extra stop's state for a student: done, open (the group opened it), else locked not_started. */
  function stopState(cid, x) {
    const progress = stopProgress(cid, x);
    if (progress.done) return { state: 'done', lock: null, progress };
    return openedBy(x.group_id).has(x.id) ? { state: 'open', lock: null, progress } : { state: 'locked', lock: 'not_started', progress };
  }

  const groupsOf = (me) => (me.groups || []).filter(isFoundationGroup);

  // --- A student's standing ------------------------------------------
  const mine = (cid, place, kind) => [...attempts.values()].filter((a) => a.client_id === cid && (!place || a.place === place) && (!kind || a.kind === kind));
  const finished = (list) => list.filter((a) => a.finished_at);
  function lessonProgress(cid, l, gids) {
    const pr = l.practice;
    const practice = {};
    for (const kind of ['warm_up', 'classwork', 'homework_core', 'homework_extra', 'level_check', 'extra_practice']) {
      const list = mine(cid, l.id, kind);
      const open = list.find((a) => !a.finished_at);
      const last = open || finished(list).pop();
      if (!last && kind === 'extra_practice') continue;
      practice[kind] = last
        ? { status: open ? 'in_progress' : 'done', attempt_id: last.id, final: last.items.filter((id) => last.state[id].final).length, total: last.items.length, correct: last.finished_at ? last.correct : null, percent: last.finished_at ? last.percent : null }
        : { status: 'new', attempt_id: null, final: 0, total: (kind === 'level_check' ? pr.level_check.items : pr[kind] || []).length, correct: null, percent: null };
    }
    const lcs = finished(mine(cid, l.id, 'level_check'));
    // A passed new level check of one of its extra stops passes the lesson's, unless it came out short.
    const earlierSeen = (x, a) => mine(cid).some((b) => b.id !== a.id && Date.parse(b.started_at) < Date.parse(a.started_at) && b.items.some((id) => a.items.includes(id)));
    const viaStop = stopsFor(gids).filter((x) => x.lesson_id === l.id && countsOf(x).counts_for_lesson).some((x) => finished(mine(cid, x.id, 'stop_level_check')).some((a) => a.passed && !earlierSeen(x, a)));
    const core = new Set(pr.homework_core);
    const finals = new Set(mine(cid, l.id, 'homework_core').flatMap((a) => a.items.filter((id) => a.state[id].final && core.has(id))));
    const due = [...dues.values()].find((d) => gids.includes(d.group_id) && d.kind === 'homework_core' && d.place === l.id);
    return {
      level_check: { best: lcs.length ? Math.max(...lcs.map((a) => a.percent)) : null, passed: lcs.some((a) => a.passed) || viaStop, tries: lcs.length, pass_percent: percent(pr.level_check.pass) },
      homework_core: { final: finals.size, total: core.size },
      practice,
      homework_due_at: due?.due_at ?? null,
      ...(homeworkOff() ? {} : { homework: homeworkProgress(cid, l) }),
    };
  }

  // --- Homework mistakes (spec 43.1) ---------------------------------
  const isEnrolled = (cid) => !Object.values(people).some((p) => p.id === cid && p.status === 'registered');
  const saidNo = (cid) => Object.values(people).some((p) => p.id === cid && p.ai_permission?.allowed === false);
  const makoRequired = (cid) => isEnrolled(cid) && mako() !== 'off' && !saidNo(cid);
  const similarOf = (cid, place) => mine(cid, place, 'homework_similar');
  /** The core homework's exercises by their first final state. */
  function coreFirst(cid, l) {
    const out = new Map();
    for (const a of mine(cid, l.id, 'homework_core')) for (const id of a.items) if (a.state[id].final && !out.has(id)) out.set(id, a.state[id]);
    return out;
  }
  const mistakeIds = (cid, l) => {
    const first = coreFirst(cid, l);
    return l.practice.homework_core.filter((id) => first.has(id) && !isSelf(itemOf(id)) && first.get(id).result !== 'right' && first.get(id).tries >= TRIES);
  };
  function mistakeOut(cid, l, item) {
    const place = `${l.id}/${item}`;
    const rev = revisions.get(`${cid} ${place}`) || {};
    const list = similarOf(cid, place);
    const fin = finished(list);
    const right = fin.filter((a) => a.state[a.items[0]].result === 'right').length;
    const revised = !!rev.opened && (!!rev.explained || !!rev.asked || !makoRequired(cid));
    return {
      item, parts: coreFirst(cid, l).get(item)?.parts ?? [], solution_opened: !!rev.opened, explained: !!rev.explained, asked: !!rev.asked, revised,
      similar_right: right, similar_needed: SIMILAR_NEEDED, similar_tried: fin.length, exhausted: !!rev.exhausted,
      done: revised && (right >= SIMILAR_NEEDED || !!rev.exhausted), attempt_id: list.find((a) => !a.finished_at)?.id ?? null,
    };
  }
  function homeworkProgress(cid, l) {
    const list = mistakeIds(cid, l).map((id) => mistakeOut(cid, l, id));
    const final = coreFirst(cid, l).size;
    const total = l.practice.homework_core.length;
    return {
      final, total, mistakes: list.length, revised: list.filter((m) => m.revised).length,
      similar_done: list.filter((m) => m.similar_right >= SIMILAR_NEEDED || m.exhausted).length,
      ...(homeworkFirst() ? {} : { done: list.filter((m) => m.done).length }),
      similar_right: Object.fromEntries(list.map((m) => [m.item, m.similar_right])),
      exhausted: list.filter((m) => m.exhausted && m.similar_right < SIMILAR_NEEDED).map((m) => m.item),
      done_in_app: final >= total && list.every((m) => m.done), mako_required: makoRequired(cid),
    };
  }
  const nextMidnight = () => `${schoolDay(Date.now() + DAY)}T00:00:00+05:00`;
  const revise = (cid, place, what) => revisions.set(`${cid} ${place}`, { ...revisions.get(`${cid} ${place}`), ...what });

  /** Exercises with their answers, and the sets and figures they need. */
  function withAnswers(ids) {
    const p = course();
    const items = Object.fromEntries(ids.map((id) => [id, { ...pick(p.items[id], STUDENT_FIELDS), ...pick(p.items[id], ANSWER_FIELDS) }]));
    const figs = ids.flatMap((id) => [p.items[id].figure, p.items[id].answer_figure]).filter((f) => f && p.figures[f]);
    return { items, sets: Object.fromEntries(ids.map((id) => [p.items[id].set, p.sets[p.items[id].set]])), figures: Object.fromEntries(figs.map((f) => [f, p.figures[f]])), passages: {} };
  }

  function homeworkOut(me, lessonId) {
    if (me.kind !== 'student') return { status: 403, code: 'students_only' };
    const l = lessonById(lessonId);
    if (!l || homeworkOff()) return { status: 404, code: 'not_found' };
    const ids = mistakeIds(me.id, l);
    return { status: 200, body: { course: COURSE_ID, lesson: l.id, version: 1, progress: homeworkProgress(me.id, l), mistakes: ids.map((id) => mistakeOut(me.id, l, id)), ...(homeworkFirst() ? {} : { mako_next_at: makoRequired(me.id) && mako() === 'limit' ? nextMidnight() : null }), ...withAnswers(ids) } };
  }

  /** The solution, Mako or the next similar problem of one mistake. */
  async function mistakeStep(me, lessonId, item, step) {
    if (me.kind !== 'student') return { status: 403, code: 'students_only' };
    const l = lessonById(lessonId);
    if (!l || homeworkOff() || !mistakeIds(me.id, l).includes(item)) return { status: 404, code: 'not_found' };
    const place = `${l.id}/${item}`;
    if (step === 'solution') {
      revise(me.id, place, { opened: true });
      const set = itemOf(item).set;
      const steps = l.steps.filter((st) => st.sets.some((x) => x.id === set));
      const exampleLines = (le, id) => le.content.steps.flatMap((st) => st.blocks).find((b) => b.type === 'example' && b.item === id)?.lines ?? null;
      const of = (kind, ids) => ids.filter((id) => itemOf(id).set === set).map((id) => ({ item: withAnswers([id]).items[id], kind, hint: l.reveal[id]?.hint ?? null, solution: l.reveal[id]?.solution ?? (kind === 'example' && !homeworkFirst() ? exampleLines(l, id) : null) }));
      const worked = [...of('example', steps.flatMap((st) => st.examples)), ...of('try', steps.flatMap((st) => st.try))];
      const m = mistakeOut(me.id, l, item);
      const all = withAnswers([item, ...worked.map((w) => w.item.id)]);
      return { status: 200, body: { item: all.items[item], parts: m.parts, worked, sets: all.sets, figures: all.figures, passages: {}, mistake: m } };
    }
    if (step === 'mako') {
      if (!isEnrolled(me.id)) return { status: 403, code: 'enrolled_only' };
      if (saidNo(me.id)) return { status: 403, code: 'ai_not_allowed' };
      const kept = revisions.get(`${me.id} ${place}`)?.explained;
      const mode = mako();
      if (mode === 'off') return { status: 503, code: 'tutor_unavailable' };
      if (!kept) {
        if (mode === 'limit') return { status: 429, code: 'tutor_limit', extra: { next_at: nextMidnight() } };
        await new Promise((done) => setTimeout(done, mode === 'slow' ? 8000 : 900));
        if (mode === 'down' || mode === 'busy') {
          revise(me.id, place, { asked: true });
          return { status: 200, body: { explanation: null, thread_id: null, unavailable: mode === 'busy' ? 'tutor_busy' : 'tutor_unavailable', mistake: mistakeOut(me.id, l, item) } };
        }
        const it = itemOf(item);
        const typed = mistakeOut(me.id, l, item).parts.join('; ');
        const text = `You wrote ${typed || 'nothing'}. Let’s look at the exercise again, slowly.\n\n**First, see what is asked.** ${it.text || it.problem}\n\n- Do one small step on each line.\n- Check the sign of every number you move or multiply.\n- Put your answer back in and see if it works.\n\nThe answer is ${it.answer_corrected || it.answer}. Compare it with your line: where do they stop being the same? That is the place to be careful next time.`;
        revise(me.id, place, { explained: text });
      }
      return { status: 200, body: { explanation: revisions.get(`${me.id} ${place}`).explained, thread_id: '7a000000-0000-4000-8000-000000000001', unavailable: null, mistake: mistakeOut(me.id, l, item) } };
    }
    // The next similar problem, chosen as the API does (its homework.go, chooseSimilar).
    const m = mistakeOut(me.id, l, item);
    if (m.attempt_id) return { status: 200, body: { attempt: view(attempts.get(m.attempt_id)), mistake: m } };
    if (m.similar_right >= SIMILAR_NEEDED) return { status: 409, code: 'similar_done' };
    const none = () => (revise(me.id, place, { exhausted: true }), { status: 200, body: { attempt: null, mistake: mistakeOut(me.id, l, item) } });
    if (m.exhausted) return none();
    const it = itemOf(item);
    const rank = (id) => DIFFICULTY[itemOf(id).difficulty] ?? 1;
    const held = reserved();
    const inStops = new Set(stopsFor(groupsOf(me).map((g) => g.id)).flatMap((y) => [...y.review, ...y.fresh, ...y.level_check]));
    const pool = Object.values(course().items).filter((x) => x.set === it.set && x.id !== item && !held.has(x.id) && !inStops.has(x.id) && !x.excluded && markable(x) && !isSelf(x) && rank(x.id) <= rank(item)).map((x) => x.id).sort();
    const seen = new Set(mine(me.id).flatMap((a) => a.items));
    const similar = mine(me.id, null, 'homework_similar').filter((a) => itemOf(a.items[0]).set === it.set);
    const again = pool.filter((id) => similar.some((a) => a.finished_at && a.items[0] === id) && !similar.some((a) => a.items[0] === id && a.state[id].result === 'right'));
    const lastTried = (id) => Math.max(...similar.filter((a) => a.items[0] === id).map((a) => Date.parse(a.started_at)));
    const openOne = (id) => mine(me.id).find((a) => !a.finished_at && a.items.includes(id));
    const order = [...pool.filter((id) => !seen.has(id)).sort((a, b) => rank(b) - rank(a) || a.localeCompare(b)), ...again.sort((a, b) => lastTried(a) - lastTried(b))];
    const next = order.find((id) => !openOne(id));
    if (!next) {
      const blocked = pool.map(openOne).find(Boolean);
      return blocked ? { status: 409, code: 'similar_open', extra: { attempt_id: blocked.id, kind: blocked.kind, place: blocked.place } } : none();
    }
    const a = { id: uuid(), client_id: me.id, kind: 'homework_similar', place, items: [next], state: { [next]: blankState() }, pass: null, started_at: isoNow(), deadline_at: null, finished_at: null, late: false, correct: null, total: null, percent: null, passed: null, due_id: null };
    attempts.set(a.id, a);
    return { status: 200, body: { attempt: view(a), mistake: mistakeOut(me.id, l, item) } };
  }

  const isDone = (p) => p.level_check.passed && p.homework_core.final >= p.homework_core.total;

  /**
   * Every lesson's state for a person: done, open or locked. A group's
   * student opens what any of their groups opens (spec 42.3: started, or the
   * place before it done), else `not_started`; without a group, strictly in
   * order (`previous_lesson`); a free account its first lessons (`enrolled_only`).
   */
  function standing(me, cid = me.id, gidsIn) {
    const teacher = me.kind === 'teacher';
    const gids = gidsIn ?? groupsOf(me).map((g) => g.id);
    const groupLesson = gids.length ? Math.max(...gids.map(furthestStarted)) : 0;
    const opened = new Set(gids.flatMap((g) => [...openedBy(g)]));
    const outsideLessons = new Set(gids.flatMap((g) => placesOf(g).filter((p) => p.kind === 'lesson' && p.state === 'done' && p.done?.outside).map((p) => p.id)));
    const out = new Map();
    let prevDone = true;
    for (const l of lessonList()) {
      const progress = teacher ? null : lessonProgress(cid, l, gids);
      // Taught outside the app (the group's lesson was set past it): nothing owed, it counts as done.
      const outside = !teacher && !free(me) && outsideLessons.has(l.id);
      const done = !teacher && (isDone(progress) || outside);
      let state = 'open';
      let lock = null;
      if (!teacher) {
        if (free(me) && l.number > FREE_LESSONS) (state = 'locked'), (lock = 'enrolled_only');
        else if (done) state = 'done';
        else if (gids.length && !free(me)) {
          // Lesson 1 is always open to a group's students (the owner's decision).
          if (l.number !== 1 && !opened.has(l.id)) (state = 'locked'), (lock = 'not_started');
        } else if (!(l.number === 1 || prevDone)) (state = 'locked'), (lock = 'previous_lesson');
      }
      out.set(l.id, { state, lock, progress, done, outside });
      prevDone = done;
    }
    return { lessons: out, groupLesson, gids, teacher };
  }
  const opened = (st, lessonId) => st.lessons.get(lessonId)?.state !== 'locked';

  function checkProgress(st, cid, kind, place, afterLesson, pass) {
    if (st.teacher) return null;
    const list = mine(cid, place, kind);
    const fin = finished(list);
    const due = [...dues.values()].find((d) => st.gids.includes(d.group_id) && d.kind === kind && d.place === place);
    return { open: opened(st, afterLesson), best: fin.length ? Math.max(...fin.map((a) => a.percent)) : null, passed: fin.some((a) => a.passed), tries: fin.length, attempt_id: list.find((a) => !a.finished_at)?.id ?? null, due_at: due?.due_at ?? null, pass };
  }

  function map(me) {
    const p = course();
    const byId = Object.fromEntries(p.lessons.map((l) => [l.id, l]));
    const st = standing(me);
    const check = (kind, place, items, pass, after) => {
      const pr = checkProgress(st, me.id, kind, place, after, pass);
      if (pr) delete pr.pass;
      return { questions: items.length, pass_percent: percent(pass), time_limit_minutes: timeLimit(items.length), progress: pr };
    };
    return {
      course: { id: COURSE_ID, subject: p.course.subject, level: p.course.level, title: p.course.title, weeks: p.course.weeks, lessons_per_week: p.course.lessons_per_week, lessons: p.course.lessons, units: p.course.units, books: p.course.books },
      version: 1,
      free_lessons: free(me) ? FREE_LESSONS : null,
      group_lesson: st.teacher || !st.groupLesson ? null : st.groupLesson,
      done_lessons: st.teacher ? null : [...st.lessons.values()].filter((x) => x.done).length,
      // The course is the student's own, as the old roadmap was: a Foundation group, or Foundation Math chosen in onboarding.
      yours: !st.teacher && picked(me).includes('math-foundation'),
      group_name: st.teacher ? null : (groupsOf(me)[0]?.name ?? null),
      countries: p.countries.map((c) => ({ id: c.id, name: c.name, code: CODES[c.id] || null, units: c.units })),
      units: p.units.map((u) => ({
        id: u.id, number: u.number, week: u.week, month: u.month, title: u.title, summary: u.summary, stop: { ...u.stop, logo_url: logoUrl(u.stop.university) },
        lessons: u.lessons.map((id) => {
          const l = byId[id];
          const s = st.lessons.get(id);
          const g0 = st.teacher ? null : st.gids[0];
          const extra = st.teacher ? [] : stopsFor(st.gids).filter((x) => x.lesson_id === id).map((x) => ({ id: x.id, number: stopNumber(flowOf(x.group_id), x), title: stopName(stopNumber(flowOf(x.group_id), x), l.number), ...stopState(me.id, x), group_state: groupStateOf(x.group_id, x.id) }));
          return { id, number: l.number, title: l.title, minutes: l.minutes, state: s.state, lock: s.lock, progress: s.progress, group_state: g0 ? groupStateOf(g0, id) : null, extra_stops: extra, taught_outside: !!s.outside };
        }),
        checkpoint: check('checkpoint', u.id, u.checkpoint.items, u.checkpoint.pass, u.lessons[u.lessons.length - 1]),
      })),
      tests: p.tests.map((t) => ({ id: t.id, month: t.month, after_lesson: t.after_lesson, ...check('month_test', t.id, t.items, t.pass, t.after_lesson) })),
      macros: p.macros,
    };
  }

  function lessonOut(me, lessonId, teacher) {
    const p = course();
    const idx = p.lessons.findIndex((l) => l.id === lessonId);
    if (idx < 0) return { status: 404, code: 'not_found' };
    const l = p.lessons[idx];
    const st = teacher ? null : standing(me);
    const s = st?.lessons.get(l.id);
    if (s?.state === 'locked') return { status: 403, code: s.lock === 'enrolled_only' ? 'enrolled_only' : 'lesson_locked', fields: { lock: s.lock } };
    const unit = p.units.find((u) => u.id === l.unit);
    const { content, reveal, teacher: notes, ...plan } = l;
    const examples = new Set(l.steps.flatMap((x) => x.examples));
    const pr = l.practice;
    const ids = [...new Set([...l.steps.flatMap((x) => [...x.examples, ...x.try]), ...pr.warm_up, ...pr.classwork, ...pr.homework_core, ...pr.homework_extra, ...pr.level_check.items])].sort();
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
      sets: Object.fromEntries([...setIds].filter((x) => p.sets[x]).map((x) => [x, p.sets[x]])),
      figures: Object.fromEntries([...new Set(figures)].filter((f) => p.figures[f]).map((f) => [f, p.figures[f]])),
      macros: p.macros,
      state: s?.state === 'done' ? 'done' : 'open',
    };
    if (teacher) Object.assign(body, { teacher: notes, reveal });
    else Object.assign(body, { progress: s.progress, attempts: mine(me.id, l.id).filter((a) => !['checkpoint', 'month_test'].includes(a.kind)).map(brief) });
    return { status: 200, body };
  }

  function revealOf(me, lessonId, itemId) {
    const p = course();
    const l = p.lessons.find((x) => x.id === lessonId);
    if (!l) return { status: 404, code: 'not_found' };
    const s = standing(me).lessons.get(l.id);
    if (s.state === 'locked') return { status: 403, code: s.lock === 'enrolled_only' ? 'enrolled_only' : 'lesson_locked', fields: { lock: s.lock } };
    const help = (l.reveal || {})[itemId];
    const it = p.items[itemId];
    if (!help || !it) return { status: 404, code: 'not_found' };
    return { status: 200, body: { item: itemId, hint: help.hint ?? null, solution: help.solution || [], ...pick(it, ANSWER_FIELDS), answer: it.answer ?? '', answer_figure_svg: it.answer_figure ? p.figures[it.answer_figure] ?? null : null } };
  }

  // --- Attempts --------------------------------------------------------
  const blankState = () => ({ parts: [], tries: 0, result: null, final: false, marks: [], seconds: 0 });

  function brief(a) {
    return { id: a.id, kind: a.kind, place: a.place, started_at: a.started_at, finished_at: a.finished_at, final: a.items.filter((id) => a.state[id].final).length, items: a.items.length, correct: a.finished_at ? a.correct : null, total: a.finished_at ? a.total : null, percent: a.finished_at ? a.percent : null, passed: a.finished_at ? a.passed : null, late: a.late };
  }

  function takeXp(a) {
    const n = a.xpJustAwarded ?? 0;
    a.xpJustAwarded = 0;
    return n;
  }

  function view(a) {
    const p = course();
    const own = OWN_PACE.has(a.kind);
    const figures = new Set();
    const sets = new Set();
    const items = a.items.map((id) => {
      const it = p.items[id];
      const x = a.state[id];
      const iv = pick(it, STUDENT_FIELDS);
      if ((own && (x.final || isSelf(it))) || (!own && a.finished_at)) {
        Object.assign(iv, pick(it, ANSWER_FIELDS));
        if (it.answer_figure) figures.add(it.answer_figure);
      }
      if (it.figure) figures.add(it.figure);
      sets.add(it.set);
      const tries_left = own && !x.final && !isSelf(it) ? TRIES - x.tries : !own && !a.finished_at ? 1 : 0;
      return { item: iv, state: { parts: x.parts, tries: x.tries, tries_left, result: x.result, final: x.final, marks: x.marks, seconds: x.seconds } };
    });
    const due = a.due_id ? dues.get(a.due_id) : null;
    return {
      id: a.id, course: COURSE_ID, kind: a.kind, place: a.place, version: 1, own_pace: own, passages: {}, tries_per_item: own ? TRIES : 1,
      pass_percent: a.pass != null ? percent(a.pass) : null, started_at: a.started_at,
      time_limit_minutes: a.deadline_at ? Math.round((Date.parse(a.deadline_at) - Date.parse(a.started_at)) / 60000) : null,
      deadline_at: a.deadline_at, finished_at: a.finished_at, late: a.late, due_at: due?.due_at ?? null,
      result: a.finished_at ? { correct: a.correct, total: a.total, percent: a.percent, passed: a.passed } : null,
      xp_awarded: takeXp(a),
      items,
      sets: Object.fromEntries([...sets].filter((x) => p.sets[x]).map((x) => [x, p.sets[x]])),
      figures: Object.fromEntries([...figures].filter((f) => p.figures[f]).map((f) => [f, p.figures[f]])),
    };
  }

  /**
   * Exercises a retake or extra practice may use: the lesson's free pool, the
   * exercises of its sets the course names nowhere else (no practice list,
   * worked example or "your turn" of any lesson, no checkpoint or month test).
   */
  function candidates(l) {
    const held = reserved();
    return Object.values(course().items)
      .filter((it) => it.lesson === l.id && !held.has(it.id) && !it.excluded && markable(it) && !isSelf(it))
      .map((it) => it.id)
      .sort();
  }
  /** Every exercise the course names somewhere. */
  function reserved() {
    const p = course();
    return new Set([
      ...p.lessons.flatMap((x) => [...x.practice.warm_up, ...x.practice.classwork, ...x.practice.homework_core, ...x.practice.homework_extra, ...x.practice.level_check.items, ...x.steps.flatMap((st) => [...st.examples, ...st.try])]),
      ...p.units.flatMap((u) => u.checkpoint.items),
      ...p.tests.flatMap((t) => t.items),
    ]);
  }

  function start(me, kind, place) {
    if (me.kind !== 'student') return { status: 403, code: 'students_only' };
    if (!KINDS.includes(kind)) return { status: 422, code: 'invalid_answer', fields: { kind: 'unknown kind' } };
    const st = standing(me);
    let items = [];
    let pass = null;
    let timed = false;
    const lockOf = (lessonId) => {
      const s = st.lessons.get(lessonId);
      return { status: 403, code: s?.lock === 'enrolled_only' ? 'enrolled_only' : 'lesson_locked', fields: { lock: s?.lock ?? 'previous_lesson' } };
    };
    let lesson = null;
    if (STOP_KINDS.includes(kind)) {
      const x = stopsFor(st.gids).find((y) => y.id === place);
      if (!x) return { status: 404, code: 'not_found' };
      if (stopState(me.id, x).state === 'locked') return { status: 403, code: 'lesson_locked', fields: { lock: 'not_started' } };
      items = { stop_review: x.review, stop_fresh: x.fresh, stop_level_check: x.level_check }[kind];
      if (kind === 'stop_level_check') pass = x.pass;
    } else if (kind === 'checkpoint') {
      const u = unitOf(place);
      if (!u || !u.lessons.length) return { status: 404, code: 'not_found' };
      if (!opened(st, u.lessons[u.lessons.length - 1])) return lockOf(u.lessons[u.lessons.length - 1]);
      (items = u.checkpoint.items), (pass = u.checkpoint.pass), (timed = true);
    } else if (kind === 'month_test') {
      const t = testOf(place);
      if (!t) return { status: 404, code: 'not_found' };
      if (!opened(st, t.after_lesson)) return lockOf(t.after_lesson);
      (items = t.items), (pass = t.pass), (timed = true);
    } else {
      lesson = lessonById(place);
      if (!lesson) return { status: 404, code: 'not_found' };
      if (!opened(st, place)) return lockOf(place);
      const pr = lesson.practice;
      items = { warm_up: pr.warm_up, classwork: pr.classwork, homework_core: pr.homework_core, homework_extra: pr.homework_extra, level_check: pr.level_check.items, extra_practice: [] }[kind];
      if (kind === 'level_check') pass = pr.level_check.pass;
    }
    const open = mine(me.id, place, kind).find((a) => !a.finished_at);
    if (open) return { status: 200, body: view(open) };
    const seen = new Set(mine(me.id, place).flatMap((a) => a.items));
    if (!items.length) return { status: 409, code: 'no_items' };
    if (kind === 'stop_level_check' && finished(mine(me.id, place, kind)).length) {
      // A retake swaps each exercise for an unseen one of the same set and difficulty, as the lesson's retakes do.
      const x = stopsFor(st.gids).find((y) => y.id === place);
      const allSeen = new Set(mine(me.id).flatMap((a) => a.items));
      const inStops = new Set(stopsFor(st.gids).flatMap((y) => [...y.review, ...y.fresh, ...y.level_check]));
      const pool = candidates(lessonById(x.lesson_id)).filter((id) => !allSeen.has(id) && !inStops.has(id));
      const used = new Set();
      items = items.map((id) => {
        const it = itemOf(id);
        const swap = pool.find((c) => !used.has(c) && itemOf(c).set === it.set && itemOf(c).difficulty === it.difficulty);
        if (!swap) return id;
        used.add(swap);
        return swap;
      });
    }
    if (kind === 'level_check' && finished(mine(me.id, place, 'level_check')).length) {
      // A retake: each exercise swapped for an unseen one of the same set and difficulty, when there is one.
      const stopItems = new Set(stopsFor(st.gids).flatMap((y) => [...y.review, ...y.fresh, ...y.level_check]));
      const pool = candidates(lesson).filter((id) => !seen.has(id) && !stopItems.has(id));
      const taken = new Set();
      items = items.map((id) => {
        const it = itemOf(id);
        const swap = pool.find((c) => !taken.has(c) && itemOf(c).set === it.set && itemOf(c).difficulty === it.difficulty) ?? pool.find((c) => !taken.has(c) && itemOf(c).set === it.set);
        if (!swap) return id;
        taken.add(swap);
        return swap;
      });
    }
    if (kind === 'extra_practice') {
      const last = finished(mine(me.id, place, 'level_check')).pop();
      const wrongSets = last ? [...new Set(last.items.filter((id) => last.state[id].result !== 'right').map((id) => itemOf(id).set))] : [];
      if (!wrongSets.length) return { status: 409, code: 'no_extra_practice' };
      const stopItems = new Set(stopsFor(st.gids).flatMap((y) => [...y.review, ...y.fresh, ...y.level_check]));
      const pool = candidates(lesson).filter((id) => !last.items.includes(id) && !stopItems.has(id));
      const ordered = [...pool.filter((id) => !seen.has(id)), ...pool.filter((id) => seen.has(id))];
      for (const set of wrongSets) items.push(...ordered.filter((id) => itemOf(id).set === set).slice(0, 3));
      items = items.slice(0, 10);
      if (!items.length) return { status: 409, code: 'no_extra_practice' };
    }
    if (!items.length) return { status: 409, code: 'no_items' };
    if (items.some((id) => !markable(itemOf(id)))) return { status: 409, code: 'not_markable' };
    const due = [...dues.values()].find((d) => st.gids.includes(d.group_id) && d.kind === kind && d.place === place);
    const now = Date.now();
    const a = { id: uuid(), client_id: me.id, kind, place, items: [...items], state: Object.fromEntries(items.map((id) => [id, blankState()])), pass, started_at: new Date(now).toISOString(), deadline_at: timed ? new Date(now + timeLimit(items.length) * 60000).toISOString() : null, finished_at: null, late: false, correct: null, total: null, percent: null, passed: null, due_id: due?.id ?? null };
    attempts.set(a.id, a);
    return { status: 200, body: view(a) };
  }

  const markerDown = () => process.env.MOCK_MARKER === 'off';
  const lessonOfAttempt = (a) => {
    if (['checkpoint', 'month_test'].includes(a.kind)) return null;
    if (STOP_KINDS.includes(a.kind)) return [...flows.values()].flatMap((f) => f.stops).find((x) => x.id === a.place)?.lesson_id ?? null;
    return a.place.split('/')[0]; // a similar problem's place is "<lesson>/<mistake>"
  };

  function logAnswer(a, cid, lessonId, itemId, kind, parts, result, marks) {
    answers.push({ id: answerSeq++, client_id: cid, attempt_id: a?.id ?? null, lesson_id: lessonId, item_id: itemId, kind, parts, result, marks, fast: false, at: isoNow() });
  }

  function finish(a, login) {
    a.finished_at = isoNow();
    const counted = a.items.filter((id) => !isSelf(itemOf(id)));
    a.total = counted.length;
    a.correct = counted.filter((id) => a.state[id].result === 'right').length;
    a.percent = a.total ? Math.round((100 * a.correct) / a.total) : 0;
    if (!OWN_PACE.has(a.kind)) a.passed = a.correct >= (a.pass ?? 0) * a.total - 1e-9;
    if (a.deadline_at && Date.parse(a.finished_at) > Date.parse(a.deadline_at)) a.late = true;
    if (login && award && a.kind !== 'homework_similar') { // similar problems earn no XP (spec 43.1)
      const first = finished(mine(a.client_id, a.place, a.kind)).length === 1;
      const amount = (a.kind === 'month_test' ? 30 : 15) + a.correct + (a.kind === 'level_check' && a.passed ? 20 : 0);
      if (first) award(login, { source_key: `foundation:${a.kind}:${a.place}`, title: 'Foundation practice', amount, metrics: { right_answers: a.correct, finished: 1 } });
      // As the API: only the response of the request that finished the attempt says the XP it earned.
      a.xpJustAwarded = first ? amount : 0;
    }
  }

  function check(me, a, itemId, body) {
    if (!OWN_PACE.has(a.kind)) return { status: 409, code: 'not_own_pace' };
    if (a.finished_at) return { status: 409, code: 'attempt_finished' };
    if (!a.items.includes(itemId)) return { status: 404, code: 'not_found' };
    const it = itemOf(itemId);
    const x = a.state[itemId];
    if (x.final) return { status: 409, code: 'item_final' };
    if (isSelf(it)) return { status: 409, code: 'self_item' };
    const bad = badParts(it, body.parts);
    if (bad) return bad;
    if (markerDown()) return { status: 503, code: 'marker_unavailable' };
    const m = marker.mark(it, body.parts);
    Object.assign(x, { parts: body.parts, result: m.result, marks: m.parts });
    if (m.result === 'wrong') x.tries++;
    if (m.result === 'right' || x.tries >= TRIES) x.final = true;
    logAnswer(a, me.id, lessonOfAttempt(a), itemId, a.kind, body.parts, m.result, m.parts);
    if (a.items.every((id) => a.state[id].final)) finish(a, me.login);
    return { status: 200, body: view(a) };
  }

  function selfCheck(me, a, itemId, body) {
    if (!OWN_PACE.has(a.kind)) return { status: 409, code: 'not_own_pace' };
    if (a.finished_at) return { status: 409, code: 'attempt_finished' };
    if (!a.items.includes(itemId)) return { status: 404, code: 'not_found' };
    if (!isSelf(itemOf(itemId))) return { status: 409, code: 'not_self_item' };
    const x = a.state[itemId];
    if (x.final) return { status: 409, code: 'item_final' };
    if (typeof body.right !== 'boolean') return { status: 422, code: 'invalid_answer', fields: { right: 'say true or false' } };
    Object.assign(x, { result: body.right ? 'right' : 'wrong', final: true });
    logAnswer(a, me.id, lessonOfAttempt(a), itemId, 'self', [], x.result, []);
    if (a.items.every((id) => a.state[id].final)) finish(a, me.login);
    return { status: 200, body: view(a) };
  }

  function badParts(it, parts, blank = false) {
    const want = it.input?.parts?.length ?? 0;
    if (!Array.isArray(parts) || parts.length !== want) return { status: 422, code: 'invalid_answer', fields: { parts: `give ${want} part(s)` } };
    for (const [i, p] of parts.entries()) {
      if (typeof p !== 'string' || p.length > 200) return { status: 422, code: 'invalid_answer', fields: { [`parts.${i}`]: 'at most 200 characters' } };
      if (!blank && !p.trim()) return { status: 422, code: 'invalid_answer', fields: { [`parts.${i}`]: 'type an answer' } };
    }
    return null;
  }

  function save(a, body) {
    if (OWN_PACE.has(a.kind)) return { status: 409, code: 'not_a_test' };
    if (a.finished_at) return { status: 409, code: 'attempt_finished' };
    for (const [id, parts] of Object.entries(body.answers || {})) {
      if (!a.items.includes(id)) return { status: 422, code: 'invalid_answer', fields: { [`answers.${id}`]: 'not in this test' } };
      if (parts.length) {
        const bad = badParts(itemOf(id), parts, true);
        if (bad) return bad;
      }
      a.state[id].parts = parts;
    }
    for (const [id, s] of Object.entries(body.seconds || {})) {
      if (!a.items.includes(id) || !Number.isInteger(s) || s < 0 || s > 21600) return { status: 422, code: 'invalid_answer', fields: { [`seconds.${id}`]: '0 to 21600' } };
      a.state[id].seconds = s;
    }
    return null;
  }

  function submit(me, a, body) {
    if (OWN_PACE.has(a.kind)) return { status: 409, code: 'not_a_test' };
    if (a.finished_at) return { status: 200, body: view(a) };
    const bad = save(a, body || {});
    if (bad) return bad;
    if (markerDown()) return { status: 503, code: 'marker_unavailable' };
    for (const id of a.items) {
      const x = a.state[id];
      const it = itemOf(id);
      if (isSelf(it)) Object.assign(x, { result: 'blank', final: true });
      else if (!x.parts.length || x.parts.every((p) => !p.trim())) Object.assign(x, { result: 'blank', marks: [], final: true });
      else {
        const m = marker.mark(it, x.parts);
        Object.assign(x, { result: m.result, marks: m.parts, final: true });
      }
      logAnswer(a, me.id, lessonOfAttempt(a), id, a.kind, x.parts, x.result, x.marks);
    }
    finish(a, me.login);
    return { status: 200, body: view(a) };
  }

  function tryCheck(me, lessonId, itemId, body) {
    const l = lessonById(lessonId);
    if (!l) return { status: 404, code: 'not_found' };
    const s = standing(me).lessons.get(l.id);
    if (s.state === 'locked') return { status: 403, code: s.lock === 'enrolled_only' ? 'enrolled_only' : 'lesson_locked', fields: { lock: s.lock } };
    if (!l.steps.some((x) => x.try.includes(itemId))) return { status: 404, code: 'not_found' };
    const it = itemOf(itemId);
    if (!markable(it)) return { status: 409, code: 'not_markable' };
    if (isSelf(it)) return { status: 409, code: 'self_item' };
    const bad = badParts(it, body.parts);
    if (bad) return bad;
    if (markerDown()) return { status: 503, code: 'marker_unavailable' };
    const m = marker.mark(it, body.parts);
    if (me.kind === 'student') logAnswer(null, me.id, lessonId, itemId, 'try', body.parts, m.result, m.parts);
    return { status: 200, body: { item: itemId, result: m.result, parts: m.parts } };
  }

  // --- Made-up classmates' work, so a teacher's table has something in it --
  let matesMade = false;
  function makeMates() {
    if (matesMade) return;
    matesMade = true;
    const ls = lessonList();
    roster.forEach(([cid], i) => {
      const doneCount = [2, 1, 1, 0, 0][i] ?? 0;
      const fill = (a, rightIf) => {
        for (const [k, id] of a.items.entries()) {
          const it = itemOf(id);
          if (isSelf(it)) Object.assign(a.state[id], { result: 'right', final: true });
          else {
            const right = rightIf(k);
            const parts = right ? marker.answerParts(it.answer_corrected || it.answer || '', it.input?.parts?.length ?? 1) : (it.input?.parts ?? [{}]).map(() => '0');
            const m = marker.mark(it, parts);
            Object.assign(a.state[id], { parts, result: m.result, marks: m.parts, tries: m.result === 'right' || !OWN_PACE.has(a.kind) ? 0 : 2, final: true, seconds: 40 + ((k * 17 + i * 11) % 90) });
            answers.push({ id: answerSeq++, client_id: cid, attempt_id: a.id, lesson_id: a.place, item_id: id, kind: a.kind, parts, result: m.result, marks: m.parts, fast: false, at: a.started_at });
          }
        }
      };
      const make = (kind, l, rightIf, daysAgo) => {
        const items = kind === 'level_check' ? l.practice.level_check.items : l.practice[kind];
        if (!items.length) return;
        const t = Date.now() - daysAgo * DAY;
        const a = { id: uuid(), client_id: cid, kind, place: l.id, items: [...items], state: Object.fromEntries(items.map((id) => [id, blankState()])), pass: kind === 'level_check' ? l.practice.level_check.pass : null, started_at: new Date(t - 1800e3).toISOString(), deadline_at: null, finished_at: null, late: false, correct: null, total: null, percent: null, passed: null, due_id: null };
        fill(a, rightIf);
        attempts.set(a.id, a);
        finish(a, null);
        a.finished_at = new Date(t).toISOString();
      };
      ls.slice(0, doneCount).forEach((l, k) => {
        make('homework_core', l, () => true, 6 - k * 2);
        make('level_check', l, () => true, 5 - k * 2);
      });
      const next = ls[doneCount];
      if (next && i % 2 === 1) {
        make('classwork', next, (k) => k % 2 === 0, 1);
        make('level_check', next, (k) => k === 0, 1);
        // Homework with mistakes: the first one revised already (the last of its similar problems was missing), the rest to do.
        make('homework_core', next, () => false, 1);
        const [first, ...others] = mistakeIds(cid, next);
        if (first && others.length) revise(cid, `${next.id}/${first}`, { opened: true, explained: 'Made up.', exhausted: true });
      }
    });
  }

  // --- Teachers --------------------------------------------------------
  function dueOut(d) {
    const p = course();
    const kindTitle = d.kind === 'homework_core' ? `Lesson ${lessonById(d.place)?.number} homework: ${lessonById(d.place)?.title}` : d.kind === 'checkpoint' ? `Stop ${unitOf(d.place)?.number} checkpoint` : `Month ${testOf(d.place)?.month} test`;
    const students = rosterOf(d.group_id).map((s) => {
      const fin = finished(mine(s.client_id, d.place, d.kind)).filter((a) => Date.parse(a.started_at) >= Date.parse(d.created_at) - DAY * 30)[0];
      return { client_id: s.client_id, finished_at: fin?.finished_at ?? null, on_time: !!fin && Date.parse(fin.finished_at) <= Date.parse(d.due_at) };
    });
    void p;
    return { id: d.id, kind: d.kind, place: d.place, title: kindTitle, due_at: d.due_at, teacher_id: d.teacher_id, done: students.filter((s) => s.finished_at).length, on_time: students.filter((s) => s.on_time).length, students };
  }

  function groupOut(gid) {
    makeMates();
    const p = course();
    const students = rosterOf(gid).map((s) => {
      const person = s.login ? people[s.login] : { kind: 'student', status: 'enrolled', id: s.client_id, groups: [groupById(gid)] };
      const st = standing(person, s.client_id, [gid]);
      const cell = (kind, place) => {
        const fin = finished(mine(s.client_id, place, kind));
        return { best: fin.length ? Math.max(...fin.map((a) => a.percent)) : null, passed: fin.some((a) => a.passed), tries: fin.length };
      };
      return {
        client_id: s.client_id, first_name: s.first_name, last_name: s.last_name,
        done_lessons: [...st.lessons.values()].filter((x) => x.done).length,
        extra_stops: Object.fromEntries(liveStops(flowOf(gid)).map((x) => { const y = stopState(s.client_id, x); return [x.id, { state: y.state, lock: y.lock, practice: y.progress.practice, level_check: y.progress.level_check }]; })),
        lessons: p.lessons.map((l) => { const x = st.lessons.get(l.id); return { state: x.state, lock: x.lock, taught_outside: !!x.outside, level_check_best: x.progress.level_check.best, level_check_passed: x.progress.level_check.passed, level_check_tries: x.progress.level_check.tries, homework_core: x.progress.homework_core, ...(x.progress.homework ? { homework: x.progress.homework } : {}) }; }),
        checkpoints: Object.fromEntries(p.units.map((u) => [u.id, cell('checkpoint', u.id)])),
        tests: Object.fromEntries(p.tests.map((t) => [t.id, cell('month_test', t.id)])),
      };
    });
    const g = groupById(gid);
    return {
      group: { id: gid, name: g.name }, course: COURSE_ID, version: 1, position: position(gid), flow: flowOut(gid),
      extra_stops: liveStops(flowOf(gid)).map((x) => stopOut(x, false)),
      lessons: p.lessons.map((l) => ({ id: l.id, number: l.number, title: l.title, unit: l.unit, level_check_pass_percent: percent(l.practice.level_check.pass), homework_core: l.practice.homework_core.length, group_state: groupStateOf(gid, l.id) })),
      units: p.units.map((u) => ({ id: u.id, number: u.number, title: u.title, lessons: u.lessons, pass_percent: percent(u.checkpoint.pass) })),
      tests: p.tests.map((t) => ({ id: t.id, month: t.month, after_lesson: t.after_lesson, pass_percent: percent(t.pass) })),
      students,
      due_dates: [...dues.values()].filter((d) => d.group_id === gid).sort((a, b) => a.due_at.localeCompare(b.due_at)).map(dueOut),
    };
  }

  function studentWork(gid, cid) {
    makeMates();
    const s = rosterOf(gid).find((x) => x.client_id === cid);
    if (!s) return { status: 404, code: 'not_found' };
    const p = course();
    const list = mine(cid).sort((a, b) => a.started_at.localeCompare(b.started_at));
    const logged = answers.filter((x) => x.client_id === cid).slice(-500).reverse();
    const ids = new Set([...list.flatMap((a) => a.items), ...logged.map((x) => x.item_id)]);
    const items = {};
    const sets = new Set();
    const figures = new Set();
    for (const id of ids) {
      const it = p.items[id];
      if (!it) continue;
      items[id] = { ...pick(it, STUDENT_FIELDS), ...pick(it, ANSWER_FIELDS), ...(it.note ? { note: it.note } : {}) };
      sets.add(it.set);
      if (it.figure) figures.add(it.figure);
      if (it.answer_figure) figures.add(it.answer_figure);
    }
    return {
      status: 200,
      body: {
        student: { client_id: cid, first_name: s.first_name, last_name: s.last_name },
        attempts: list.map((a) => ({ ...brief(a), version: 1, deadline_at: a.deadline_at, item_ids: a.items, states: Object.fromEntries(a.items.map((id) => { const x = a.state[id]; return [id, { ...x, tries_left: 0 }]; })) })),
        answers: logged.map(({ client_id: _c, ...x }) => x),
        items,
        sets: Object.fromEntries([...sets].filter((x) => p.sets[x]).map((x) => [x, p.sets[x]])),
        figures: Object.fromEntries([...figures].filter((f) => p.figures[f]).map((f) => [f, p.figures[f]])),
      },
    };
  }

  /** Answers the Foundation paths; false for any other. */
  return function route(urlIn, req, res, me, { json, err, body = {} }) {
    // The generic course paths (spec 42.1) are the same handlers: /v1/me/courses/<id>/… is /v1/me/foundation/… for this course.
    let url = urlIn;
    let generic = false;
    let g0;
    if (url === '/v1/me/courses' && req.method === 'GET') {
      if (process.env.MOCK_FOUNDATION === 'off') return json(res, 200, { courses: [] }), true;
      const mp = map(me);
      return json(res, 200, { courses: [{ id: COURSE_ID, subject: mp.course.subject, level: mp.course.level, title: mp.course.title, version: 1, lessons: mp.course.lessons, units: mp.course.units, web_path: '/foundation', yours: mp.yours, group_name: mp.group_name, group_lesson: mp.group_lesson, done_lessons: mp.done_lessons, free_lessons: mp.free_lessons }] }), true;
    }
    if ((g0 = url.match(/^\/v1\/(me|teacher)\/courses\/([^/]+)(\/.*)?$/)) || (g0 = url.match(/^\/v1\/(teacher\/groups\/\d+)\/courses\/([^/]+)(\/.*)?$/))) {
      if (decodeURIComponent(g0[2]) !== COURSE_ID) return err(res, 404, 'not_found', 'no such course'), true;
      url = `/v1/${g0[1]}/foundation${g0[3] || ''}`;
      generic = true;
    }
    const isTeacherGroup = /^\/v1\/teacher\/groups\/\d+\/foundation/.test(url);
    if (!url.startsWith('/v1/me/foundation') && !url.startsWith('/v1/teacher/foundation') && !isTeacherGroup) return false;
    if (process.env.MOCK_FOUNDATION === 'off') return err(res, 404, 'not_found', 'not found'), true;
    const WORDS = { enrolled_only: 'this lesson is open to enrolled students only', lesson_locked: 'finish the lesson before, or wait for your group to reach it', marker_unavailable: 'marking is not available; try again later', not_found: 'not found' };
    // An error with the fields that are wrong (the mock's err() takes headers, not fields).
    const fail = (status, code, message, fields, extra) => {
      if (!fields && !extra) return err(res, status, code, message);
      res.writeHead(status, { 'content-type': 'application/json', ...(extra?.next_at ? { 'Retry-After': String(Math.ceil((Date.parse(extra.next_at) - Date.now()) / 1000)) } : {}) });
      res.end(JSON.stringify({ error: { code, message, request_id: 'req_demo', ...(fields ? { fields } : {}), ...extra } }));
    };
    const send = (r) => (r.status === 200 ? json(res, 200, r.body) : fail(r.status, r.code, WORDS[r.code] || r.code.replace(/_/g, ' '), r.fields, r.extra));
    const method = req.method;
    let m;

    // Teachers.
    if ((m = url.match(/^\/v1\/teacher\/foundation\/lessons\/([^/]+)$/)) && method === 'GET') {
      if (me.kind !== 'teacher') return err(res, 403, 'forbidden', 'only teachers see the teacher’s lesson'), true;
      return send(lessonOut(me, decodeURIComponent(m[1]), true)), true;
    }
    if (url === '/v1/teacher/foundation/today' && method === 'GET') {
      if (me.kind !== 'teacher') return err(res, 403, 'forbidden', 'not a teacher'), true;
      return json(res, 200, { date: schoolDay(), groups: groupsOf(me).map((g) => ({ group: { id: g.id, name: g.name }, course: COURSE_ID, position: position(g.id) })) }), true;
    }
    if ((m = url.match(/^\/v1\/teacher\/groups\/(\d+)\/foundation(\/position|\/students\/(\d+)|\/due-dates(?:\/([^/]+))?|\/flow(?:\/(start|done|extra-stops|undo|lesson\/preview|lesson))?|\/extra-stops\/([^/]+))?$/))) {
      const gid = Number(m[1]);
      if (!groupById(gid)) return err(res, 404, 'not_found', 'no such group'), true;
      if (!teaches(me, gid)) return err(res, 403, 'forbidden', 'not your group'), true;
      if (!isFoundationGroup(groupById(gid))) return generic ? err(res, 409, 'not_course_group', 'this group studies another course') : err(res, 409, 'not_foundation_group', 'this group studies another course'), true;
      const sub = m[2] || '';
      if (!sub && method === 'GET') return json(res, 200, groupOut(gid)), true;
      // The old one tap ("Today is lesson N") is retired: the lesson flow sets the group's place.
      if (sub === '/position' && method === 'PUT') return err(res, 410, 'position_retired', 'the lesson flow sets the group’s place: start learning, confirm done'), true;
      if (sub === '/flow' && method === 'GET') return json(res, 200, flowOut(gid)), true;
      if (m[5] && method === 'POST') {
        const n = nextOf(gid);
        const act = (action, place) => {
          const a = { id: actionSeq++, action, place, teacher: teacherRef(me), by_migration: false, at: isoNow(), undoes: null, undone_at: null };
          flowOf(gid).actions.push(a);
          return a;
        };
        if (m[5] === 'lesson' || m[5] === 'lesson/preview') {
          if (typeof body.lesson !== 'string' || !body.lesson) return fail(422, 'invalid_answer', 'no lesson', { lesson: 'the lesson to set' }), true;
          return send(lessonChange(gid, body.lesson, body.reason, me, m[5] === 'lesson')), true;
        }
        if (m[5] === 'start') {
          if (typeof body.place !== 'string' || !body.place) return fail(422, 'invalid_answer', 'no place', { place: 'the place to start' }), true;
          if (body.place !== n.start) return err(res, 409, 'place_not_ready', 'a place before it is not done, or another is learning'), true;
          act('start', body.place);
          const pl = n.ps.find((x) => x.id === body.place);
          notifyGroup(gid, pl.kind === 'lesson' ? `${pl.title} started` : `${pl.title} started`, pl.kind === 'lesson' ? `/foundation/lessons/${pl.id}` : `/foundation/extra-stops/${pl.id}`);
          return json(res, 200, flowOut(gid)), true;
        }
        if (m[5] === 'done') {
          if (typeof body.place !== 'string' || !body.place) return fail(422, 'invalid_answer', 'no place', { place: 'the place learning' }), true;
          if (body.place !== n.done) return err(res, 409, 'place_not_learning', 'that place is not learning'), true;
          act('done', body.place);
          return json(res, 200, flowOut(gid)), true;
        }
        if (m[5] === 'extra-stops') {
          if (typeof body.after !== 'string' || !body.after) return fail(422, 'invalid_answer', 'no place', { after: 'the place it follows' }), true;
          if (body.after !== n.extra_stop_after) return err(res, 409, 'extra_stop_not_here', 'an extra stop can’t go there now'), true;
          const after = n.ps.find((x) => x.id === body.after);
          const lesson = lessonById(after.lesson_id);
          const x = buildStop(gid, lesson, me);
          act('extra_stop', x.id);
          notifyGroup(gid, `Extra stop after lesson ${lesson.number}: ${lesson.title}`, `/foundation/extra-stops/${x.id}`);
          return json(res, 200, { flow: flowOut(gid), extra_stop: stopOut(x, false) }), true;
        }
        if (m[5] === 'undo') {
          if (!Number.isInteger(body.action)) return fail(422, 'invalid_answer', 'no action', { action: 'the action to undo (next.undo.id)' }), true;
          if (!n.undo) return err(res, 409, 'nothing_to_undo', 'nothing to undo'), true;
          // The action named must be the last one (the API's review: the id is required).
          if (body.action !== n.undo.id) return err(res, 409, 'flow_changed', 'the flow changed: read it again'), true;
          n.undo.undone_at = isoNow();
          n.undo.needs_review = false; // an undone jump leaves the review
          const a = act('undo', n.undo.place);
          a.undoes = n.undo.id;
          if (n.undo.action === 'extra_stop') {
            const x = flowOf(gid).stops.find((y) => y.id === n.undo.place);
            if (x) x.removed_at = n.undo.undone_at;
          }
          return json(res, 200, flowOut(gid)), true;
        }
      }
      if (m[6] && method === 'GET') {
        const x = flowOf(gid).stops.find((y) => y.id === decodeURIComponent(m[6]));
        if (!x) return err(res, 404, 'not_found', 'no such extra stop'), true;
        return json(res, 200, stopOut(x, true)), true;
      }
      if (m[3] && method === 'GET') return send(studentWork(gid, Number(m[3]))), true;
      if (sub === '/due-dates' && method === 'POST') {
        const ok = { homework_core: (x) => lessonById(x), checkpoint: (x) => unitOf(x), month_test: (x) => testOf(x) }[body.kind];
        if (!ok) return fail(422, 'invalid_answer', 'unknown kind', { kind: 'homework_core, checkpoint or month_test' }), true;
        if (!ok(body.place)) return fail(422, 'invalid_answer', 'no such place', { place: 'not in the course' }), true;
        if (!body.due_at || !(Date.parse(body.due_at) > Date.now())) return fail(422, 'invalid_answer', 'the due date must be in the future', { due_at: 'must be in the future' }), true;
        let d = [...dues.values()].find((x) => x.group_id === gid && x.kind === body.kind && x.place === body.place);
        if (!d) (d = { id: `d0000000-0000-4000-8000-${String(dues.size + 1).padStart(12, '0')}`, group_id: gid, kind: body.kind, place: body.place, created_at: isoNow() }), dues.set(d.id, d);
        Object.assign(d, { due_at: new Date(body.due_at).toISOString(), teacher_id: me.id });
        const out = dueOut(d);
        for (const s of rosterOf(gid)) if (s.login && notify) notify(s.login, { kind: 'assignment', title: `Due: ${out.title}`, body: `${groupById(gid).name}. Due ${new Date(Date.parse(d.due_at) + 5 * 3600e3).toUTCString().slice(5, 22)}`, link: '/foundation' });
        return json(res, 200, out), true;
      }
      if (m[4] && sub.startsWith('/due-dates') && method === 'DELETE') {
        const d = dues.get(m[4]);
        if (!d || d.group_id !== gid) return err(res, 404, 'not_found', 'no such due date'), true;
        dues.delete(d.id);
        return json(res, 204), true;
      }
      return err(res, 405, 'method_not_allowed', method), true;
    }

    // Students. The student paths keep out registered students without a phone, as the API's RequireContent.
    if (me.kind === 'student' && me.status === 'registered' && !me.phone) return err(res, 403, 'phone_required', 'prove a phone number first'), true;
    if (url === '/v1/me/foundation' && method === 'GET') return json(res, 200, map(me)), true;
    if ((m = url.match(/^\/v1\/me\/foundation\/lessons\/([^/]+)$/)) && method === 'GET') return send(lessonOut(me, decodeURIComponent(m[1]), false)), true;
    if ((m = url.match(/^\/v1\/me\/foundation\/lessons\/([^/]+)\/items\/([^/]+)\/reveal$/)) && method === 'GET') return send(revealOf(me, decodeURIComponent(m[1]), decodeURIComponent(m[2]))), true;
    if ((m = url.match(/^\/v1\/me\/foundation\/lessons\/([^/]+)\/items\/([^/]+)\/check$/)) && method === 'POST') return send(tryCheck(me, decodeURIComponent(m[1]), decodeURIComponent(m[2]), body)), true;
    if ((m = url.match(/^\/v1\/me\/foundation\/lessons\/([^/]+)\/homework$/)) && method === 'GET') return send(homeworkOut(me, decodeURIComponent(m[1]))), true;
    if ((m = url.match(/^\/v1\/me\/foundation\/lessons\/([^/]+)\/homework\/mistakes\/([^/]+)\/(solution|mako|similar)$/)) && method === 'POST') return void mistakeStep(me, decodeURIComponent(m[1]), decodeURIComponent(m[2]), m[3]).then(send), true;
    if (url === '/v1/me/foundation/preview' && method === 'POST') {
      const kinds = ['number', 'expression', 'solutions', 'interval', 'pairs', 'values', 'line', 'points', 'sign', 'yesno'];
      if (!kinds.includes(body.kind) || typeof body.text !== 'string' || body.text.length > 200) return fail(422, 'invalid_answer', 'unknown kind or too long', { kind: 'unknown' }), true;
      if (markerDown()) return err(res, 503, 'marker_unavailable', 'marking is not available'), true;
      return json(res, 200, marker.read(body.kind, body.text)), true;
    }
    if ((m = url.match(/^\/v1\/me\/foundation\/extra-stops\/([^/]+)$/)) && method === 'GET') {
      const st = standing(me);
      const x = stopsFor(st.gids).find((y) => y.id === decodeURIComponent(m[1]));
      if (!x) return err(res, 404, 'not_found', 'not an extra stop of your groups'), true;
      const y = stopState(me.id, x);
      const l = lessonById(x.lesson_id);
      const n = stopNumber(flowOf(x.group_id), x);
      return json(res, 200, { id: x.id, lesson_id: l.id, lesson: l.number, lesson_title: l.title, number: n, group: { id: x.group_id, name: groupById(x.group_id).name }, state: y.state, lock: y.lock, group_state: groupStateOf(x.group_id, x.id), review: x.review.length, fresh: x.fresh.length, level_check: x.level_check.length, pass_percent: percent(x.pass), ...countsOf(x), progress: y.progress, attempts: mine(me.id, x.id).map(brief) }), true;
    }
    if (url === '/v1/me/foundation/attempts' && method === 'POST') return send(start(me, body.kind, body.place)), true;
    if ((m = url.match(/^\/v1\/me\/foundation\/attempts\/([^/]+)(\/items\/([^/]+)\/(check|self)|\/answers|\/submit)?$/))) {
      if (me.kind !== 'student') return err(res, 403, 'students_only', 'only students practise'), true;
      const a = attempts.get(m[1]);
      if (!a || a.client_id !== me.id) return err(res, 404, 'not_found', 'no such attempt'), true;
      if (!m[2] && method === 'GET') return json(res, 200, view(a)), true;
      if (m[4] === 'check' && method === 'POST') return send(check(me, a, decodeURIComponent(m[3]), body)), true;
      if (m[4] === 'self' && method === 'POST') return send(selfCheck(me, a, decodeURIComponent(m[3]), body)), true;
      if (m[2] === '/answers' && method === 'PUT') {
        const bad = save(a, body);
        return send(bad || { status: 200, body: view(a) }), true;
      }
      if (m[2] === '/submit' && method === 'POST') return send(submit(me, a, body)), true;
    }
    return err(res, 404, 'not_found', 'not found'), true;
  };
};
