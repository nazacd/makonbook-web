import { useEffect, useState, useRef, useCallback } from 'react';
import { ArrowLeft, ArrowRight, Clock3, ListChecks } from 'lucide-react';
import { Link, useMatch, useParams, useSearchParams } from 'react-router';
import { request, pendingKey, type Subject, type Result } from '@/api/placement';
import { LEVEL_LABEL } from '@/api/roadmaps';
import { Wordmark } from '@/components/brand/Logo';
import { PlacementRun, type Attempt } from './PlacementRun';
import { forgetCalculator } from '@/lib/practice/calculator-state';
import { useTitle } from '@/lib/title';

const primary = 'rounded-full bg-primary text-on-primary px-6 py-3 font-bold disabled:opacity-50';
const field = 'block w-full mt-1 rounded-xl bg-surface border border-line-strong p-3 text-ink';
type Section = Pick<Attempt, 'questions' | 'calculator' | 'total' | 'hasNext'> & { remaining: number };
// The online page also offers the full test: Reading and Writing, then Math,
// as in the SAT. They are two checks to the API, one after the other with the
// same details; `done` keeps the finished ones until the last is over.
type Choice = Subject | 'full';
type Part = { subject: Subject; ticket: string; result: Result };
type Full = { values: Record<string, string>; done: Part[] };
function Report({ data }: { data: NonNullable<Result['breakdown']> }) {
  const { first, second, topics } = data;
  const correct = first.correct + second.correct,
    blank = first.blank + second.blank;
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-2">
        {[
          ['Correct', correct],
          ['Incorrect', first.total + second.total - correct - blank],
          ['Skipped', blank],
        ].map(([k, v]) => (
          <div key={k} className="rounded-xl border border-line bg-surface p-3 text-center text-sm">
            {k}
            <b className="block text-2xl">{v}</b>
          </div>
        ))}
      </div>
      {Object.entries(topics).map(([name, t]) => (
        <div key={name}>
          <div className="flex justify-between gap-3 font-bold">
            <span>{name}</span>
            <span>
              {t.correct}/{t.total}
            </span>
          </div>
          <progress className="w-full accent-primary" value={t.correct} max={t.total} />
        </div>
      ))}
      {second.total > 0 && (
        <p className="text-sm text-ink-2">
          Without calculator · {first.correct}/{first.total} correct
          <br />
          Calculator allowed · {second.correct}/{second.total} correct
        </p>
      )}
    </div>
  );
}
const topics = {
  math: { title: 'Math', skills: 'Algebra, problem solving, geometry and trigonometry' },
  english: { title: 'English', skills: 'Reading comprehension, vocabulary, grammar and editing' },
  full: { title: 'Full test', skills: 'English first, then Math, as in the real SAT: an estimated score out of 1600' },
};

function Artwork({ subject }: { subject: Choice }) {
  if (subject === 'full')
    return (
      <div className="grid grid-cols-2">
        <Artwork subject="english" />
        <Artwork subject="math" />
      </div>
    );
  return (
    <img
      alt=""
      src={'/placement/' + subject + '.svg'}
      width="460"
      height="194"
      className={'w-full object-contain ' + (subject === 'math' ? 'bg-[#eae2fc]' : 'bg-[#ffebcb]')}
    />
  );
}

function Details({ subject }: { subject?: Choice }) {
  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm font-bold text-ink-2">
      <span className="inline-flex items-center gap-2">
        <ListChecks size={18} aria-hidden />
        {subject === 'math' ? 38 : subject === 'english' ? 27 : subject === 'full' ? 65 : 50} questions
      </span>
      <span className="inline-flex items-center gap-2">
        <Clock3 size={17} aria-hidden />
        {subject === 'english' ? 32 : subject === 'full' ? 92 : 60} minutes
      </span>
    </div>
  );
}

