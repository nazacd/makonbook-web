import { ArrowLeft, ChevronDown, Eye } from 'lucide-react';
import { useState } from 'react';
import { Link, useParams } from 'react-router';

import { ApiError } from '@/api/client';
import { describeError } from '@/api/errors';
import { isTestKind, KIND_NAME, lessonsById, similarPlace, stopTitle, useFoundationGroup, useFoundationMap, useFoundationStudent, type ExtraStop, type FoundationItem, type FoundationMap, type ItemState, type StudentWork as Work } from '@/api/foundation';
import { fieldsOf, isSelfItem } from '@/components/lesson/AnswerInput';
import { AnswerOf, Problem } from '@/components/lesson/Blocks';
import { MathProvider, Rich, Tex } from '@/components/lesson/Math';
import { Notice } from '@/components/Notice';
import { EmptyState, Skeleton } from '@/components/States';
import { Pill, Segmented } from '@/components/ui';
import { normalCase } from '@/lib/groups';
import { useTitle } from '@/lib/title';

// "/groups/:id/foundation/students/:clientId": a student's Foundation work
// for their teacher, read only (the owner's answer 4: nobody else changes a
// student's work, so there is no button here that would). Every attempt
// with each exercise's answer, result, tries and time, then the latest
// checks one by one ("your turn" tries included), newest first.

type Attempt = Work['attempts'][number];
type Answer = Work['answers'][number];

