import { useQueryClient } from '@tanstack/react-query';
import { ArrowUp, History, Lightbulb, Plus, Shuffle, X } from 'lucide-react';
import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from 'react';

import { ApiError } from '@/api/client';
import { noteAiRefusal } from '@/api/consent';
import { describeError } from '@/api/errors';
import { fetchThread, openHints, sendTutor, useTutorOpen, useTutorRefresh, type TutorMessage, type TutorSendInput } from '@/api/tutor';
import { Panda } from '@/components/mascot/Panda';
import { RichContent } from '@/components/practice/RichContent';

import { ReportAnswer } from './ReportAnswer';

// Mako the tutor's panel (spec 34): on the test screen of a laptop a pane at
// the right whose width the student drags (`layout="pane"`, inside a
// DockPane), elsewhere a card floating at the right, and on a phone a sheet
// from the bottom. Hints from gentle to strong,
// the buttons that answer from what Mako keeps (free), Solve together one
// step at a time, and typed questions within the day's allowance. While the
// work is open Mako holds the answer back, and says so.

const NO_IMAGES = {};
const NO_LINKS = {} as Parameters<typeof RichContent>[0]['links'];

export type TutorTarget = {
  questionId: string;
  assessmentId?: string;
  /** A remix instead of the question (Ask only), and whether it was answered. */
  remixId?: string;
  remixAnswered?: boolean;
  /** What the student answered, when only this device knows (a mock test's review). */
  picked?: string;
  /** The question's choice letters (for "Why B?"). */
  letters?: string[];
  /** Graded work a teacher sees (homework, level checks): hints are counted. */
  counted?: boolean;
};

type Line = TutorMessage & { pending?: boolean; /** This person reported it. */ reported?: boolean };

/** Something the page asks of an open panel (its footer's Solve together); a new `n` asks again. */
export type MakoCommand = { kind: 'solve'; n: number };

