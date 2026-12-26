import { useEffect, useState, useRef, useCallback } from 'react';
import { Link, useParams } from 'react-router';
import { request, pendingKey, type Question, type Subject, type Result } from '@/api/placement';
import { LEVEL_LABEL } from '@/api/roadmaps';
import { Wordmark } from '@/components/brand/Logo';
import { Rich } from '@/components/lesson/Math';
import { useTitle } from '@/lib/title';

const primary = 'rounded-full bg-primary text-on-primary px-6 py-3 font-bold disabled:opacity-50';
const secondary = 'rounded-full border border-line-strong px-5 py-3 font-bold disabled:opacity-40';
const field = 'block w-full mt-1 rounded-xl bg-surface border border-line-strong p-3 text-ink';
type Attempt = {
  subject: Subject;
  questions: Question[];
  deadline: number;
  ticket: string;
  answers: Record<number, string>;
  index: number;
  result?: Result;
};
export function Prompt({ q }: { q: Question }) {
  return (
    <div className="space-y-4 whitespace-pre-line leading-7">
      {q.content.text && <Rich text={q.content.text} />}
      {q.content.image && (
        <img className="mx-auto max-h-72 max-w-full" src={'/placement/' + q.content.image + '.jpg'} alt={'Diagram for question ' + q.id} />
      )}
      <div className="font-bold">
        <Rich text={q.question} />
      </div>
    </div>
  );
}
export function LevelCheck() {
  useTitle('Level Check');
  const { subject } = useParams();
  const qr = subject === 'math' || subject === 'english';
  const key = 'placement.run.' + (qr ? subject : 'website');
  const [run, setRun] = useState<Attempt | null>(() => JSON.parse(sessionStorage.getItem(key) ?? 'null'));
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  const [review, setReview] = useState(false);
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
  const finish = useCallback(async () => {
    if (!run || run.result || sending.current) return;
    sending.current = true;
    setBusy(true);
    setProblem('');
    try {
      const result = await request<Result>('/placement/finish', { ticket: run.ticket, answers: run.answers });
      setRun({ ...run, result });
    } catch {
      setProblem('Could not submit. Your answers are still here. Reconnect and try again.');
    } finally {
      sending.current = false;
      setBusy(false);
    }
  }, [run]);
  useEffect(() => {
    if (active && seconds === 0 && !problem) {
      const id = setTimeout(finish, 0);
      return () => clearTimeout(id);
    }
  }, [active, seconds, finish, problem]);
  const q = run?.questions[run.index];
  const count = run ? Object.values(run.answers).filter((a) => a.trim()).length : 0;
  return (
    <main className="min-h-dvh bg-brand text-ink">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-5 py-5">
          <Wordmark />
          {active ? (
            <time className="text-xl font-bold tabular-nums">
              {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}
            </time>
          ) : (
            <span className="font-bold text-accent">Level Check</span>
          )}
        </div>
      </header>
      <div className="mx-auto max-w-3xl px-5 py-9 sm:py-14">
        {problem && (
          <p role="alert" className="mb-4 font-bold">
            {problem}
          </p>
        )}
        {!run ? (
          <form
            className="space-y-6"
            onSubmit={async (e) => {
              e.preventDefault();
              if (busy) return;
              const values = Object.fromEntries(new FormData(e.currentTarget));
              const selected = qr ? subject : (values.subject as Subject);
              setBusy(true);
              setProblem('');
              try {
                const data = await request<Pick<Attempt, 'questions' | 'ticket'>>('/placement/start', { ...values, subject: selected, qr });
                setNow(Date.now());
                setRun({ ...data, subject: selected, answers: {}, deadline: Date.now() + 3600000, index: 0 });
              } catch (e) {
                setProblem(e instanceof Error ? e.message : 'Please try again.');
              } finally {
                setBusy(false);
              }
            }}
          >
            <p className="font-bold uppercase tracking-widest text-accent">50 questions · 60 minutes</p>
            <h1 className="text-4xl font-bold tracking-tight">
              {qr ? (subject === 'math' ? 'Math' : 'English') + ' Level Check' : 'Find your starting level'}
            </h1>
            <p className="text-lg text-ink-2">
              Work independently. You can revisit questions before submitting. When time runs out, your answers are submitted automatically. Keep
              this tab open.
            </p>
            {!qr && (
              <div className="grid gap-5 rounded-card border border-line bg-surface p-6 sm:grid-cols-2">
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
                  <input name="phone" type="tel" autoComplete="tel" required maxLength={25} placeholder="+998 90 123 45 67" className={field} />
                </label>
                <label>
                  Subject
                  <select className={field} name="subject">
                    <option value="math">Math</option>
                    <option value="english">English</option>
                  </select>
                </label>
                <p className="text-sm text-ink-2 sm:col-span-2">
                  SATMAKON administrators will see your contact details and result when you take this check.
                </p>
              </div>
            )}
            <button className={primary} disabled={busy}>
              {busy ? 'Preparing…' : 'Start Level Check'}
            </button>
          </form>
        ) : run.result ? (
          <div className="space-y-6">
            <h1 className="text-2xl font-bold capitalize">{run.subject} Level Check</h1>
            <div className="rounded-card bg-primary p-8 text-on-primary">
              <p>Recommended starting level</p>
              <h2 className="my-3 text-5xl font-bold">{LEVEL_LABEL[run.result.level]}</h2>
              <p className="text-xl">
                Estimated section score <b>{run.result.score} / 800</b>
              </p>
            </div>
            <p>This estimate is based on your answers and question difficulty. It is not an official SAT score.</p>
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
                setReview(false);
              }}
            >
              Start over without saving
            </button>
          </div>
        ) : (
          q && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h1 className="text-xl font-bold capitalize">
                  {run.subject} · {run.index + 1} of {run.questions.length}
                </h1>
                <button className={secondary} onClick={() => setReview(!review)}>
                  {review ? 'Back to question' : 'Review'} ({count}/{run.questions.length})
                </button>
              </div>
              {review || !seconds ? (
                <div className="space-y-5">
                  <p>{run.questions.length - count} unanswered. You cannot edit your answers after submission.</p>
                  <div className="grid grid-cols-5 gap-2 sm:grid-cols-10">
                    {run.questions.map((item, i) => (
                      <button
                        key={item.id}
                        disabled={!seconds || busy}
                        onClick={() => {
                          setRun({ ...run, index: i });
                          setReview(false);
                        }}
                        className={
                          'rounded-xl border border-line p-2 ' + (run.answers[item.id]?.trim() ? 'bg-primary text-on-primary' : 'bg-surface')
                        }
                      >
                        {i + 1}
                      </button>
                    ))}
                  </div>
                  <button disabled={busy} className={primary} onClick={() => void finish()}>
                    {busy ? 'Submitting…' : 'Submit answers'}
                  </button>
                </div>
              ) : (
                <>
                  <div className="rounded-card border border-line bg-surface p-6 text-lg">
                    <Prompt q={q} />
                  </div>
                  <div className="grid gap-3">
                    {q.options ? (
                      Object.entries(q.options).map(([letter, text]) => (
                        <button
                          key={letter}
                          aria-pressed={run.answers[q.id] === letter}
                          onClick={() => setRun({ ...run, answers: { ...run.answers, [q.id]: letter } })}
                          className="flex items-center gap-4 rounded-2xl border border-line-strong bg-surface p-4 text-left aria-pressed:border-primary aria-pressed:ring-2 aria-pressed:ring-primary"
                        >
                          <b>{letter}</b>
                          <Rich text={text} />
                        </button>
                      ))
                    ) : (
                      <label>
                        Enter a number or fraction
                        <input
                          autoComplete="off"
                          maxLength={32}
                          className={field}
                          value={run.answers[q.id] ?? ''}
                          onChange={(e) => setRun({ ...run, answers: { ...run.answers, [q.id]: e.target.value } })}
                        />
                      </label>
                    )}
                  </div>
                  <div className="flex justify-between">
                    <button disabled={!run.index} className={secondary} onClick={() => setRun({ ...run, index: run.index - 1 })}>
                      Back
                    </button>
                    <button
                      className={primary}
                      onClick={() => {
                        if (run.index === run.questions.length - 1) setReview(true);
                        else setRun({ ...run, index: run.index + 1 });
                        window.scrollTo(0, 0);
                      }}
                    >
                      {run.index === run.questions.length - 1 ? 'Review answers' : 'Next'}
                    </button>
                  </div>
                </>
              )}
            </div>
          )
        )}
      </div>
    </main>
  );
}