function SubjectPicker({ online }: { online: boolean }) {
  const choices: Choice[] = online ? ['math', 'english', 'full'] : ['math', 'english'];
  return (
    <section className="mx-auto max-w-5xl px-5 py-6 sm:py-14">
      <div className="flex flex-col items-center gap-3 text-center sm:gap-4">
        <h1 className="text-[clamp(1.65rem,8vw,2.25rem)] font-extrabold tracking-tight sm:text-5xl">Choose your subject</h1>
        <p className="max-w-lg text-base text-ink-2 sm:text-lg">
          {online
            ? 'Take one section for an estimated SAT score out of 800, or the full test for both, and a recommended starting level.'
            : 'Take one section to get your estimated SAT score out of 800 and a recommended starting level.'}
        </p>
        {!online && <Details />}
      </div>
      <div className="mx-auto mt-5 grid max-w-4xl gap-4 sm:mt-10 sm:grid-cols-2 sm:gap-7">
        {choices.map((id) => (
          <Link
            key={id}
            to={'?topic=' + id}
            className={
              'group flex flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-sm transition hover:border-accent hover:shadow-md' +
              (id === 'full' ? ' sm:col-span-2' : '')
            }
          >
            <div className="w-full overflow-hidden">
              <div className="motion-safe:transition-transform motion-safe:duration-500 motion-safe:group-hover:scale-105 max-sm:[&_img]:h-24">
                <Artwork subject={id} />
              </div>
            </div>
            <div className="relative flex flex-1 flex-col items-start px-4 py-3 sm:p-7">
              <h2 className="text-2xl font-extrabold sm:text-3xl">{topics[id].title}</h2>
              <p className="mt-1 text-sm leading-snug text-ink-2 sm:mb-6 sm:text-base">{topics[id].skills}</p>
              {online && (
                <div className="mt-2 mb-2">
                  <Details subject={id} />
                </div>
              )}
              <span className="inline-flex items-center gap-2 font-extrabold text-accent max-sm:absolute max-sm:right-4 max-sm:top-5 sm:mt-auto">
                <span className="max-sm:sr-only">Choose {topics[id].title}</span>{' '}
                <ArrowRight size={19} className="motion-safe:transition-transform motion-safe:group-hover:translate-x-1" aria-hidden />
              </span>
            </div>
          </Link>
        ))}
      </div>
      <p className="mt-4 text-center text-sm text-ink-2">The timer starts when you press “Start Level Check”.</p>
    </section>
  );
}

export function LevelCheck() {
  const online = !!useMatch("/online-level-check");
  useTitle(online ? 'Online Level Check' : 'Level Check');
  const { subject } = useParams();
  const direct = subject === 'math' || subject === 'english' ? subject : null;
  return <CheckSession key={online ? 'online' : (direct ?? 'website')} direct={direct} online={online} />;
}

