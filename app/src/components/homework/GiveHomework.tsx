import { ArrowLeft, Check, ChevronDown, FileText, Search } from 'lucide-react';
import { useRef, useState } from 'react';
import { Link } from 'react-router';

import { ApiError } from '@/api/client';
import { describeError } from '@/api/errors';
import { useGive, useHomeworkHome, useSetQuestions, useSets, type GiveResult, type HomeworkGroup, type HomeworkSet } from '@/api/homeworkSets';
import { dueLong, fromLocalInput, toLocalInput } from '@/components/assignments/format';
import { Notice } from '@/components/Notice';
import { Skeleton } from '@/components/States';
import { Action, Modal } from '@/components/ui';
import { useNow } from '@/lib/clock';
import { parseClassName } from '@/lib/groups';
import { formatDate, schoolDate } from '@/lib/schedule';

// Giving homework: a saved set, or what a group had before, to one group or
// more. Everything is chosen already (all the questions, the set's title, the
// next lesson as the deadline), so one press is enough; the rest is under
// "More". Each group answers on its own.

const MOST = 60;
export type What = { set: HomeworkSet } | { again: { assignment_id: string; title: string; questions: number } };
const day = (iso: string) => formatDate(schoolDate(Date.parse(iso)));
export const questionsText = (n: number) => `${n} ${n === 1 ? 'question' : 'questions'}`;

export function GiveHomework({ what: given, group, onClose }: { what?: What; /** Ticked at the start. */ group?: number; onClose: () => void }) {
  const [what, setWhat] = useState<What | null>(given ?? null);
  if (!what) return <ChooseSet group={group} onChoose={setWhat} onClose={onClose} />;
  return <Give key={'set' in what ? what.set.id : what.again.assignment_id} what={what} group={group} onBack={given ? undefined : () => setWhat(null)} onClose={onClose} />;
}

function ChooseSet({ group, onChoose, onClose }: { group?: number; onChoose: (w: What) => void; onClose: () => void }) {
  const [q, setQ] = useState('');
  const sets = useSets(q.trim(), false, 0);
  const home = useHomeworkHome({ group }).data;
  const g = home?.groups.find((x) => x.id === group);
  const last = g?.last_given;
  const row = 'flex w-full items-center gap-3 rounded-control border border-line px-3.5 py-3 text-left hover:bg-surface-2';
  return (
    <Modal title="Give homework" subtitle={g ? `To ${parseClassName(g.name).title}. Choose what to give.` : 'Choose what to give.'} onClose={onClose}>
      <label className="relative mb-3 block">
        <span className="sr-only">Search your sets</span>
        <Search size={16} aria-hidden="true" className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-3" />
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search your sets" className="h-11 w-full rounded-control border border-line bg-surface pl-10 pr-3 text-[15px] text-ink outline-none placeholder:text-ink-3 focus:border-accent" />
      </label>
      <ul className="flex flex-col gap-2">
        {last && !q && (
          <li>
            <button type="button" onClick={() => onChoose({ again: last })} className={row}>
              <span className="min-w-0 flex-1">
                <span className="t-subhead block truncate font-semibold text-ink">{last.title}, again</span>
                <span className="t-caption font-medium text-ink-2">
                  {questionsText(last.questions)}, this group had it on {day(last.given_at)}
                </span>
              </span>
            </button>
          </li>
        )}
        {sets.isPending ? (
          <Skeleton height={120} radius={12} />
        ) : (
          (sets.data?.sets ?? []).map((s) => (
            <li key={s.id}>
              {s.state === 'ready' ? (
                <button type="button" onClick={() => onChoose({ set: s })} className={row}>
                  <FileText size={18} className="shrink-0 text-accent" aria-hidden="true" />
                  <span className="min-w-0 flex-1">
                    <span className="t-subhead block truncate font-semibold text-ink">{s.title}</span>
                    <span className="t-caption font-medium text-ink-2">
                      {questionsText(s.questions)}
                      {s.given.times > 0 && `, given ${s.given.times === 1 ? 'once' : `${s.given.times} times`}`}
                    </span>
                  </span>
                </button>
              ) : (
                <Link to={`/homework/sets/${s.id}`} className={`${row} opacity-70`}>
                  <FileText size={18} className="shrink-0 text-ink-3" aria-hidden="true" />
                  <span className="min-w-0 flex-1">
                    <span className="t-subhead block truncate font-semibold text-ink">{s.title}</span>
                    <span className="t-caption font-medium text-ink-2">{s.state === 'check' ? `${questionsText(s.to_check)} to check first` : s.state === 'reading' ? 'Being read' : 'Couldn’t be read'}</span>
                  </span>
                </Link>
              )}
            </li>
          ))
        )}
      </ul>
      {sets.data?.sets.length === 0 && <p className="t-subhead py-4 text-center text-ink-2">{q ? `Nothing matches “${q.trim()}”.` : `You have no saved sets yet.${home?.import.on ? ' Bring in a PDF first.' : ''}`}</p>}
      <Link to={`/assignments/new${group ? `?group=${group}` : ''}`} className="t-subhead mt-4 inline-block font-semibold text-accent hover:underline">
        From a lesson or the question bank instead
      </Link>
    </Modal>
  );
}

