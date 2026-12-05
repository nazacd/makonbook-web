import { Calculator as CalculatorIcon, Check, Flag, MessageSquare, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';

import { FORMAT_LABEL, SUBJECT_LABEL, useAnswer, useArenaMatch, useResign, type ArenaMatch, type ArenaQuestion, type ArenaSeat } from '@/api/arena';
import { ApiError } from '@/api/client';
import { describeError } from '@/api/errors';
import { Calculator } from '@/components/practice/Calculator';
import { CalcPane, useWide } from '@/components/practice/Chrome';
import { RichContent, type ImageLinks } from '@/components/practice/RichContent';
import type { PackageImage } from '@/lib/practice/types';
import { confirm } from '@/lib/confirm';

import { ChatPane } from './Chat';
import { ArenaAvatar, ClockRing, NameLine, seatName, useStreamState, useTimeLeft, Facts, kindLabel } from './parts';

// A duel (spec 32.4): both seats see the same question at the same time; a
// right answer is worth 100 and up to 50 more for speed. The server runs
// the phases and streams each change; this page only draws the match it is
// given and sends a choice. A spectator (you = 0) sees it from the side.

type Letter = 'A' | 'B' | 'C' | 'D';
const LETTERS: Letter[] = ['A', 'B', 'C', 'D'];

export function Duel({ spectator = false }: { spectator?: boolean }) {
  const { id = '' } = useParams();
  const match = useArenaMatch(id);
  const navigate = useNavigate();
  const stream = useStreamState();
  const m = match.data;
  // The stream brings every change; while it is down, ask now and then.
  useEffect(() => {
    if (stream === 'open' || !m || m.status !== 'playing') return;
    const t = setInterval(() => void match.refetch(), 2000);
    return () => clearInterval(t);
  }, [stream, m, match]);
  useEffect(() => {
    if (m && m.status !== 'playing' && m.you !== 0 && !spectator) navigate(`/arena/result/${m.id}`, { replace: true });
  }, [m, navigate, spectator]);
  if (match.isPending) return <div className="min-h-dvh" />;
  if (match.isError)
    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-4 px-6 text-center">
        <p className="text-[15px] text-a-red">{describeError(match.error)}</p>
        <Link to="/arena" className="ar-btn">Back to the Arena</Link>
      </main>
    );
  return <Board m={match.data} />;
}

/** The two seats in the order a reader sees them: their own on the left. */
function sides(m: ArenaMatch): [ArenaSeat, ArenaSeat] {
  const [a, b] = m.seats as [ArenaSeat, ArenaSeat];
  return m.you === 2 ? [b, a] : [a, b];
}