export function MakoPanel({
  target,
  onClose,
  onRemix,
  layout = 'float',
  command,
  onCommandDone,
}: {
  target: TutorTarget;
  onClose: () => void;
  onRemix?: () => void;
  layout?: 'pane' | 'float';
  command?: MakoCommand | null;
  /** Called once the command is acted on, so a new panel doesn't act on it again. */
  onCommandDone?: () => void;
}) {
  const remix = !!target.remixId;
  const open = useTutorOpen(remix ? null : target.questionId, target.assessmentId);
  const refresh = useTutorRefresh();
  const queryClient = useQueryClient();
  const failed = (e: unknown) => {
    noteAiRefusal(queryClient, e);
    setError(e);
  };
  const [hints, setHints] = useState<string[] | null>(null);
  const [threadId, setThreadId] = useState<string | null>(null);
  const [kind, setKind] = useState<'ask' | 'solve'>('ask');
  const [lines, setLines] = useState<Line[]>([]);
  const [draft, setDraft] = useState('');
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [left, setLeft] = useState<number | null>(null);
  const [solve, setSolve] = useState<{ step: number; steps: number; finished: boolean } | null>(null);
  const [history, setHistory] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);

  const data = open.data;
  const mode = remix ? (target.remixAnswered ? 'full' : 'guide') : (data?.mode ?? 'guide');
  const shownHints = hints ?? data?.hints ?? [];
  const leftNow = left ?? data?.left ?? null;

  // An earlier conversation, picked from History.
  const pick = async (id: string) => {
    setError(null);
    try {
      const t = await fetchThread(id);
      setThreadId(t.id);
      setKind(t.kind);
      setLines(t.messages);
      setSolve(t.kind === 'solve' ? { step: t.step, steps: t.steps, finished: t.finished } : null);
      setHistory(false);
    } catch (e) {
      setError(e);
      setHistory(false);
    }
  };

  useLayoutEffect(() => {
    const el = scroller.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [lines.length, draft, shownHints.length, busy]);

  // Escape closes the panel.
  useEffect(() => {
    const key = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [onClose]);

  const send = async (input: Partial<TutorSendInput>, said: string, newKind: 'ask' | 'solve' = kind) => {
    if (busy) return;
    setBusy(true);
    setError(null);
    setDraft('');
    const startNew = input.chip === 'start' || !threadId;
    const thread = input.chip === 'start' ? null : threadId;
    setLines((l) => [...(input.chip === 'start' ? [] : l), { id: -Date.now(), role: 'student', body: said, created_at: new Date().toISOString(), pending: true }]);
    try {
      const out = await sendTutor(
        {
          question_id: target.questionId,
          assessment_id: target.assessmentId,
          remix_id: target.remixId,
          thread_id: thread ?? undefined,
          kind: startNew ? newKind : undefined,
          picked: target.picked,
          ...input,
        },
        { thread: (id) => setThreadId(id), text: (d) => setDraft((x) => x + d) },
      );
      setThreadId(out.thread_id);
      setKind(newKind);
      setLines((l) => [...l.filter((x) => !x.pending), out.student, out.mako]);
      setLeft(out.left);
      setSolve(newKind === 'solve' ? { step: out.step, steps: out.steps, finished: out.finished } : null);
      void refresh();
    } catch (e) {
      failed(e);
      setLines((l) => l.filter((x) => !x.pending));
    } finally {
      setDraft('');
      setBusy(false);
    }
  };

  const typed = () => {
    const body = text.trim();
    if (!body || busy) return;
    setText('');
    void send({ message: body }, body);
  };

  const hint = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const out = await openHints(target.questionId, target.assessmentId, shownHints.length + 1);
      setHints(out.hints);
    } catch (e) {
      failed(e);
    } finally {
      setBusy(false);
    }
  };

  // The footer's Solve together: start one, unless one is going on.
  const handled = useRef(0);
  const onCommand = useEffectEvent((c: MakoCommand) => {
    handled.current = c.n;
    onCommandDone?.();
    if (c.kind === 'solve' && !(kind === 'solve' && solve && !solve.finished)) void send({ chip: 'start' }, 'Let’s solve it together', 'solve');
  });
  useEffect(() => {
    if (!command || command.n === handled.current) return;
    const t = setTimeout(() => onCommand(command), 0);
    return () => clearTimeout(t);
  }, [command]);

  const newConversation = () => {
    setThreadId(null);
    setLines([]);
    setSolve(null);
    setKind('ask');
    setHistory(false);
  };

  const errorText =
    error instanceof ApiError && error.code === 'tutor_limit'
      ? 'That’s all your typed questions for today. Hints and the buttons still work, and tomorrow you have more.'
      : error instanceof ApiError && error.code === 'tutor_busy'
        ? 'Mako has had a very busy day. Hints and the buttons still work; try typing again tomorrow.'
        : error
          ? describeError(error)
          : null;
  const openError =
    open.error instanceof ApiError && open.error.code === 'tutor_off'
      ? 'Mako isn’t here while this is being taken. He’ll help once it’s over.'
      : open.error instanceof ApiError && open.error.code === 'enrolled_only'
        ? 'Mako helps SATMAKON’s students.'
        : open.error
          ? describeError(open.error)
          : null;

  const full = mode === 'full';
  const solving = kind === 'solve' && solve && !solve.finished;
  const canType = leftNow == null || leftNow > 0;
  const letters = target.letters ?? [];

  return (
    <>
      {layout === 'float' && <div className="fixed inset-0 z-40 bg-black/30 md:hidden" onClick={onClose} aria-hidden="true" />}
      <aside
        role="dialog"
        aria-label="Mako, your tutor"
        className={`mako-panel flex flex-col border-line bg-surface text-ink ${
          layout === 'pane'
            ? 'h-full w-full border-l'
            : 'fixed inset-x-0 bottom-0 z-50 h-[86dvh] rounded-t-[20px] border-t shadow-[0_-12px_40px_-12px_rgba(20,10,50,.35)] md:inset-y-3 md:left-auto md:right-3 md:h-auto md:w-[400px] md:rounded-[20px] md:border'
        }`}>
        <header className="flex shrink-0 items-center gap-2.5 border-b border-line px-3.5 py-2.5">
          <span className="relative -my-1 size-11 shrink-0 overflow-hidden rounded-full bg-accent-tint">
            <Panda className="absolute left-1/2 top-[3px] w-[46px] -translate-x-1/2" gaze={false} initial={busy ? 'thinking' : 'happy'} label="" />
          </span>
          <span className="min-w-0 flex-1">
            <b className="t-headline block">Mako</b>
            <span className="t-caption block truncate text-ink-3">{leftNow == null ? 'Your tutor for this question' : `${leftNow} questions left today`}</span>
          </span>
          {!remix && (
            <button type="button" onClick={() => setHistory((v) => !v)} aria-pressed={history} aria-label="Earlier conversations" title="Earlier conversations" className="flex size-9 items-center justify-center rounded-full text-ink-2 hover:bg-surface-2 hover:text-ink">
              <History size={18} aria-hidden="true" />
            </button>
          )}
          <button type="button" onClick={newConversation} aria-label="New conversation" title="New conversation" className="flex size-9 items-center justify-center rounded-full text-ink-2 hover:bg-surface-2 hover:text-ink">
            <Plus size={19} aria-hidden="true" />
          </button>
          <button type="button" onClick={onClose} aria-label="Close Mako" className="flex size-9 items-center justify-center rounded-full text-ink-2 hover:bg-surface-2 hover:text-ink">
            <X size={19} aria-hidden="true" />
          </button>
        </header>

        {history ? (
          <div className="min-h-0 flex-1 overflow-y-auto p-3">
            <p className="t-micro mb-2 px-1 text-ink-3">Earlier conversations</p>
            {(data?.threads ?? []).length === 0 ? (
              <p className="t-subhead px-1 text-ink-2">None yet about this question.</p>
            ) : (
              data!.threads.map((t) => (
                <button key={t.id} type="button" onClick={() => void pick(t.id)} className="mb-1.5 flex w-full items-center justify-between gap-3 rounded-[12px] border border-line px-3 py-2.5 text-left hover:bg-surface-2">
                  <span className="t-subhead font-semibold">{t.kind === 'solve' ? 'Solved together' : 'Questions'}</span>
                  <span className="t-caption text-ink-3">
                    {t.messages} messages, {new Date(t.updated_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}
                  </span>
                </button>
              ))
            )}
          </div>
        ) : (
          <div ref={scroller} className="min-h-0 flex-1 overflow-y-auto px-3.5 py-3" aria-live="polite">
            {openError ? (
              <p className="t-subhead rounded-[12px] bg-surface-2 p-3 text-ink-2">{openError}</p>
            ) : (
              <>
                {!full && (
                  <p className="t-caption mb-3 rounded-[12px] bg-surface-2 px-3 py-2 text-ink-2">
                    {remix ? 'Answer the remix first and Mako will explain it all. Until then he gives nudges, not the answer.' : 'While this is open, Mako won’t tell you the answer, but he’ll help you get there.'}
                    {target.counted && !remix && ' Your teacher sees how many hints you open, never what you write.'}
                  </p>
                )}
                {shownHints.map((h, n) => (
                  <div key={n} className="rise mb-2.5 rounded-[14px] border border-fill-watch/40 bg-watch-tint/50 px-3 py-2.5">
                    <p className="t-micro mb-0.5 flex items-center gap-1 text-watch">
                      <Lightbulb size={13} aria-hidden="true" /> Hint {n + 1} of {data?.hints_total ?? 3}
                    </p>
                    <RichContent text={h} images={NO_IMAGES} links={NO_LINKS} className="rich t-subhead text-ink" />
                    <ReportAnswer answer={{ question_id: target.questionId, hint: n + 1 }} what="hint" />
                  </div>
                ))}
                {lines.length === 0 && shownHints.length === 0 && (
                  <div className="mb-3 flex items-start gap-2.5">
                    <p className="t-subhead rounded-[14px] rounded-tl-[4px] bg-surface-2 px-3 py-2.5 text-ink">
                      {full ? 'Hi! Want me to explain this one, go through it step by step with you, or try a remix?' : 'Hi! Stuck? I can give you a hint, or we can work it out together, one small step at a time.'}
                    </p>
                  </div>
                )}
                {lines.map((m) => (
                  <Bubble key={m.id} m={m} />
                ))}
                {busy && draft && <Bubble m={{ id: 0, role: 'mako', body: draft, created_at: '' }} />}
                {busy && !draft && (
                  <p className="t-caption mb-2 flex items-center gap-1.5 text-ink-3">
                    <span className="mako-dots" aria-hidden="true">
                      <i />
                      <i />
                      <i />
                    </span>
                    Mako is thinking
                  </p>
                )}
                {solve && (
                  <p className="t-micro mb-2 text-accent">{solve.finished ? 'Solved together' : `Step ${Math.min(solve.step + 1, solve.steps)} of ${solve.steps}`}</p>
                )}
                {errorText && <p className="t-caption mb-2 rounded-[10px] bg-bad-tint px-3 py-2 text-bad">{errorText}</p>}
              </>
            )}
          </div>
        )}

        {!openError && !history && (
          <footer className="shrink-0 border-t border-line px-3 pb-[max(env(safe-area-inset-bottom),12px)] pt-2.5">
            <div className="no-scrollbar -mx-1 mb-2 flex gap-1.5 overflow-x-auto px-1">
              {solving ? (
                <Chip onClick={() => void send({ chip: 'stuck' }, 'I’m not sure')} disabled={busy}>
                  I’m not sure
                </Chip>
              ) : (
                <>
                  {!remix && shownHints.length < (data?.hints_total ?? 3) && (
                    <Chip onClick={() => void hint()} disabled={busy}>
                      <Lightbulb size={14} aria-hidden="true" /> {shownHints.length ? 'Another hint' : 'Give me a hint'}
                    </Chip>
                  )}
                  {!remix && data?.tools.solve && (
                    <Chip onClick={() => void send({ chip: 'start' }, 'Let’s solve it together', 'solve')} disabled={busy}>
                      Solve it together
                    </Chip>
                  )}
                  {full && (
                    <Chip onClick={() => void send({ chip: 'explain' }, 'Explain this question', 'ask')} disabled={busy}>
                      Explain this question
                    </Chip>
                  )}
                  {full && !remix && letters.map((l) => (
                    <Chip key={l} onClick={() => void send({ chip: `why:${l}` }, `Why ${l}?`, 'ask')} disabled={busy}>
                      Why {l}?
                    </Chip>
                  ))}
                  {onRemix && data?.tools.remix && (
                    <Chip onClick={onRemix} disabled={busy}>
                      <Shuffle size={14} aria-hidden="true" /> Remix it
                    </Chip>
                  )}
                </>
              )}
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                typed();
              }}
              className="flex items-end gap-2 rounded-[16px] border border-line bg-surface-2 p-1.5 focus-within:border-accent">
              <textarea
                value={text}
                onChange={(e) => setText(e.target.value.slice(0, 600))}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    typed();
                  }
                }}
                rows={1}
                disabled={!canType}
                placeholder={!canType ? 'No typed questions left today' : solving ? 'Your answer to this step' : 'Ask Mako about this question'}
                aria-label="Message to Mako"
                className="t-subhead max-h-28 min-h-9 flex-1 resize-none bg-transparent px-2 py-1.5 text-ink outline-none placeholder:text-ink-3 disabled:opacity-60"
              />
              <button type="submit" disabled={!text.trim() || busy || !canType} aria-label="Send" className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary text-on-primary disabled:bg-track disabled:text-ink-3">
                <ArrowUp size={17} strokeWidth={2.4} aria-hidden="true" />
              </button>
            </form>
            <p className="t-caption mt-1.5 text-center text-ink-3">Mako is an AI and can make mistakes.</p>
          </footer>
        )}
      </aside>
    </>
  );
}

function Bubble({ m }: { m: Line }) {
  if (m.role === 'student') {
    return (
      <div className={`mb-2.5 flex justify-end ${m.pending ? 'opacity-70' : ''}`}>
        <p className="t-subhead max-w-[85%] whitespace-pre-wrap break-words rounded-[14px] rounded-tr-[4px] bg-primary px-3 py-2 text-on-primary">{m.body}</p>
      </div>
    );
  }
  return (
    <div className="mb-2.5 max-w-[92%] rounded-[14px] rounded-tl-[4px] bg-surface-2 px-3 py-2.5">
      <RichContent text={m.body} images={NO_IMAGES} links={NO_LINKS} className="rich t-subhead text-ink" />
      {m.id > 0 && <ReportAnswer answer={{ message_id: m.id }} reported={m.reported} />}
    </div>
  );
}

function Chip({ children, onClick, disabled }: { children: React.ReactNode; onClick: () => void; disabled?: boolean }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} className="t-caption flex h-8 shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-line-strong px-3 font-semibold text-ink hover:border-accent hover:text-accent disabled:opacity-50">
      {children}
    </button>
  );
}