function Give({ what, group, onBack, onClose }: { what: What; group?: number; onBack?: () => void; onClose: () => void }) {
  const set = 'set' in what ? what.set : null;
  const title = set ? set.title : (what as { again: { title: string } }).again.title;
  const count = set ? set.questions : (what as { again: { questions: number } }).again.questions;
  const home = useHomeworkHome({ group, set: set?.id });
  const give = useGive();
  const now = useNow();
  // One key per opening: pressing twice, or again after a lost connection, gives once.
  const [key] = useState(() => crypto.randomUUID());
  const [picked, setPicked] = useState<number[]>(group ? [group] : []);
  const [due, setDue] = useState<Record<number, string>>({});
  const [more, setMore] = useState(count > MOST);
  const [name, setName] = useState(title);
  const [note, setNote] = useState('');
  const [later, setLater] = useState('');
  const [left, setLeft] = useState<Set<string> | null>(count > MOST ? new Set() : null); // chosen questions; null: all
  const questions = useSetQuestions(set?.id ?? '', !!set && more);
  const usable = (questions.data?.questions ?? []).filter((q) => q.state !== 'left_out');
  const groups = home.data?.groups ?? [];
  const dueOf = (g: HomeworkGroup) => due[g.id] ?? toLocalInput(g.give.due_at);
  const opens = later ? Date.parse(fromLocalInput(later)) : now;
  const bad = groups.filter((g) => picked.includes(g.id) && !(Date.parse(fromLocalInput(dueOf(g))) > opens));
  const n = left ? left.size : count;
  const ready = picked.length > 0 && bad.length === 0 && n > 0 && n <= MOST && name.trim() !== '';
  const toCheck = give.error instanceof ApiError && give.error.code === 'set_not_ready' ? (give.error.detail?.to_check ?? 0) : null;
  const sent = useRef(false); // a double press sends once
  const send = () => {
    if (sent.current) return;
    sent.current = true;
    const body = {
      key,
      ...(set ? { set_id: set.id } : { assignment_id: (what as { again: { assignment_id: string } }).again.assignment_id }),
      ...(left ? { question_ids: usable.filter((q) => left.has(q.id)).map((q) => q.id) } : {}),
      ...(name.trim() !== title ? { title: name.trim() } : {}),
      ...(note.trim() ? { instructions: note.trim() } : {}),
      groups: groups.filter((g) => picked.includes(g.id)).map((g) => ({ id: g.id, opens_at: later ? fromLocalInput(later) : null, due_at: fromLocalInput(dueOf(g)) })),
    };
    give.mutate(body, {
      onError: () => {
        sent.current = false;
      },
    });
  };

  if (give.data) return <Given title={name} results={give.data} onClose={onClose} />;
  return (
    <Modal
      title={`Give “${title}”`}
      subtitle={`${questionsText(n)}. Students get it as ordinary homework.`}
      onClose={onClose}
      footer={
        <>
          {onBack && (
            <button type="button" onClick={onBack} className="t-subhead mr-auto inline-flex items-center gap-1 font-semibold text-ink-2 hover:text-ink">
              <ArrowLeft size={15} aria-hidden="true" /> Back
            </button>
          )}
          <Action onClick={send} disabled={!ready || give.isPending} icon={Check}>
            {give.isPending ? 'Giving…' : picked.length > 1 ? `Give to ${picked.length} groups` : 'Give homework'}
          </Action>
        </>
      }>
      {home.isPending ? (
        <Skeleton height={180} radius={12} />
      ) : (
        <ul className="flex flex-col gap-2" aria-label="Groups">
          {groups.map((g) => {
            const on = picked.includes(g.id);
            return (
              <li key={g.id} className={`rounded-control border px-3.5 py-3 ${on ? 'border-primary bg-accent-tint/50' : 'border-line'}`}>
                <label className="flex cursor-pointer items-start gap-3">
                  <input type="checkbox" checked={on} onChange={() => setPicked((p) => (on ? p.filter((x) => x !== g.id) : [...p, g.id]))} className="mt-0.5 size-5 shrink-0 accent-[var(--color-primary)]" />
                  <span className="min-w-0 flex-1">
                    <span className="t-subhead block font-semibold text-ink">{parseClassName(g.name).title}</span>
                    <span className="t-caption block truncate font-medium text-ink-2">{g.name}</span>
                    {g.had_set_at && <span className="t-caption block font-semibold text-watch">They had this set on {day(g.had_set_at)}. You can give it again.</span>}
                  </span>
                </label>
                {on && (
                  <label className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 pl-8">
                    <span className="t-footnote font-semibold text-ink-2">Until</span>
                    <input type="datetime-local" value={dueOf(g)} onChange={(e) => setDue((d) => ({ ...d, [g.id]: e.target.value }))} aria-label={`Deadline for ${parseClassName(g.name).title}`} aria-invalid={bad.includes(g)} className="h-9 rounded-chip border border-line bg-surface px-2.5 text-[14px] text-ink aria-[invalid=true]:border-bad" />
                    <span className={`t-caption font-medium ${bad.includes(g) ? 'text-bad' : 'text-ink-3'}`}>{bad.includes(g) ? 'The deadline must be after it opens.' : due[g.id] ? '' : g.give.why === 'next_lesson' ? 'Their next lesson' : 'No lesson on the schedule'}</span>
                  </label>
                )}
              </li>
            );
          })}
        </ul>
      )}
      <button type="button" onClick={() => setMore((m) => !m)} aria-expanded={more} className="t-subhead mt-4 inline-flex items-center gap-1 font-semibold text-accent hover:underline">
        Title, instructions{set ? ', some of the questions' : ''} <ChevronDown size={15} className={`transition-transform ${more ? 'rotate-180' : ''}`} aria-hidden="true" />
      </button>
      {more && (
        <div className="mt-3 flex flex-col gap-3.5">
          <label className="block">
            <span className="t-footnote mb-1 block font-semibold text-ink-2">Title</span>
            <input value={name} onChange={(e) => setName(e.target.value)} maxLength={120} className="h-11 w-full rounded-control border border-line bg-surface px-3 text-[15px] text-ink outline-none focus:border-accent" />
          </label>
          <label className="block">
            <span className="t-footnote mb-1 block font-semibold text-ink-2">Instructions (optional)</span>
            <textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={2000} rows={2} className="w-full resize-none rounded-control border border-line bg-surface px-3 py-2 text-[15px] text-ink outline-none focus:border-accent" />
          </label>
          <label className="block">
            <span className="t-footnote mb-1 block font-semibold text-ink-2">Opens (empty: now)</span>
            <input type="datetime-local" value={later} onChange={(e) => setLater(e.target.value)} className="h-11 rounded-control border border-line bg-surface px-3 text-[15px] text-ink" />
          </label>
          {set && (
            <fieldset>
              <legend className="t-footnote mb-1 font-semibold text-ink-2">
                Questions: {left ? `${left.size} of ${count}` : `all ${count}`}
                {count > MOST && ` (${MOST} at most)`}
              </legend>
              {questions.isPending ? (
                <Skeleton height={40} radius={10} />
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {usable.map((q) => {
                    const on = !left || left.has(q.id);
                    return (
                      <button
                        key={q.id}
                        type="button"
                        aria-pressed={on}
                        aria-label={`Question ${q.number}`}
                        onClick={() => {
                          const next = new Set(left ?? usable.map((x) => x.id));
                          if (on) next.delete(q.id);
                          else next.add(q.id);
                          setLeft(next.size === usable.length && count <= MOST ? null : next);
                        }}
                        className={`t-number flex size-9 items-center justify-center rounded-chip border text-[14px] ${on ? 'border-primary bg-primary text-on-primary' : 'border-line text-ink-3 hover:text-ink'}`}>
                        {q.number}
                      </button>
                    );
                  })}
                </div>
              )}
            </fieldset>
          )}
        </div>
      )}
      {give.isError && (
        <div className="mt-4">
          <Notice tone="error" title="It wasn’t given" message={toCheck != null ? `${questionsText(toCheck)} of this set still wait to be checked.` : describeError(give.error)} />
        </div>
      )}
    </Modal>
  );
}