function Board({ m }: { m: ArenaMatch }) {
  const wide = useWide();
  const [calc, setCalc] = useState(false);
  const [chat, setChat] = useState(false);
  const resign = useResign(m.id);
  const navigate = useNavigate();
  const [me, them] = sides(m);
  const player = m.you !== 0;
  const leftMs = useTimeLeft(m.phase_ends_at);
  const math = m.subject === 'math';
  const onResign = () => confirm({ title: 'Resign this match?', message: 'Your opponent wins it.', onConfirm: () => resign.mutate() });
  const diff = me.points - them.points;
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="flex h-12 shrink-0 items-center justify-between gap-2 px-4">
        <Link to="/arena" className="font-serif text-[19px] text-a-ink" title="The match goes on if you leave">
          Arena<span className="text-a-brand">.</span>
        </Link>
        <Facts
          className="justify-center text-[11px] font-semibold uppercase tracking-[0.1em] text-a-soft"
          items={[
            `${SUBJECT_LABEL[m.subject]} ${FORMAT_LABEL[m.format]}`,
            kindLabel(m.kind),
            m.best_of === 3 && `Game ${m.game} of 3`,
            m.spectators > 0 && <span className="text-a-brand">{m.spectators} watching</span>,
          ]}
        />
        <span className="flex items-center gap-1">
          <button type="button" onClick={() => setChat((v) => !v)} aria-pressed={chat} aria-label="Duel chat" title="Duel chat"
            className={`flex size-8 items-center justify-center rounded-[6px] ${chat ? 'bg-a-brand-fill text-white' : 'text-a-soft hover:bg-a-surface2 hover:text-a-ink'}`}>
            <MessageSquare size={16} strokeWidth={1.75} aria-hidden="true" />
          </button>
        {player && m.status === 'playing' ? (
          <span className="flex items-center gap-1">
            {math && (
              <button type="button" onClick={() => setCalc((v) => !v)} aria-pressed={calc} aria-label="Calculator" title="Calculator"
                className={`flex size-8 items-center justify-center rounded-[6px] ${calc ? 'bg-a-brand-fill text-white' : 'text-a-soft hover:bg-a-surface2 hover:text-a-ink'}`}>
                <CalculatorIcon size={16} strokeWidth={1.75} aria-hidden="true" />
              </button>
            )}
            <button type="button" onClick={onResign} disabled={resign.isPending} className="inline-flex h-8 items-center gap-1.5 rounded-[6px] px-2 text-[13px] font-semibold text-a-soft hover:bg-a-surface2 hover:text-a-red">
              <Flag size={14} aria-hidden="true" /> Resign
            </button>
          </span>
        ) : (
          <button type="button" onClick={() => navigate('/arena')} className="inline-flex h-8 items-center rounded-[6px] px-2 text-[13px] font-semibold text-a-soft hover:bg-a-surface2">
            Leave
          </button>
        )}
        </span>
      </header>
      <div className="flex flex-1">
        <main className="mx-auto flex w-full max-w-[506px] flex-1 flex-col px-4">
          <div className="flex items-center justify-between gap-3 pt-2">
            <Side seat={me} leader={diff > 0} you={player} bestOf={m.best_of} />
            <div className="flex flex-col items-center gap-1.5">
              {m.phase === 'question' ? <ClockRing leftMs={leftMs} totalMs={m.seconds * 1000} /> : <span className="flex size-14 items-center justify-center rounded-full border border-a-line font-mono text-[13px] text-a-soft">{m.phase === 'countdown' ? Math.ceil(leftMs / 1000) : '—'}</span>}
              <StatusPill diff={diff} spectator={!player} names={[seatName(me), seatName(them)]} />
            </div>
            <Side seat={them} leader={diff < 0} right bestOf={m.best_of} />
          </div>
          {m.phase === 'countdown' && <Countdown m={m} leftMs={leftMs} />}
          {m.phase === 'break' && <Break m={m} me={me} them={them} leftMs={leftMs} />}
          {(m.phase === 'question' || m.phase === 'reveal') && m.question && <Question key={`${m.game}-${m.index}`} m={m} q={m.question} me={me} them={them} player={player} />}
          {m.status !== 'playing' && !player && <SpectatorEnd m={m} />}
          {resign.isError && <p className="mt-3 text-center text-[13px] text-a-red">{describeError(resign.error)}</p>}
        </main>
        {math && wide && player && (
          <CalcPane hidden={!calc}>
            <Calculator visible docked runId={`arena-${m.id}`} onClose={() => setCalc(false)} />
          </CalcPane>
        )}
      </div>
      {math && !wide && player && <Calculator visible={calc} runId={`arena-${m.id}`} onClose={() => setCalc(false)} />}
      {chat && (
        <aside aria-label="Duel chat" className="fixed inset-x-0 bottom-0 z-40 flex h-[62dvh] flex-col border-t border-a-line bg-a-surface sm:inset-x-auto sm:bottom-0 sm:right-0 sm:top-12 sm:h-auto sm:w-[320px] sm:border-l sm:border-t-0">
          <header className="flex h-11 shrink-0 items-center justify-between border-b border-a-line px-3">
            <span className="text-[14px] font-semibold text-a-ink">Duel chat</span>
            <button type="button" onClick={() => setChat(false)} aria-label="Close the chat" className="flex size-7 items-center justify-center rounded-[6px] text-a-soft hover:bg-a-surface2"><X size={16} aria-hidden="true" /></button>
          </header>
          <ChatPane channel={`match-${m.id}`} note={player ? 'Spectator messages reach you at each reveal, not while you’re answering.' : 'The players see your messages between questions.'} />
        </aside>
      )}
    </div>
  );
}