const when = (iso: string) => new Date(iso).toLocaleString('en-GB', { timeZone: 'Asia/Tashkent', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const RESULT: Record<string, { tone: 'good' | 'bad' | 'watch' | 'info' | 'neutral'; text: string }> = {
  right: { tone: 'good', text: 'Right' },
  wrong: { tone: 'bad', text: 'Wrong' },
  form: { tone: 'watch', text: 'Not in the asked form' },
  unreadable: { tone: 'info', text: 'Can’t be read' },
  blank: { tone: 'neutral', text: 'No answer' },
};

function placeName(kind: string, place: string, map: FoundationMap | undefined, stops: ExtraStop[] = []): string {
  if (kind === 'stop_review' || kind === 'stop_fresh' || kind === 'stop_level_check') {
    const x = stops.find((s) => s.id === place);
    return `${KIND_NAME[kind]}, ${x ? stopTitle(x.number, x.lesson).toLowerCase() : 'an extra stop'}`;
  }
  if (kind === 'homework_similar') {
    const l = lessonsById(map).get(similarPlace(place).lesson);
    return `${KIND_NAME[kind]}${l ? ` for a homework mistake, lesson ${l.number}: ${l.title}` : ''}`;
  }
  if (kind === 'checkpoint') {
    const u = map?.units.find((x) => x.id === place);
    return u ? `Stop ${u.number} checkpoint` : 'Stop checkpoint';
  }
  if (kind === 'month_test') {
    const t = map?.tests.find((x) => x.id === place);
    return t ? `Month ${t.month} test` : 'Month test';
  }
  const l = lessonsById(map).get(place);
  return `${KIND_NAME[kind as keyof typeof KIND_NAME] ?? kind}${l ? `, lesson ${l.number}: ${l.title}` : ''}`;
}

export function StudentWork() {
  const { id = '', clientId = '' } = useParams();
  const groupId = Number(id);
  const q = useFoundationStudent(groupId, Number(clientId));
  const map = useFoundationMap();
  // The group's extra stops, to name the attempts at them.
  const group = useFoundationGroup(groupId);
  const stops = group.data?.extra_stops ?? [];
  const name = q.data ? normalCase(`${q.data.student.first_name} ${q.data.student.last_name}`) : 'Student';
  useTitle(`${name}: Foundation work`);
  const [tab, setTab] = useState<'attempts' | 'checks'>('attempts');
  return (
    <div className="mx-auto w-full max-w-[900px]">
      <Link to={`/groups/${groupId}?tab=foundation`} className="t-subhead mb-3 inline-flex items-center gap-1.5 font-semibold text-ink-2 hover:text-ink">
        <ArrowLeft size={16} aria-hidden="true" /> The group
      </Link>
      {q.isPending ? (
        <div className="flex flex-col gap-3">
          <Skeleton height={90} radius={16} />
          <Skeleton height={300} radius={16} />
        </div>
      ) : q.isError ? (
        <Notice tone={q.error instanceof ApiError && q.error.status === 404 ? 'info' : 'error'} message={q.error instanceof ApiError && q.error.status === 404 ? 'This student isn’t in the group now.' : describeError(q.error)} />
      ) : (
        <MathProvider macros={map.data?.macros}>
          <header className="mb-4 rounded-card border border-line bg-surface p-4 md:p-5">
            <p className="t-micro text-ink-3">Foundation Math</p>
            <h1 className="text-[26px] font-semibold leading-8 tracking-[-0.02em] text-title">{name}</h1>
            <p className="t-subhead mt-1 flex items-center gap-1.5 text-ink-2">
              <Eye size={15} className="shrink-0" aria-hidden="true" /> Read only. A student’s work is their own: nobody can change it.
            </p>
          </header>
          <div className="mb-4 max-w-full overflow-x-auto no-scrollbar">
            <Segmented
              label="Work"
              value={tab}
              onChange={setTab}
              options={[
                { value: 'attempts', label: 'Practice and tests', count: q.data.attempts.length },
                { value: 'checks', label: 'Every check', count: q.data.answers.length },
              ]}
            />
          </div>
          {tab === 'attempts' ? <Attempts w={q.data} map={map.data} stops={stops} /> : <Checks w={q.data} map={map.data} />}
        </MathProvider>
      )}
    </div>
  );
}

function Attempts({ w, map, stops }: { w: Work; map: FoundationMap | undefined; stops: ExtraStop[] }) {
  if (w.attempts.length === 0) return <EmptyState icon={Eye} title="Nothing yet" message="The student hasn’t started any practice of this course." />;
  // Newest first.
  const list = [...w.attempts].reverse();
  return (
    <ul className="flex flex-col gap-2.5">
      {list.map((a) => (
        <li key={a.id}>
          <AttemptCard a={a} w={w} map={map} stops={stops} />
        </li>
      ))}
    </ul>
  );
}

function AttemptCard({ a, w, map, stops }: { a: Attempt; w: Work; map: FoundationMap | undefined; stops: ExtraStop[] }) {
  const [open, setOpen] = useState(false);
  const test = isTestKind(a.kind);
  const status = a.finished_at ? (a.percent != null ? `${a.correct} of ${a.total} right, ${a.percent}%` : 'Finished') : `${a.final} of ${a.items} done`;
  return (
    <article className="overflow-hidden rounded-card border border-line bg-surface">
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex w-full flex-wrap items-center gap-x-3 gap-y-1.5 px-4 py-3 text-left hover:bg-surface-2">
        <span className="min-w-0 flex-1 basis-56">
          <span className="t-subhead block font-bold text-ink">{placeName(a.kind, a.place, map, stops)}</span>
          <span className="t-footnote block text-ink-2">
            Started {when(a.started_at)}
            {a.finished_at ? `, finished ${when(a.finished_at)}` : ', not finished'}
          </span>
        </span>
        <span className="flex flex-wrap items-center gap-1.5">
          {test && a.passed != null && <Pill tone={a.passed ? 'good' : 'watch'}>{a.passed ? 'Passed' : 'Not passed'}</Pill>}
          {a.late && <Pill tone="bad">Late</Pill>}
          <Pill tone={a.finished_at ? 'neutral' : 'primary'}>{status}</Pill>
          <ChevronDown size={17} className={`text-ink-3 transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
        </span>
      </button>
      {open && (
        <ol className="flex flex-col divide-y divide-line border-t border-line">
          {a.item_ids.map((id, k) => (
            <li key={id} className="px-4 py-3">
              <ItemWork n={k + 1} it={w.items[id]} s={a.states[id]} w={w} />
            </li>
          ))}
        </ol>
      )}
    </article>
  );
}

function ItemWork({ n, it, s, w }: { n: number; it: FoundationItem | undefined; s: ItemState | undefined; w: Work }) {
  if (!it) return null;
  const self = isSelfItem(it);
  const set = w.sets[it.set];
  const r = s?.result ? RESULT[s.result] : null;
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <span className="t-footnote flex size-6 items-center justify-center rounded-[7px] bg-surface-2 font-bold text-ink tabular">{n}</span>
        {self ? <Pill tone="neutral">{s?.final ? (s.result === 'right' ? 'Said: got it' : 'Said: not yet') : 'Not done'}</Pill> : r ? <Pill tone={r.tone}>{r.text}</Pill> : <Pill tone="neutral">Not answered</Pill>}
        {s && s.tries > 0 && <span className="t-footnote text-ink-3">{s.tries === 1 ? '1 wrong try' : `${s.tries} wrong tries`}</span>}
        {s && s.seconds > 0 && <span className="t-footnote text-ink-3">{Math.max(1, Math.round(s.seconds / 60))} min</span>}
      </div>
      <div className="lx min-w-0 text-ink">
        {set && (
          <p className="t-footnote text-ink-2">
            <Rich text={set.instruction} />
          </p>
        )}
        <Problem it={it} figures={w.figures} />
      </div>
      {!self && s && <Typed it={it} parts={s.parts} reads={s.marks.map((m) => m.read)} messages={s.marks.map((m) => m.message)} />}
      {(it.answer || it.answer_figure) && (
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 rounded-control bg-good-tint px-3.5 py-2">
          <span className="t-micro text-good">The answer</span>
          <div className="min-w-0 flex-1">
            <AnswerOf answer={it.answer} corrected={it.answer_corrected} figure={it.answer_figure ? w.figures[it.answer_figure] : null} teacher />
          </div>
        </div>
      )}
      {it.note && <p className="t-footnote text-ink-2">Note: {it.note}</p>}
    </div>
  );
}

function Typed({ it, parts, reads, messages }: { it: FoundationItem; parts: string[]; reads: (string | undefined)[]; messages: (string | undefined)[] }) {
  const fields = fieldsOf(it);
  if (!parts.some((p) => p.trim())) return <p className="t-footnote text-ink-3">No answer typed.</p>;
  return (
    <div className="flex flex-col gap-0.5 rounded-control bg-surface-2 px-3.5 py-2">
      <span className="t-micro text-ink-2">Their answer</span>
      {parts.map((p, i) => (
        <p key={i} className="flex min-w-0 flex-wrap items-baseline gap-x-2 text-ink">
          {fields.length > 1 && <span className="t-footnote font-bold text-ink-2">{fields[i]?.label ?? `Part ${i + 1}`}:</span>}
          <span className="break-all font-mono text-[14.5px]">{p}</span>
          {reads[i] && (
            <span className="lx text-ink-2">
              (read as <Tex tex={reads[i]!} />)
            </span>
          )}
          {messages[i] && <span className="t-footnote text-ink-2">{messages[i]}</span>}
        </p>
      ))}
    </div>
  );
}

function Checks({ w, map }: { w: Work; map: FoundationMap | undefined }) {
  if (w.answers.length === 0) return <EmptyState icon={Eye} title="No checks yet" message="Every answer the student checks shows here, newest first." />;
  return (
    <ul className="flex flex-col gap-2">
      {w.answers.map((x: Answer) => {
        const it = w.items[x.item_id];
        const r = RESULT[x.result];
        const where = x.kind === 'try' ? `Your turn${x.lesson_id ? `, lesson ${lessonsById(map).get(x.lesson_id)?.number ?? ''}` : ''}` : x.kind === 'self' ? 'Checked by themselves' : (KIND_NAME[x.kind as keyof typeof KIND_NAME] ?? x.kind);
        return (
          <li key={x.id} className="flex flex-col gap-2 rounded-card border border-line bg-surface px-4 py-3">
            <div className="flex flex-wrap items-center gap-2">
              {r && <Pill tone={r.tone}>{r.text}</Pill>}
              <span className="t-footnote font-bold text-ink">{where}</span>
              <span className="t-footnote text-ink-3">{when(x.at)}</span>
            </div>
            {it && (
              <div className="lx min-w-0 text-ink">
                <Problem it={it} figures={w.figures} />
              </div>
            )}
            {it && x.kind !== 'self' && <Typed it={it} parts={x.parts} reads={x.marks.map((m) => m.read)} messages={x.marks.map((m) => m.message)} />}
          </li>
        );
      })}
    </ul>
  );
}