function Given({ title, results, onClose }: { title: string; results: GiveResult[]; onClose: () => void }) {
  const ok = results.filter((r) => r.status === 'given').length;
  return (
    <Modal title={ok ? 'Homework given' : 'It wasn’t given'} subtitle={ok ? `“${title}”. The students are told.` : undefined} onClose={onClose} footer={<Action onClick={onClose}>Done</Action>}>
      <ul className="flex flex-col gap-2" role="status">
        {results.map((r) => (
          <li key={r.group_id} className={`flex items-start gap-3 rounded-control border px-3.5 py-3 ${r.status === 'given' ? 'border-good/30 bg-good-tint' : 'border-bad/30 bg-bad-tint'}`}>
            {r.status === 'given' && <Check size={18} strokeWidth={3} className="mt-0.5 shrink-0 text-good" aria-hidden="true" />}
            <span className="min-w-0 flex-1">
              <span className="t-subhead block font-semibold text-ink">{parseClassName(r.group_name).title}</span>
              <span className="t-caption block font-medium text-ink-2">{r.status === 'given' ? `Until ${dueLong(r.due_at!)}` : r.code === 'forbidden' ? 'This isn’t one of your groups.' : (r.message ?? 'Please try again.')}</span>
            </span>
            {r.assignment_id && (
              <Link to={`/assignments/${r.assignment_id}`} className="t-footnote shrink-0 font-semibold text-accent hover:underline">
                Open
              </Link>
            )}
          </li>
        ))}
      </ul>
    </Modal>
  );
}