function Side({ seat, leader, right = false, you = false, bestOf }: { seat: ArenaSeat; leader: boolean; right?: boolean; you?: boolean; bestOf: number }) {
  return (
    <div className={`flex min-w-0 flex-1 items-center gap-2.5 ${right ? 'flex-row-reverse text-right' : ''}`}>
      <ArenaAvatar player={seat.player} bot={seat.bot} size={36} ring={leader ? 'green' : null} />
      <div className="min-w-0">
        <p className={`flex text-[11px] text-a-soft ${right ? 'justify-end' : ''}`}>
          <NameLine player={seat.player} bot={seat.bot} small />
          {you && <span className="ml-1 shrink-0">(you)</span>}
        </p>
        <p className={`ar-num text-[22px] leading-6 ${leader ? 'text-a-green' : 'text-a-ink'}`}>{seat.points}</p>
        {bestOf === 3 && (
          <p className={`mt-1 flex gap-1 ${right ? 'justify-end' : ''}`} aria-label={`${seat.games_won} games won`}>
            {[0, 1].map((i) => <span key={i} className={`size-1.5 rounded-full ${i < seat.games_won ? 'bg-a-green' : 'bg-a-line'}`} />)}
          </p>
        )}
      </div>
    </div>
  );
}

function StatusPill({ diff, spectator, names }: { diff: number; spectator: boolean; names: [string, string] }) {
  if (diff === 0) return <span className="rounded-full bg-a-surface2 px-2.5 font-serif text-[13px] leading-[22px] text-a-ink">Tied</span>;
  if (spectator) return <span className="max-w-[140px] truncate rounded-full bg-a-surface2 px-2.5 font-serif text-[13px] leading-[22px] text-a-ink">{diff > 0 ? names[0] : names[1]} +{Math.abs(diff)}</span>;
  return diff > 0 ? (
    <span className="rounded-full bg-a-green-pale px-2.5 font-serif text-[13px] leading-[22px] text-a-green">Leading +{diff}</span>
  ) : (
    <span className="rounded-full bg-a-red-pale px-2.5 font-serif text-[13px] leading-[22px] text-a-red">Behind {-diff}</span>
  );
}

function Countdown({ m, leftMs }: { m: ArenaMatch; leftMs: number }) {
  return (
    <div className="ar-fade mt-20 flex flex-col items-center text-center" aria-live="polite">
      <p className="text-[12px] font-semibold uppercase tracking-[0.12em] text-a-soft">{m.game > 1 ? `Game ${m.game}` : 'Get ready'}</p>
      <p className="ar-num mt-3 text-[96px] leading-none text-a-brand">{Math.max(1, Math.ceil(leftMs / 1000))}</p>
      <p className="mt-4 text-[14px] text-a-soft">
        {m.count} questions, {m.seconds} seconds each. Keys 1 to 4 choose, Enter submits.
      </p>
    </div>
  );
}

function Break({ m, me, them, leftMs }: { m: ArenaMatch; me: ArenaSeat; them: ArenaSeat; leftMs: number }) {
  const g = m.games[m.game - 1];
  const a = g?.points[0] ?? 0;
  const b = g?.points[1] ?? 0;
  const [p1, p2] = m.you === 2 ? [b, a] : [a, b];
  const who = p1 === p2 ? 'Game drawn' : p1 > p2 ? `Game ${m.game} to ${m.you ? 'you' : seatName(me)}` : `Game ${m.game} to ${seatName(them)}`;
  return (
    <div className="ar-fade mt-16 flex flex-col items-center text-center">
      <p className="font-serif text-[34px] leading-10 text-a-ink">{who}</p>
      <p className="ar-num mt-2 text-[28px] text-a-soft">
        {p1}–{p2}
      </p>
      <p className="mt-5 text-[14px] text-a-soft">Next game in {Math.ceil(leftMs / 1000)} s</p>
    </div>
  );
}

