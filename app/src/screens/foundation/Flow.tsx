import { Check, ChevronRight, History, ListOrdered, MapPin, Play, Plus, RotateCcw, Undo2, type LucideIcon } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Link } from 'react-router';

import { ApiError } from '@/api/client';
import { describeError } from '@/api/errors';
import { FLOW_CONFLICTS, plainText, useFlowStep, useGroupFlow, type Flow, type FlowAction, type FlowPlace, type FlowStep } from '@/api/foundation';
import { Spinner } from '@/components/Button';
import { Skeleton } from '@/components/States';
import { Modal, Pill } from '@/components/ui';

import { changeWords, LessonChangeDialog } from './LessonChange';

// The lesson flow (spec 42.3), the teacher's side: where the group is (the
// place being learnt, else the next one to start), and the four actions the
// API allows now (`flow.next`): Start learning, Confirm done, Add extra stop
// and Undo. Done, an extra stop and Undo ask first and say plainly what will
// happen; Start doesn't (Undo takes it back). Each request names the place the
// teacher saw, so a second tap, or another teacher's action in between, is
// refused and the flow is read again. Today, the group's Foundation tab and
// the teacher's map share it; the group's page also shows the log.

const when = (iso: string) => new Date(iso).toLocaleString('en-GB', { timeZone: 'Asia/Tashkent', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

/** The place's page for its teachers: the teacher's lesson, or the extra stop's exercises. */
export const placeLink = (groupId: number, p: Pick<FlowPlace, 'kind' | 'id' | 'lesson_id'>) => (p.kind === 'extra_stop' ? `/groups/${groupId}/foundation/extra-stops/${p.id}` : `/teach/foundation/lessons/${p.lesson_id}`);

const STATE: Record<FlowPlace['state'], { tone: 'neutral' | 'primary' | 'good'; text: string }> = {
  not_yet: { tone: 'neutral', text: 'Not started' },
  learning: { tone: 'primary', text: 'Learning' },
  done: { tone: 'good', text: 'Done' },
};

/** Where the group is: the place being learnt, else the next to start, else the last one (everything done). */
export function flowHere(f: Flow): { place: FlowPlace | null; finished: boolean } {
  // The API says where the group is now (`at`).
  const at = f.at ? f.places.find((p) => p.id === f.at!.id) : undefined;
  if (at) return { place: at, finished: at.state === 'done' };
  const learning = f.places.find((p) => p.id === f.current);
  if (learning) return { place: learning, finished: false };
  // A skipped place (a lesson a new version put among those the group passed) is open to students and never next.
  const next = f.places.find((p) => p.state !== 'done' && !p.skipped);
  if (next) return { place: next, finished: false };
  return { place: f.places[f.places.length - 1] ?? null, finished: f.places.length > 0 };
}

/** "Lesson 5" or "Extra stop 1 after lesson 5", short. */
const shortName = (p: FlowPlace) => (p.kind === 'extra_stop' ? (p.extra_stop != null ? `Extra stop ${p.extra_stop} after lesson ${p.lesson}` : `The extra stop after lesson ${p.lesson}`) : `Lesson ${p.lesson}`);

type Ask = { step: FlowStep; title: string; body: ReactNode; confirm: string; icon: LucideIcon };

/**
 * The group's place and the actions on it. `flow` comes with the group's
 * page; elsewhere (Today, the map) the panel reads the flow itself.
 */
export function FlowPanel({ groupId, flow, compact = false, onDark = false }: { groupId: number; flow?: Flow; compact?: boolean; onDark?: boolean }) {
  const q = useGroupFlow(groupId, !flow);
  const f = flow ?? q.data;
  const step = useFlowStep(groupId);
  const [ask, setAsk] = useState<Ask | null>(null);
  const [said, setSaid] = useState<ReactNode>(null);
  const [changing, setChanging] = useState(false);

  if (!f) {
    if (q.isError) return <p className="t-footnote text-bad">{describeError(q.error)}</p>;
    return <Skeleton height={compact ? 88 : 120} radius={12} />;
  }
  const { place, finished } = flowHere(f);
  const byId = new Map(f.places.map((p) => [p.id, p]));
  const startPlace = f.next.start ? byId.get(f.next.start) : undefined;
  const donePlace = f.next.done ? byId.get(f.next.done) : undefined;
  const after = f.next.extra_stop_after ? byId.get(f.next.extra_stop_after) : undefined;
  const undo = f.next.undo;

  const run = (s: FlowStep, words: (flow: Flow) => ReactNode) => {
    setSaid(null);
    step.mutate(s, {
      onSuccess: ({ flow: nf }) => {
        setAsk(null);
        setSaid(words(nf));
      },
      onError: (e) => {
        if (e instanceof ApiError && FLOW_CONFLICTS.has(e.code)) setAsk(null);
      },
    });
  };

  const start = () => {
    if (!startPlace) return;
    run({ action: 'start', place: startPlace.id }, () => `${shortName(startPlace)} is being learnt now. Your students can open it, and they were told.`);
  };
  const askDone = () => {
    if (!donePlace) return;
    setAsk({
      step: { action: 'done', place: donePlace.id },
      icon: Check,
      title: `Confirm ${shortName(donePlace).toLowerCase()} done?`,
      confirm: 'Confirm done',
      body: (
        <>
          <p>
            <b>{plainText(donePlace.title)}</b> becomes done for the whole group.
          </p>
          <ul className="mt-2 flex list-disc flex-col gap-1 pl-5">
            <li>Your students can open the next place early. You start it as usual when the class begins it.</li>
            <li>Students who haven’t passed the level check can still take it. Nothing blocks them.</li>
            <li>Not ready yet? Add an extra stop instead.</li>
          </ul>
        </>
      ),
    });
  };
  const askExtra = () => {
    if (!after) return;
    const n = after.lesson;
    setAsk({
      step: { action: 'extra_stop', after: after.id },
      icon: Plus,
      title: `Add an extra stop after lesson ${n}?`,
      confirm: 'Add the extra stop',
      body: (
        <>
          <p>The app builds a revision stop for the whole group from lesson {n}. You prepare nothing. It has three parts:</p>
          <ol className="mt-2 flex list-decimal flex-col gap-1 pl-5">
            <li>the class work and homework exercises the group got wrong most often, with their solutions;</li>
            <li>a fresh set of new exercises on the same topics;</li>
            <li>a new level check with exercises the students haven’t seen.</li>
          </ol>
          <p className="mt-2">
            It goes on the map right after lesson {n}, and the students are told. It starts as Not started: press Start learning when the class begins it.
          </p>
          <p className="mt-2 text-ink-2">Every extra stop moves the end of the course by one lesson. Managers see it as a delay.</p>
        </>
      ),
    });
  };
  const askUndo = () => {
    if (!undo) return;
    const p = byId.get(undo.place);
    const name = p ? shortName(p) : plainText(undo.place_title);
    const what =
      undo.action === 'start'
        ? { title: `Undo the start of ${name.toLowerCase()}?`, body: `It goes back to Not started. Your students can’t open it until you start it again, unless the place before it is done. Their work stays theirs.` }
        : undo.action === 'done'
          ? { title: `Undo Done for ${name.toLowerCase()}?`, body: `It goes back to Learning. The place after it closes again for your students until this one is done again. Their work stays theirs.` }
          : undo.action === 'set'
            ? { title: undo.setup ? 'Undo the group’s setup?' : 'Undo the lesson change?', body: `The group goes back exactly where it was before${undo.from_title ? `: ${plainText(undo.from_title)}` : ''}. Lessons marked as taught before the app by it go back too. Your students’ work stays theirs.` }
            : { title: `Remove ${name.toLowerCase()}?`, body: `It leaves the map and the group’s plan, so it is no longer a delay. Your students’ work on it stays theirs.` };
    setAsk({
      step: { action: 'undo', id: undo.id },
      icon: Undo2,
      title: what.title,
      confirm: undo.action === 'extra_stop' ? 'Remove it' : 'Undo',
      body: (
        <>
          <p>{what.body}</p>
          <p className="t-footnote mt-2 text-ink-3">
            {undo.by_migration ? 'This was set from the old lesson count' : `${undo.action === 'set' ? 'Set' : ACTION_WORDS[undo.action]} by ${undo.teacher?.name ?? 'a teacher'}`}, {when(undo.at)}.
          </p>
        </>
      ),
    });
  };

  const btn = 'inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[13.5px] font-bold disabled:opacity-60';
  const primary = `${btn} lift bg-primary text-on-primary hover:bg-primary-hover`;
  const outline = `${btn} border border-line-strong bg-surface text-ink hover:bg-surface-2`;
  const busy = step.isPending;
  const conflict = step.error instanceof ApiError && FLOW_CONFLICTS.has(step.error.code);
  const mark = place?.state === 'done' ? place.done : place?.started;

  const setupCard = !f.setup.done ? (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-control border border-primary/30 bg-accent-tint px-3.5 py-3">
      <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary text-on-primary" aria-hidden="true">
        <MapPin size={16} strokeWidth={2.4} />
      </span>
      <span className="min-w-0 flex-1 basis-48">
        <span className="t-subhead block font-bold text-ink">Where is your group?</span>
        <span className="t-footnote block text-ink-2">Choose the lesson the group is on now{f.setup.lesson ? `: we think lesson ${f.setup.lesson}` : ''}. The lessons before it count as taught before the app.</span>
      </span>
      <button type="button" onClick={() => (setSaid(null), setChanging(true))} className="lift inline-flex h-9 items-center gap-1.5 rounded-full bg-primary px-3.5 text-[13.5px] font-bold text-on-primary hover:bg-primary-hover">
        Choose the lesson
      </button>
    </div>
  ) : null;

  return (
    <div className={`flex flex-col gap-2.5 rounded-control border ${onDark ? 'border-line bg-surface' : 'border-line bg-surface-2'} ${compact ? 'px-3 py-2.5' : 'px-4 py-3.5'}`}>
      {setupCard}
      {place ? (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <span className={`flex size-8 shrink-0 items-center justify-center rounded-[9px] text-[14px] font-bold tabular ${place.kind === 'extra_stop' ? 'bg-teal text-surface' : 'bg-primary text-on-primary'}`} aria-hidden="true">
            {place.kind === 'extra_stop' ? <RotateCcw size={15} strokeWidth={2.6} /> : place.lesson}
          </span>
          <Link to={placeLink(groupId, place)} className="group min-w-0 flex-1 basis-44">
            <span className="t-micro block text-ink-3">{finished ? 'Every lesson is done' : place.state === 'learning' ? 'Learning now' : 'Next to start'}</span>
            <span className="t-subhead flex items-center gap-1 font-bold text-ink group-hover:underline">
              <span className="min-w-0">{plainText(place.title)}</span>
              <ChevronRight size={14} className="shrink-0 text-ink-3" aria-hidden="true" />
            </span>
          </Link>
          <Pill tone={STATE[place.state].tone}>{STATE[place.state].text}</Pill>
        </div>
      ) : (
        <p className="t-subhead text-ink-2">The course has no lessons yet.</p>
      )}
      {!compact && mark && (
        <p className="t-footnote text-ink-3">
          {mark.by_migration ? 'Set from the old lesson count' : mark.outside ? 'Taught before the app' : `${place?.state === 'done' ? 'Confirmed done' : 'Started'} by ${mark.teacher?.name ?? 'a teacher'}`}, {when(mark.at)}.
        </p>
      )}
      {(startPlace || donePlace || after || undo || f.setup.done) && (
        <div className="flex flex-wrap items-center gap-2">
          {startPlace && (
            <button type="button" onClick={start} disabled={busy} className={primary}>
              {busy && step.variables?.action === 'start' ? <Spinner className="size-3.5" /> : <Play size={14} strokeWidth={2.6} aria-hidden="true" />}
              Start learning{startPlace.id !== place?.id ? `: ${shortName(startPlace).toLowerCase()}` : ''}
            </button>
          )}
          {donePlace && (
            <button type="button" onClick={askDone} disabled={busy} className={primary}>
              <Check size={15} strokeWidth={2.8} aria-hidden="true" /> Confirm done
            </button>
          )}
          {after && (
            <button type="button" onClick={askExtra} disabled={busy} className={outline} title={`A revision stop after lesson ${after.lesson}, built by the app`}>
              <Plus size={15} strokeWidth={2.6} aria-hidden="true" /> Add extra stop
            </button>
          )}
          {f.setup.done && (
            <button type="button" onClick={() => (setSaid(null), setChanging(true))} disabled={busy} className={outline} title="Set the lesson the group is really on">
              <ListOrdered size={15} aria-hidden="true" /> Change lesson
            </button>
          )}
          {undo && (
            <button type="button" onClick={askUndo} disabled={busy} className={`${btn} text-ink-2 hover:bg-surface hover:text-ink`} aria-label={`Undo: ${ACTION_WORDS[undo.action].toLowerCase()} ${plainText(undo.place_title)}`} title={`Undo: ${ACTION_WORDS[undo.action].toLowerCase()} ${plainText(undo.place_title)}`}>
              <Undo2 size={15} aria-hidden="true" /> Undo
            </button>
          )}
        </div>
      )}
      {said && !step.isPending && !step.error && (
        <p className="t-footnote text-good" role="status">
          {said}
        </p>
      )}
      {step.error && !ask ? (
        <p className={`t-footnote ${conflict ? 'text-watch' : 'text-bad'}`} role="alert">
          {describeError(step.error)}
        </p>
      ) : null}
      {changing && (
        <LessonChangeDialog
          groupId={groupId}
          flow={f}
          onClose={() => setChanging(false)}
          onDone={(c) => {
            setChanging(false);
            setSaid(changeWords(c));
          }}
        />
      )}
      {ask && (
        <Modal
          title={ask.title}
          onClose={() => (step.reset(), setAsk(null))}
          width={480}
          footer={
            <>
              <button type="button" onClick={() => (step.reset(), setAsk(null))} className="h-10 rounded-full border border-line-strong px-4 text-[14px] font-bold text-ink hover:bg-surface-2">
                Cancel
              </button>
              <button type="button" onClick={() => run(ask.step, (nf) => doneWords(ask.step, nf))} disabled={busy} className="lift inline-flex h-10 items-center gap-1.5 rounded-full bg-primary px-4 text-[14px] font-bold text-on-primary hover:bg-primary-hover disabled:opacity-60">
                {busy ? <Spinner className="size-4" /> : <ask.icon size={16} strokeWidth={2.6} aria-hidden="true" />} {ask.confirm}
              </button>
            </>
          }>
          <div className="t-subhead text-ink">{ask.body}</div>
          {step.error ? (
            <p className="t-footnote mt-3 text-bad" role="alert">
              {describeError(step.error)}
            </p>
          ) : null}
        </Modal>
      )}
    </div>
  );
}

/** What the teacher is told after an action that asked first. */
function doneWords(s: FlowStep, f: Flow): string {
  const byId = new Map(f.places.map((p) => [p.id, p]));
  if (s.action === 'done') {
    const p = byId.get(s.place);
    return `${p ? shortName(p) : 'It'} is done. Your students can open the next place early. Start it when the class begins it.`;
  }
  if (s.action === 'extra_stop') {
    const stop = [...f.places].reverse().find((p) => p.kind === 'extra_stop' && p.state === 'not_yet');
    return `${stop ? shortName(stop) : 'The extra stop'} is on the map. Press Start learning when the class begins it.`;
  }
  if (s.action === 'undo') return 'Undone.';
  return '';
}

const ACTION_WORDS: Record<FlowAction['action'], string> = { start: 'Started', done: 'Confirmed done', extra_stop: 'Added', undo: 'Undid', set: 'Set the lesson to' };
const ACTION_ICON: Record<FlowAction['action'], LucideIcon> = { start: Play, done: Check, extra_stop: Plus, undo: Undo2, set: ListOrdered };

/** A log entry in words. */
function actionText(a: FlowAction, undid: FlowAction | undefined): string {
  if (a.action === 'undo') return `Undid: ${undid ? actionText(undid, undefined).replace(/^./, (x) => x.toLowerCase()) : plainText(a.place_title)}`;
  if (a.action === 'set') {
    if (a.setup) return `Set up at ${plainText(a.place_title)}`;
    const j = a.jump ?? 0;
    return `Moved the group from ${a.from_title ? plainText(a.from_title) : 'its place'} to ${plainText(a.place_title)} (${j > 0 ? `${j} on` : `${-j} back`})`;
  }
  return `${ACTION_WORDS[a.action]} ${plainText(a.place_title)}`;
}

/** The flow's log, newest first: who did what, and when; what was undone says so. */
export function FlowLog({ flow }: { flow: Flow }) {
  const [all, setAll] = useState(false);
  const byId = new Map(flow.log.map((a) => [a.id, a]));
  const list = all ? flow.log : flow.log.slice(0, 8);
  return (
    <section className="flex flex-col gap-2.5" aria-labelledby="fl-title">
      <h2 id="fl-title" className="t-title3 flex items-center gap-2 text-ink">
        <History size={19} className="text-ink-3" aria-hidden="true" /> What happened
      </h2>
      {flow.log.length === 0 ? (
        <p className="t-subhead text-ink-2">Nothing yet. Press Start learning when the class begins the first lesson.</p>
      ) : (
        <ol className="divide-y divide-line overflow-hidden rounded-card border border-line bg-surface">
          {list.map((a) => {
            const Icon = ACTION_ICON[a.action];
            const undid = a.undoes != null ? byId.get(a.undoes) : undefined;
            const text = actionText(a, undid);
            return (
              <li key={a.id} className="flex items-start gap-3 px-4 py-2.5">
                <span className={`mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full ${a.undone_at ? 'bg-surface-2 text-ink-3' : a.action === 'done' ? 'bg-good-tint text-good' : a.action === 'extra_stop' ? 'bg-teal/15 text-teal' : a.action === 'set' ? 'bg-watch-tint text-watch' : 'bg-accent-tint text-accent'}`} aria-hidden="true">
                  <Icon size={14} strokeWidth={2.6} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className={`t-subhead block ${a.undone_at ? 'text-ink-3 line-through decoration-1' : 'text-ink'}`}>{text}</span>
                  {a.reason && <span className="t-footnote block text-ink-2">“{a.reason}”</span>}
                  <span className="t-footnote block text-ink-3">
                    {a.by_migration ? 'From the old lesson count' : a.by_admin ? `${a.by_admin}, a manager` : (a.teacher?.name ?? 'A teacher')}, {when(a.at)}
                  </span>
                </span>
                <span className="flex flex-col items-end gap-1">
                  {a.undone_at && <Pill tone="neutral">Undone</Pill>}
                  {a.action === 'set' && (a.needs_review || a.reviewed_at) && !a.undone_at && <Pill tone={a.reviewed_at ? 'good' : 'watch'}>{a.reviewed_at ? `Reviewed${a.reviewed_by ? ` by ${a.reviewed_by}` : ''}` : 'A manager will review it'}</Pill>}
                </span>
              </li>
            );
          })}
        </ol>
      )}
      {flow.log.length > 8 && (
        <button type="button" onClick={() => setAll((x) => !x)} className="t-subhead self-start font-bold text-accent hover:underline">
          {all ? 'Show fewer' : `Show all ${flow.log.length}`}
        </button>
      )}
    </section>
  );
}
