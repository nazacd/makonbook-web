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
};

function Artwork({ subject }: { subject: Subject }) {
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

function Details({ subject }: { subject?: Subject }) {
  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm font-bold text-ink-2">
      <span className="inline-flex items-center gap-2">
        <ListChecks size={18} aria-hidden />
        {subject === 'math' ? 38 : subject === 'english' ? 27 : 50} questions
      </span>
      <span className="inline-flex items-center gap-2">
        <Clock3 size={17} aria-hidden />
        {subject === 'english' ? 32 : 60} minutes
      </span>
    </div>
  );
}

function SubjectPicker({ online }: { online: boolean }) {
  return (
    <section className="mx-auto max-w-5xl px-5 py-6 sm:py-14">
      <div className="flex flex-col items-center gap-3 text-center sm:gap-4">
        <h1 className="text-[clamp(1.65rem,8vw,2.25rem)] font-extrabold tracking-tight sm:text-5xl">Choose your subject</h1>
        <p className="max-w-lg text-base text-ink-2 sm:text-lg">
          Take one section to get your estimated SAT score out of 800 and a recommended starting level.
        </p>
        {!online && <Details />}
      </div>
      <div className="mx-auto mt-5 grid max-w-4xl gap-4 sm:mt-10 sm:grid-cols-2 sm:gap-7">
        {(['math', 'english'] as const).map((id) => (
          <Link
            key={id}
            to={'?topic=' + id}
            className="group flex flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-sm transition hover:border-accent hover:shadow-md"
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
  const selected = direct ?? (topic === 'math' || topic === 'english' ? topic : null);
  const qr = !!direct;
  const key = 'placement.run.' + (online ? 'online' : (direct ?? 'website'));
  const [run, setRun] = useState<Attempt | null>(() => JSON.parse(sessionStorage.getItem(key) ?? 'null'));
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');

  const [now, setNow] = useState(Date.now);
  const sending = useRef(false);
  const seconds = run ? Math.max(0, Math.ceil((run.deadline - now) / 1000)) : 0;
  useEffect(() => {
    if (run) sessionStorage.setItem(key, JSON.stringify(run));
    else sessionStorage.removeItem(key);
  }, [run, key]);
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
                const values = Object.fromEntries(new FormData(e.currentTarget));
                setBusy(true);
                setProblem('');
                try {
                  const data = await request<Section & { ticket: string }>('/placement/start', {
                    ...values,
                    subject: selected,
                    qr,
                    online,
                  });
                  window.scrollTo(0, 0);
                  setNow(Date.now());
                  setRun({ ...data, subject: selected, answers: {}, deadline: Date.now() + data.remaining, index: 0 });
                } catch (e) {
                  setProblem(e instanceof Error ? e.message : 'Please try again.');
                } finally {
                  setBusy(false);
                }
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
                <h1 className="mb-3 text-3xl font-extrabold tracking-tight sm:text-4xl">{topics[selected].title} Level Check</h1>
                <Details subject={online ? selected : undefined} />
                <p className="mt-4 text-sm leading-relaxed text-ink-2 sm:text-base">
                  Keep this tab open. The test submits automatically when time runs out.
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
                <button
                  className="block underline"
                  onClick={() => {
                    setRun(null);
                    if (!qr) setParams({}, { replace: true });
                  }}
                >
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