function CheckSession({ direct, online }: { direct: Subject | null; online: boolean }) {
  const [params, setParams] = useSearchParams();
  const topic = params.get('topic');
  const picked: Choice | null = topic === 'math' || topic === 'english' ? topic : online && topic === 'full' ? 'full' : null;
  const selected = direct ?? picked;
  const qr = !!direct;
  const key = 'placement.run.' + (online ? 'online' : (direct ?? 'website'));
  const [run, setRun] = useState<Attempt | null>(() => JSON.parse(sessionStorage.getItem(key) ?? 'null'));
  const fullKey = key + '.full';
  const [full, setFull] = useState<Full | null>(() => JSON.parse(sessionStorage.getItem(fullKey) ?? 'null'));
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');

  const [now, setNow] = useState(Date.now);
  const sending = useRef(false);
  const seconds = run ? Math.max(0, Math.ceil((run.deadline - now) / 1000)) : 0;
  useEffect(() => {
    if (run) sessionStorage.setItem(key, JSON.stringify(run));
    else sessionStorage.removeItem(key);
  }, [run, key]);
  useEffect(() => {
    if (full) sessionStorage.setItem(fullKey, JSON.stringify(full));
    else sessionStorage.removeItem(fullKey);
  }, [full, fullKey]);
  const active = !!run && !run.result;
  useEffect(() => {
    if (!active) return;
    const id = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(id);
  }, [active]);
  const finish = useCallback(
    async (lock: boolean) => {
      if (!run || run.result || sending.current) return;
      sending.current = true;
      setBusy(true);
      setProblem('');
      try {
        if (lock) {
          const saved = { ...run, locking: true };
          sessionStorage.setItem(key, JSON.stringify(saved));
          setRun(saved);
          const data = await request<Section>('/placement/lock', { ticket: run.ticket, answers: run.answers });
          const next = {
            ...data,
            subject: run.subject,
            ticket: run.ticket,
            answers: {},
            index: 0,
            deadline: Math.min(run.deadline, Date.now() + data.remaining),
          };
          sessionStorage.setItem(key, JSON.stringify(next));
          setRun(next);
          return;
        }
        const result = await request<Result>('/placement/finish', { ticket: run.ticket, answers: run.answers });
        forgetCalculator('placement-' + run.ticket.slice(0, 24));
        setRun({ ...run, result, locking: false });
        window.scrollTo(0, 0);
      } catch {
        setProblem('Your answers are still here. Reconnect and try again.');
      } finally {
        sending.current = false;
        setBusy(false);
      }
    },
    [run, key],
  );
  useEffect(() => {
    if (active && (seconds === 0 || run.locking) && !problem && !busy) {
      const id = setTimeout(() => void finish(!!run.locking), 0);
      return () => clearTimeout(id);
    }
  }, [active, seconds, finish, problem, busy, run]);
  const begin = async (subject: Subject, values: Record<string, string>) => {
    setBusy(true);
    setProblem('');
    try {
      const data = await request<Section & { ticket: string }>('/placement/start', { ...values, subject, qr, online });
      window.scrollTo(0, 0);
      setNow(Date.now());
      setRun({ ...data, subject, answers: {}, deadline: Date.now() + data.remaining, index: 0 });
      return true;
    } catch (e) {
      setProblem(e instanceof Error ? e.message : 'Please try again.');
      return false;
    } finally {
      setBusy(false);
    }
  };
  // A full test between its two parts: English is done, Math is next.
  const between = !!full && !!run?.result && run.subject === 'english';
  const parts: Part[] = full && run?.result && run.subject === 'math' ? [...full.done, { subject: 'math', ticket: run.ticket, result: run.result }] : [];
  const nextPart = async () => {
    if (!full || !run?.result) return;
    const done = full.done.some((d) => d.ticket === run.ticket) ? full.done : [...full.done, { subject: run.subject, ticket: run.ticket, result: run.result }];
    setFull({ ...full, done });
    await begin('math', full.values);
  };
  const startOver = () => {
    setRun(null);
    setFull(null);
    if (!qr) setParams({}, { replace: true });
  };
  if (run && !run.result)
    return (
      <PlacementRun
        key={String(run.calculator)}
        run={run}
        update={setRun}
        busy={busy}
        seconds={seconds}
        online={online}
        problem={problem}
        submit={finish}
      />
    );
  return (
    <main className="min-h-dvh bg-brand text-ink">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-5 py-5">
          <a href="https://makonbook.uz/" aria-label="SATMAKON home">
            <Wordmark />
          </a>
          <span className="font-bold text-accent text-right">{online ? 'Online Level Check' : 'Level Check'}</span>
        </div>
      </header>
      {!run && !selected ? (
        <SubjectPicker online={online} />
      ) : (
        <div className={'mx-auto px-5 py-7 sm:py-12 ' + (run ? 'max-w-3xl' : 'max-w-5xl')}>
          {problem && (
            <p role="alert" className="mb-4 font-bold">
              {problem}
            </p>
          )}
          {!run && selected ? (
            <form
              className="mx-auto grid max-w-4xl gap-6 sm:grid-cols-2 sm:items-center sm:gap-10"
              onSubmit={async (e) => {
                e.preventDefault();
                if (busy) return;
                const values = Object.fromEntries([...new FormData(e.currentTarget)].map(([k, v]) => [k, String(v)]));
                if (selected !== 'full') return void (await begin(selected, values));
                setFull({ values, done: [] });
                if (!(await begin('english', values))) setFull(null);
              }}
            >
              <section>
                {!qr && (
                  <Link
                    to={online ? '/online-level-check' : '/level-check'}
                    onClick={() => setProblem('')}
                    className="mb-5 inline-flex items-center gap-2 font-bold text-accent"
                  >
                    <ArrowLeft size={18} aria-hidden /> Change subject
                  </Link>
                )}
                <div className={qr ? 'mb-5 overflow-hidden rounded-2xl' : 'mb-5 hidden overflow-hidden rounded-2xl sm:block'}>
                  <Artwork subject={selected} />
                </div>
                <h1 className="mb-3 text-3xl font-extrabold tracking-tight sm:text-4xl">
                  {selected === 'full' ? 'Full Level Check' : topics[selected].title + ' Level Check'}
                </h1>
                <Details subject={online ? selected : undefined} />
                <p className="mt-4 text-sm leading-relaxed text-ink-2 sm:text-base">
                  Keep this tab open. The test submits automatically when time runs out.
                  {selected === 'full' && (
                    <span className="mt-2 block font-semibold">
                      English first, 27 questions in 32 minutes. Then Math, 38 questions in 60 minutes, started when you are ready.
                    </span>
                  )}
                  {selected === 'math' && (
                    <span className="mt-2 block font-semibold">
                      Part 1 · {online ? 28 : 38} questions without a calculator.
                      <br />
                      Part 2 · {online ? 10 : 12} questions with Desmos. You can’t return to part 1 after continuing. One timer covers both
                      parts.
                    </span>
                  )}
                </p>
              </section>
              <div className="grid gap-4 rounded-2xl border border-line bg-surface p-5 shadow-sm sm:p-7">
                {qr ? (
                  <>
                    <h2 className="t-title2">Ready to begin?</h2>
                    <p className="text-ink-2">You’ll see your estimated score and recommended level as soon as you finish.</p>
                  </>
                ) : (
                  <>
                    <h2 className="t-title2">Your details</h2>
                    <label>
                      First name
                      <input name="first" autoComplete="given-name" required maxLength={60} className={field} />
                    </label>
                    <label>
                      Surname
                      <input name="last" autoComplete="family-name" required maxLength={60} className={field} />
                    </label>
                    <label>
                      Phone number
                      <input
                        name="phone"
                        type="tel"
                        autoComplete="tel"
                        required
                        maxLength={25}
                        placeholder="+998 90 123 45 67"
                        className={field}
                      />
                    </label>
                    <p className="text-sm text-ink-2">
                      SATMAKON administrators will see your contact details and result when you take this check.
                    </p>
                  </>
                )}
                <button className={primary} disabled={busy}>
                  {busy ? 'Preparing…' : 'Start Level Check'}
                </button>
              </div>
            </form>
          ) : between ? (
            <div className="space-y-6">
              <h1 className="text-2xl font-bold">English is done</h1>
              <p className="text-ink-2">
                Next is Math: 38 questions in 60 minutes, part 1 without a calculator and part 2 with Desmos. Its timer starts when you press
                Start Math. Your scores come at the end.
              </p>
              <button className={primary} disabled={busy} onClick={() => void nextPart()}>
                {busy ? 'Preparing…' : 'Start Math'}
              </button>
            </div>
          ) : parts.length ? (
            <FullResult
              parts={parts}
              onSave={() => {
                sessionStorage.setItem(pendingKey, parts.map((p) => p.ticket).join(' '));
                sessionStorage.removeItem(key);
                sessionStorage.removeItem(fullKey);
              }}
              onStartOver={startOver}
            />
          ) : (
            run?.result && (
              <div className="space-y-6">
                <h1 className="text-2xl font-bold capitalize">{run.subject} Level Check</h1>
                <div className="rounded-card bg-primary p-8 text-on-primary">
                  <p>Recommended starting level</p>
                  <h2 className="my-3 text-5xl font-bold">{LEVEL_LABEL[run.result.level]}</h2>
                  <p className="text-xl">
                    Estimated section score <b>{run.result.score === null ? 'Below 500' : run.result.score + ' / 800'}</b>
                  </p>
                </div>
                <p>This placement estimate is based on your answers. It is not an official SAT score.</p>
                {run.result.breakdown && <Report data={run.result.breakdown} />}
                <p>Continue with your student account to save this attempt and review missed questions in the Training Hall.</p>
                <Link
                  className={'inline-block ' + primary}
                  to="/training-hall"
                  onClick={() => {
                    sessionStorage.setItem(pendingKey, run.ticket);
                    sessionStorage.removeItem(key);
                  }}
                >
                  Save and go to Training Hall →
                </Link>
                <button className="block underline" onClick={startOver}>
                  Start over without saving
                </button>
              </div>
            )
          )}
        </div>
      )}
    </main>
  );
}