/** The question's figures as RichContent takes them. */
function useImages(q: ArenaQuestion) {
  return useMemo(() => {
    const images: Record<string, PackageImage> = {};
    const links: ImageLinks = {};
    for (const [key, img] of Object.entries(q.images)) {
      images[key] = { file: key, bytes: 0, width: img.width, height: img.height };
      links[key] = img.url;
    }
    return { images, links };
  }, [q.images]);
}

function Question({ m, q, me, them, player }: { m: ArenaMatch; q: ArenaQuestion; me: ArenaSeat; them: ArenaSeat; player: boolean }) {
  const { images, links } = useImages(q);
  const answer = useAnswer(m.id);
  const [picked, setPicked] = useState<Letter | null>(null);
  const letters = LETTERS.filter((l) => q.choices[l] !== undefined);
  const revealed = m.phase === 'reveal' && m.reveal;
  const mine = (me.choice as Letter | null) ?? null;
  const shown = mine ?? picked;
  const submitted = me.answered;
  const canAnswer = player && m.phase === 'question' && !submitted && !answer.isPending;
  const submit = () => {
    if (!canAnswer || !picked) return;
    answer.mutate({ game: m.game, index: m.index, choice: picked });
  };
  // 1–4 choose, Enter submits.
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.metaKey || e.ctrlKey || e.altKey) return;
      const n = Number(e.key);
      if (n >= 1 && n <= letters.length && canAnswer) setPicked(letters[n - 1]!);
      else if (e.key === 'Enter' && canAnswer && picked) answer.mutate({ game: m.game, index: m.index, choice: picked });
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [letters, canAnswer, picked, answer, m.game, m.index]);
  const myReveal = revealed ? m.reveal!.answers.find((a) => a.seat === (m.you || 1)) : undefined;
  const theirReveal = revealed ? m.reveal!.answers.find((a) => a.seat !== (m.you || 1)) : undefined;
  const lost = answer.error instanceof ApiError && answer.error.code === 'question_closed';
  return (
    <div className="mt-5 flex flex-1 flex-col">
      <div className="flex items-center justify-between text-[11px]">
        <span className="font-mono text-a-soft">
          Question {m.index + 1} / {m.count}
        </span>
        {m.phase === 'question' && (
          <span className={`inline-flex items-center gap-1.5 ${them.answered ? 'text-a-green' : 'text-a-soft'}`}>
            <span className={`size-1.5 rounded-full ${them.answered ? 'bg-a-green' : 'bg-a-soft'}`} />
            {player ? (them.answered ? 'Opponent answered' : 'Opponent thinking…') : `${[me, them].filter((s) => s.answered).length} of 2 answered`}
          </span>
        )}
      </div>
      <article className="mt-2.5 rounded-[8px] border border-a-line bg-a-surface2 p-5 text-[15px] leading-6 text-a-ink">
        {q.passage && <RichContent text={q.passage} images={images} links={links} className="rich mb-4 border-b border-a-line pb-4" />}
        <RichContent text={q.stem} images={images} links={links} className="rich" />
      </article>
      <div className="relative mb-6 mt-3">
        <ul className="flex flex-col gap-2" role="radiogroup" aria-label="Choices">
          {letters.map((l, i) => {
            const correct = revealed && m.reveal!.correct === l;
            const wrong = revealed && shown === l && !correct;
            const theirs = revealed && theirReveal?.choice === l;
            const tone = correct ? 'border-a-green bg-a-green-pale' : wrong ? 'border-a-red bg-a-red-pale' : shown === l ? 'border-[1.5px] border-a-brand bg-a-brand-pale' : 'border-a-line';
            return (
              <li key={l}>
                <button type="button" role="radio" aria-checked={shown === l} disabled={!canAnswer} onClick={() => setPicked(l)}
                  className={`ar-tile flex min-h-16 w-full items-center gap-3 rounded-[6px] border px-4 py-3 text-left text-[15px] text-a-ink disabled:cursor-default ${tone}`}>
                  <span className="w-4 shrink-0 font-mono text-[12px] text-a-soft">{i + 1}</span>
                  <span className="min-w-0 flex-1">
                    <RichContent text={q.choices[l]!} images={images} links={links} displayMath className="rich" />
                  </span>
                  {theirs && (
                    <span className="flex shrink-0 items-center gap-1 text-[11px] text-a-soft" title={`${seatName(them)} chose this`}>
                      <ArenaAvatar player={them.player} bot={them.bot} size={18} />
                    </span>
                  )}
                  {correct && <Check size={18} className="shrink-0 text-a-green" aria-label="Right answer" />}
                  {wrong && <X size={18} className="shrink-0 text-a-red" aria-label="Wrong" />}
                </button>
              </li>
            );
          })}
        </ul>
        {revealed && player && myReveal && (
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center" aria-live="assertive">
            <span className={`ar-pop flex size-[76px] items-center justify-center rounded-full ${myReveal.correct ? 'bg-a-green-pale text-a-green' : 'bg-a-red-pale text-a-red'} shadow-[0_8px_28px_rgba(0,0,0,.35)]`}>
              {myReveal.correct ? <Check size={38} strokeWidth={2.5} aria-label="Right" /> : <X size={38} strokeWidth={2.5} aria-label={myReveal.choice ? 'Wrong' : 'Time ran out'} />}
            </span>
            <span className={`ar-rise mt-2 rounded-[6px] bg-a-surface/90 px-3 py-1 text-center ${myReveal.correct ? 'text-a-green' : 'text-a-soft'}`}>
              <span className="ar-num block text-[20px]">{myReveal.correct ? `+${myReveal.points}` : myReveal.choice ? '+0' : 'Time'}</span>
              <span className="block text-[12px] text-a-soft">{theirReveal?.correct ? 'Opponent got it right' : 'Opponent missed it'}</span>
            </span>
          </div>
        )}
      </div>
      {player && (
        <div className="sticky bottom-0 z-10 -mx-4 mt-auto border-t border-a-line bg-a-canvas/90 px-4 py-3 backdrop-blur-md">
          <div>
            <button type="button" onClick={submit} disabled={!canAnswer || !picked} className={`ar-btn w-full ${canAnswer && picked ? 'ar-btn-solid' : ''}`}>
              {m.phase === 'reveal' ? (myReveal?.correct ? 'Right' : 'Next question coming') : submitted ? `Submitted. Waiting for ${seatName(them)}` : answer.isPending ? 'Sending…' : 'Submit'}
            </button>
            {(answer.isError && !lost) && <p className="mt-1.5 text-center text-[12px] text-a-red">{describeError(answer.error)}</p>}
          </div>
        </div>
      )}
    </div>
  );
}

function SpectatorEnd({ m }: { m: ArenaMatch }) {
  const [a, b] = m.seats as [ArenaSeat, ArenaSeat];
  const winner = m.result === 1 ? a : m.result === 2 ? b : null;
  return (
    <div className="ar-fade mt-16 text-center">
      <p className="font-serif text-[34px] text-a-ink">{winner ? `${seatName(winner)} won` : 'A draw'}</p>
      <p className="ar-num mt-2 text-[26px] text-a-soft">
        {a.total}–{b.total}
      </p>
      <Link to="/arena" className="ar-btn mt-6">Back to the Arena</Link>
    </div>
  );
}