// The full test's end: the total out of 1600 when both sections have a score,
// then each section's level, score and breakdown.
function FullResult({ parts, onSave, onStartOver }: { parts: Part[]; onSave: () => void; onStartOver: () => void }) {
  const scores = parts.map((p) => p.result.score);
  const total = scores.every((s) => s !== null) ? scores.reduce<number>((a, s) => a + (s ?? 0), 0) : null;
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Full Level Check</h1>
      <div className="rounded-card bg-primary p-8 text-on-primary">
        <p>Estimated SAT score</p>
        <h2 className="my-3 text-5xl font-bold">{total === null ? 'See each section' : total + ' / 1600'}</h2>
        <p className="text-xl">
          {parts.map((p, i) => (
            <span key={p.ticket} className="block sm:inline">
              {i > 0 && <span className="hidden sm:inline">, </span>}
              {topics[p.subject].title} <b>{p.result.score === null ? 'below 500' : p.result.score}</b>
            </span>
          ))}
        </p>
      </div>
      <p>This placement estimate is based on your answers. It is not an official SAT score.</p>
      {parts.map((p) => (
        <section key={p.ticket} className="space-y-4 rounded-2xl border border-line bg-surface p-5 sm:p-7">
          <h2 className="text-xl font-bold">{topics[p.subject].title}</h2>
          <p>
            Recommended starting level <b>{LEVEL_LABEL[p.result.level]}</b>, estimated section score{' '}
            <b>{p.result.score === null ? 'below 500' : p.result.score + ' / 800'}</b>
          </p>
          {p.result.breakdown && <Report data={p.result.breakdown} />}
        </section>
      ))}
      <p>Continue with your student account to save both attempts and review missed questions in the Training Hall.</p>
      <Link className={'inline-block ' + primary} to="/training-hall" onClick={onSave}>
        Save and go to Training Hall →
      </Link>
      <button className="block underline" onClick={onStartOver}>
        Start over without saving
      </button>
    </div>
  );
}
