import { Archive, ArchiveRestore, BookOpenCheck, Check, ChevronLeft, ChevronRight, CloudOff, FileText, FileUp, Pencil, Search, Trash2, X } from 'lucide-react';
import { useEffect, useRef, useState, type DragEvent } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Link, Navigate, useSearchParams } from 'react-router';

import { ApiError } from '@/api/client';
import { noteAiRefusal, useAiAnswer } from '@/api/consent';
import { describeError } from '@/api/errors';
import { SETS_PAGE, setsChanged, useAnswerLesson, useChangeSet, useDeleteSet, useHomeworkHome, useSets, type HomeworkGroup, type HomeworkHome, type HomeworkSet } from '@/api/homeworkSets';
import { dueShort } from '@/components/assignments/format';
import { GiveHomework, questionsText, type What } from '@/components/homework/GiveHomework';
import { MakoOff } from '@/components/consent/AiPermission';
import { Notice } from '@/components/Notice';
import { EmptyState, ErrorState, Skeleton } from '@/components/States';
import { PageHeader, Pill, Progress, Segmented } from '@/components/ui';
import { useNow } from '@/lib/clock';
import { confirm } from '@/lib/confirm';
import { parseClassName } from '@/lib/groups';
import { beginUpload, forgetUpload, readAgain, useUploads, type Upload } from '@/lib/homework/upload';
import { formatDate } from '@/lib/schedule';
import { useTitle } from '@/lib/title';

// The teacher's "/homework": the groups, those without homework since their
// last lesson first (give some, or say it was on paper or not this time); a
// PDF to bring in; and the saved sets. The reminders and the notices of a set
// that is ready open it with `?group=` or `?set=`.

export function TeacherHomework() {
  useTitle('Homework');
  const [params] = useSearchParams();
  const group = Number(params.get('group')) || undefined;
  const set = params.get('set');
  const home = useHomeworkHome({ group });
  const [giving, setGiving] = useState<{ what?: What; group?: number } | null>(null);
  if (set) return <Navigate to={`/homework/sets/${set}`} replace />;
  // Not theirs, or an API without it: the assignments are the page.
  if (home.data === null) return <Navigate to="/assignments" replace />;
  const d = home.data;
  return (
    <div className="mx-auto w-full max-w-[1000px]">
      <PageHeader
        icon={BookOpenCheck}
        title="Homework"
        subtitle={d && isOff(d.import) ? 'Give your groups homework, and see who has none since the last lesson.' : 'Give your groups a saved set, or bring in your own PDF.'}
        actions={
          <Link to="/assignments/new" className="inline-flex h-10 items-center rounded-full border border-line-strong bg-surface px-4 text-[14px] font-bold text-ink hover:bg-surface-2">
            From a lesson or the bank
          </Link>
        }
      />
      {home.isPending ? (
        <Skeleton height={320} radius={16} />
      ) : home.isError || !d ? (
        <ErrorState title="Homework didn’t load" message={describeError(home.error)} onRetry={() => void home.refetch()} retrying={home.isFetching} />
      ) : (
        <div className="flex flex-col gap-6">
          <Groups groups={d.groups} chosen={group} onGive={(g) => setGiving({ group: g })} />
          <Import limits={d.import} />
          <Sets canImport={!isOff(d.import)} onGive={(s) => setGiving({ what: { set: s } })} />
        </div>
      )}
      {giving && <GiveHomework {...giving} onClose={() => setGiving(null)} />}
    </div>
  );
}

// --- Groups -----------------------------------------------------------------

function Groups({ groups, chosen, onGive }: { groups: HomeworkGroup[]; chosen?: number; onGive: (id: number) => void }) {
  const needs = groups.filter((g) => g.needs).length;
  return (
    <section>
      <h2 className="t-title3 mb-1 text-ink">Your groups</h2>
      <p className="t-footnote mb-3 text-ink-2">{needs === 0 ? 'Every group has its homework.' : needs === 1 ? 'One group has no homework since its last lesson.' : `${needs} groups have no homework since their last lesson.`}</p>
      <ul className="flex flex-col gap-2.5">
        {groups.map((g) => (
          <GroupRow key={g.id} g={g} chosen={g.id === chosen} onGive={() => onGive(g.id)} />
        ))}
      </ul>
    </section>
  );
}

function GroupRow({ g, chosen, onGive }: { g: HomeworkGroup; chosen: boolean; onGive: () => void }) {
  const now = useNow();
  const answer = useAnswerLesson();
  const say = (a: 'paper' | 'skipped' | null) => answer.mutate({ group: g.id, day: g.lesson!.day, answer: a });
  const said = g.lesson?.homework === 'paper' || g.lesson?.homework === 'skipped';
  const quiet = 't-footnote h-9 rounded-full border border-line-strong bg-surface px-3.5 font-semibold text-ink hover:bg-surface-2 disabled:opacity-50';
  const text = !g.lesson
    ? 'No lesson yet.'
    : g.needs
      ? `No homework yet since the lesson on ${formatDate(g.lesson.day)}.`
      : g.lesson.homework === 'paper'
        ? 'Homework given on paper.'
        : g.lesson.homework === 'skipped'
          ? 'No homework this time.'
          : g.lesson.homework === 'course'
            ? 'They have the course’s homework.'
            : g.lesson.homework === 'given' && g.last_given
              ? `Has “${g.last_given.title}”, until ${dueShort(g.last_given.due_at, now)}.`
              : g.last_given
                ? `Last had “${g.last_given.title}”.`
                : '';
  return (
    <li className={`flex flex-col gap-3 rounded-card border bg-surface p-4 sm:flex-row sm:items-center ${chosen ? 'border-primary' : 'border-line'}`}>
      <div className="min-w-0 flex-1">
        <p className="t-headline truncate text-ink">{parseClassName(g.name).title}</p>
        <p className="t-caption truncate font-medium text-ink-3">{g.name}</p>
        <p className="t-footnote mt-1 text-ink-2">
          {text}
          {said && (
            <>
              {' '}
              <button type="button" onClick={() => say(null)} disabled={answer.isPending} className="font-semibold text-accent hover:underline">
                Undo
              </button>
            </>
          )}
        </p>
        {answer.isError && <p className="t-caption mt-1 font-semibold text-bad">{describeError(answer.error)}</p>}
      </div>
      <div className="flex flex-wrap gap-2 sm:justify-end">
        {g.needs && (
          <>
            <button type="button" onClick={() => say('paper')} disabled={answer.isPending} className={quiet}>
              Given on paper
            </button>
            <button type="button" onClick={() => say('skipped')} disabled={answer.isPending} className={quiet}>
              No homework this time
            </button>
          </>
        )}
        <button type="button" onClick={onGive} aria-label={`Give homework to ${parseClassName(g.name).title}`} className={g.needs ? 'lift t-footnote h-9 rounded-full bg-primary px-4 font-semibold text-on-primary hover:bg-primary-hover' : quiet}>
          Give homework
        </button>
      </div>
    </li>
  );
}

// --- Bringing in a PDF --------------------------------------------------------

const AI_OFF = 'An AI reads the PDFs, and you chose not to send it anything. Your saved sets still work.';
const WHY_OFF: Record<string, string> = {
  off: 'The office hasn’t switched this on. Your saved sets still work.',
  day_limit: 'You have brought in today’s PDFs. You can go on tomorrow; your saved sets still work.',
  month_limit: 'The school has read all the PDFs it can this month. You can go on next month; your saved sets still work.',
};
/** The office hasn't switched importing on (or off again): nothing a teacher can do about it. */
const isOff = (l: HomeworkHome['import']) => !l.on && (l.why_off ?? 'off') === 'off';
const nameOf = (file: string) => file.replace(/\.pdf$/i, '').replace(/[_-]+/g, ' ').trim().slice(0, 120);

function Import({ limits }: { limits: HomeworkHome['import'] }) {
  const uploads = useUploads();
  const queryClient = useQueryClient();
  const picker = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState('');
  const [subject, setSubject] = useState<'math' | 'english'>('math');
  const [problem, setProblem] = useState<string | null>(null);
  // One that arrived, or was turned down: the sets and the limits have changed.
  const settled = uploads.filter((u) => u.state === 'done' || u.state === 'failed').length;
  useEffect(() => {
    if (settled) void setsChanged(queryClient);
  }, [settled, queryClient]);
  const refused = uploads.find((u) => u.error instanceof ApiError && u.error.code === 'ai_not_allowed')?.error;
  useEffect(() => {
    if (refused) noteAiRefusal(queryClient, refused);
  }, [refused, queryClient]);
  const take = (f: File | undefined) => {
    setProblem(null);
    if (!f) return;
    if (!/\.pdf$/i.test(f.name) && f.type !== 'application/pdf') return setProblem('That isn’t a PDF. Save the file as a PDF first.');
    if (f.size > limits.max_bytes) return setProblem(`That PDF is larger than ${Math.round(limits.max_bytes / 1048576)} MB.`);
    setFile(f);
    setTitle(nameOf(f.name));
  };
  const drop = (e: DragEvent) => {
    e.preventDefault();
    setOver(false);
    if (limits.on) take(e.dataTransfer.files[0]);
  };
  return (
    <section>
      <h2 className="t-title3 mb-1 text-ink">Bring in a PDF</h2>
      <p className={`t-footnote mb-3 text-ink-2 ${isOff(limits) ? 'hidden' : ''}`}>
        An AI reads your PDF and solves the questions; you check them before your students see anything. Up to {Math.round(limits.max_bytes / 1048576)} MB and {limits.max_pages} pages.
      </p>
      {!limits.on && limits.why_off === 'ai_not_allowed' ? (
        <MakoOff line={AI_OFF} />
      ) : !limits.on ? (
        <p className="t-subhead rounded-card border border-line bg-surface-2 px-4 py-3.5 text-ink-2">{WHY_OFF[limits.why_off ?? 'off'] ?? WHY_OFF.off}</p>
      ) : file ? (
        <form
          className="flex flex-col gap-3.5 rounded-card border border-line bg-surface p-4"
          onSubmit={(e) => {
            e.preventDefault();
            beginUpload(file, title.trim() || nameOf(file.name), subject);
            setFile(null);
          }}>
          <p className="t-footnote flex items-center gap-2 text-ink-2">
            <FileText size={16} className="shrink-0 text-accent" aria-hidden="true" />
            <span className="min-w-0 truncate">{file.name}</span>
          </p>
          <div className="flex flex-wrap items-end gap-3">
            <label className="min-w-0 flex-1 basis-64">
              <span className="t-footnote mb-1 block font-semibold text-ink-2">Title</span>
              <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} autoFocus className="h-11 w-full rounded-control border border-line bg-surface px-3 text-[15px] text-ink outline-none focus:border-accent" />
            </label>
            <Segmented label="Subject" value={subject} onChange={setSubject} options={[{ value: 'math', label: 'Math' }, { value: 'english', label: 'English' }]} />
          </div>
          <div className="flex gap-2">
            <button type="submit" className="lift h-10 rounded-full bg-primary px-5 text-[14px] font-bold text-on-primary hover:bg-primary-hover">
              Read this PDF
            </button>
            <button type="button" onClick={() => setFile(null)} className="h-10 rounded-full px-4 text-[14px] font-semibold text-ink-2 hover:bg-surface-2">
              Cancel
            </button>
          </div>
        </form>
      ) : (
        <button
          type="button"
          onClick={() => picker.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setOver(true);
          }}
          onDragLeave={() => setOver(false)}
          onDrop={drop}
          className={`flex w-full flex-col items-center gap-1.5 rounded-card border-2 border-dashed px-6 py-8 text-center transition-colors ${over ? 'border-primary bg-accent-tint' : 'border-line-strong bg-surface hover:bg-surface-2'}`}>
          <FileUp size={26} className="text-accent" aria-hidden="true" />
          <span className="t-headline text-ink">Drop a PDF here, or choose one</span>
          <span className="t-caption font-medium text-ink-3">{limits.left_today === 1 ? 'One more today' : `${limits.left_today} more today`}</span>
        </button>
      )}
      <input
        ref={picker}
        type="file"
        accept="application/pdf,.pdf"
        hidden
        onChange={(e) => {
          take(e.target.files?.[0]);
          e.target.value = '';
        }}
      />
      {problem && <p role="alert" className="t-footnote mt-2 font-semibold text-bad">{problem}</p>}
      {uploads.length > 0 && (
        <ul className="mt-3 flex flex-col gap-2" aria-live="polite">
          {uploads.map((u) => (
            <UploadRow key={u.key} u={u} />
          ))}
        </ul>
      )}
    </section>
  );
}

// The month's limit isn't here: the API's own words say whether the month is over or only this file is too long.
const UPLOAD_ERROR: Record<string, string> = { import_off: WHY_OFF.off!, import_day_limit: WHY_OFF.day_limit! };

function UploadRow({ u }: { u: Upload }) {
  const allowed = useAiAnswer() !== false;
  const forget = (
    <button type="button" onClick={() => forgetUpload(u.key)} aria-label={u.state === 'sending' || u.state === 'waiting' ? `Stop sending ${u.title}` : 'Dismiss'} className="flex size-8 shrink-0 items-center justify-center rounded-chip text-ink-3 hover:bg-surface-2 hover:text-ink">
      <X size={16} aria-hidden="true" />
    </button>
  );
  if (u.state === 'same')
    return (
      <li className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-card border border-watch/30 bg-watch-tint px-4 py-3">
        <p className="t-subhead min-w-0 flex-1 basis-56 text-ink">
          You brought in this file before, as <b>{u.set?.title}</b>.
        </p>
        <Link to={`/homework/sets/${u.set?.id}`} onClick={() => forgetUpload(u.key)} className="t-footnote font-semibold text-accent hover:underline">
          Open that set
        </Link>
        <button type="button" onClick={() => readAgain(u.key)} className="t-footnote font-semibold text-ink-2 hover:text-ink">
          Read it again
        </button>
        {forget}
      </li>
    );
  if (u.state === 'failed') {
    const e = u.error;
    const code = e instanceof ApiError ? e.code : '';
    // Said on the phone while this page was open: the drop zone says the same now.
    if (code === 'ai_not_allowed')
      return (
        <li className="flex items-center gap-2">
          <div className="min-w-0 flex-1">
            <p className="t-subhead rounded-card border border-line bg-surface px-4 py-3 text-ink">
              “{u.title}” wasn’t sent.{' '}
              {allowed && (
                <button type="button" onClick={() => beginUpload(u.file, u.title, u.subject)} className="font-semibold text-accent hover:underline">
                  Send it again
                </button>
              )}
            </p>
          </div>
          {forget}
        </li>
      );
    return (
      <li className="flex items-start gap-3 rounded-card border border-bad/30 bg-bad-tint px-4 py-3">
        <p className="t-subhead min-w-0 flex-1 text-ink">
          <b>{u.title}</b>: {UPLOAD_ERROR[code] ?? describeError(e)}
        </p>
        {forget}
      </li>
    );
  }
  if (u.state === 'done')
    return (
      <li className="flex items-center gap-3 rounded-card border border-good/30 bg-good-tint px-4 py-3">
        <Check size={18} strokeWidth={3} className="shrink-0 text-good" aria-hidden="true" />
        <p className="t-subhead min-w-0 flex-1 text-ink">
          <b>{u.title}</b> is here. We are reading it: usually 3 to 10 minutes. You can go; a notification tells you when it is ready.
        </p>
        <Link to={`/homework/sets/${u.set?.id}`} className="t-footnote font-semibold text-accent hover:underline">
          Open
        </Link>
        {forget}
      </li>
    );
  return (
    <li className="flex items-center gap-3 rounded-card border border-line bg-surface px-4 py-3">
      <div className="min-w-0 flex-1">
        <p className="t-subhead flex items-center gap-1.5 text-ink">
          {u.state === 'waiting' && <CloudOff size={15} className="shrink-0 text-watch" aria-hidden="true" />}
          <span className="truncate font-semibold">{u.title}</span>
          <span className="t-footnote ml-auto shrink-0 text-ink-2 tabular">{u.state === 'waiting' ? 'Waiting for a connection' : `${Math.round(u.progress * 100)}%`}</span>
        </p>
        <Progress className="mt-2" value={u.progress} />
      </div>
      {forget}
    </li>
  );
}

// --- Saved sets ---------------------------------------------------------------

function Sets({ canImport, onGive }: { canImport: boolean; onGive: (s: HomeworkSet) => void }) {
  const [text, setText] = useState('');
  const [q, setQ] = useState('');
  const [archived, setArchived] = useState(false);
  const [page, setPage] = useState(0);
  useEffect(() => {
    const t = setTimeout(() => {
      setQ(text.trim());
      setPage(0);
    }, 250);
    return () => clearTimeout(t);
  }, [text]);
  const list = useSets(q, archived, page);
  const total = list.data?.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / SETS_PAGE));
  return (
    <section>
      <div className="mb-3 flex flex-wrap items-center gap-2.5">
        <h2 className="t-title3 mr-auto text-ink">Saved sets</h2>
        <label className="relative block w-full sm:w-60">
          <span className="sr-only">Search your sets</span>
          <Search size={16} aria-hidden="true" className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-3" />
          <input type="search" value={text} onChange={(e) => setText(e.target.value)} placeholder="Search" className="h-[38px] w-full rounded-full border border-line bg-surface-2 pl-[38px] pr-4 text-[14px] font-medium text-ink outline-none placeholder:text-ink-3 focus:border-accent" />
        </label>
        <Segmented
          label="Which sets"
          value={archived ? 'archived' : 'now'}
          onChange={(v) => {
            setArchived(v === 'archived');
            setPage(0);
          }}
          options={[
            { value: 'now', label: 'In use' },
            { value: 'archived', label: 'Archived' },
          ]}
        />
      </div>
      {list.isPending ? (
        <Skeleton height={160} radius={16} />
      ) : list.isError ? (
        <ErrorState title="Your sets didn’t load" message={describeError(list.error)} onRetry={() => void list.refetch()} retrying={list.isFetching} />
      ) : list.data.sets.length === 0 ? (
        <div className="rounded-card border border-line bg-surface">
          <EmptyState icon={FileText} title={q ? `Nothing matches “${q}”` : archived ? 'Nothing archived' : 'No saved sets yet'} message={q || archived || !canImport ? undefined : 'A PDF you bring in stays here, to give to any group again.'} />
        </div>
      ) : (
        <ul className="flex flex-col gap-2.5">
          {list.data.sets.map((s) => (
            <SetRow key={s.id} s={s} onGive={() => onGive(s)} />
          ))}
        </ul>
      )}
      {pages > 1 && (
        <div className="mt-3 flex items-center justify-center gap-3">
          <button type="button" aria-label="Newer sets" disabled={page === 0} onClick={() => setPage(page - 1)} className="flex size-9 items-center justify-center rounded-chip border border-line text-ink-2 disabled:opacity-35">
            <ChevronLeft size={17} aria-hidden="true" />
          </button>
          <span className="t-footnote text-ink-2 tabular">
            {page + 1} of {pages}
          </span>
          <button type="button" aria-label="Older sets" disabled={page >= pages - 1} onClick={() => setPage(page + 1)} className="flex size-9 items-center justify-center rounded-chip border border-line text-ink-2 disabled:opacity-35">
            <ChevronRight size={17} aria-hidden="true" />
          </button>
        </div>
      )}
    </section>
  );
}

function SetRow({ s, onGive }: { s: HomeworkSet; onGive: () => void }) {
  const change = useChangeSet(s.id);
  const remove = useDeleteSet(s.id);
  const [name, setName] = useState<string | null>(null);
  const tool = 'flex size-8 items-center justify-center rounded-chip text-ink-3 hover:bg-surface-2 hover:text-ink disabled:opacity-40';
  const rename = () => {
    const to = name?.trim();
    setName(null);
    if (to && to !== s.title) change.mutate({ title: to });
  };
  const problem = change.error ?? remove.error;
  return (
    <li className="rounded-card border border-line bg-surface p-4">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-[11px] bg-accent-tint text-accent">
          <FileText size={19} aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1 basis-52">
          {name != null ? (
            <input value={name} onChange={(e) => setName(e.target.value)} onBlur={rename} onKeyDown={(e) => (e.key === 'Enter' ? rename() : e.key === 'Escape' ? setName(null) : undefined)} maxLength={120} autoFocus aria-label="The set’s title" className="h-9 w-full rounded-chip border border-line-strong bg-surface px-2.5 text-[15px] font-semibold text-ink outline-none focus:border-accent" />
          ) : (
            <Link to={`/homework/sets/${s.id}`} className="t-headline block truncate text-ink hover:text-accent">
              {s.title}
            </Link>
          )}
          <p className="t-footnote mt-0.5 text-ink-2">
            {s.state === 'reading' ? (s.progress?.waiting ? s.progress.text : s.progress ? `${s.progress.text}, ${s.progress.percent}%` : 'Being read') : s.state === 'failed' ? (s.problem?.message ?? 'It couldn’t be read.') : `${s.subject === 'math' ? 'Math' : 'English'}, ${questionsText(s.questions)}${s.given.times ? `, given to ${s.given.groups.map((g) => parseClassName(g.name).title).join(', ')}` : ', not given yet'}`}
          </p>
        </div>
        {s.state === 'check' && <Pill tone="watch">{s.to_check} to check</Pill>}
        {s.state === 'reading' && <Pill tone="info">{s.progress?.waiting === 'school' ? 'Waiting for the school' : 'Being read'}</Pill>}
        {s.state === 'failed' && <Pill tone="neutral">Not read</Pill>}
        {s.state === 'check' && (
          <Link to={`/homework/sets/${s.id}`} className="t-footnote inline-flex h-9 items-center rounded-full bg-accent-tint px-4 font-semibold text-accent hover:bg-accent/15">
            Check
          </Link>
        )}
        {s.state === 'ready' && !s.archived && (
          <button type="button" onClick={onGive} aria-label={`Give ${s.title}`} className="t-footnote h-9 rounded-full bg-accent-tint px-4 font-semibold text-accent hover:bg-accent/15">
            Give
          </button>
        )}
        <span className="flex">
          <button type="button" className={tool} onClick={() => setName(s.title)} aria-label={`Rename ${s.title}`} title="Rename">
            <Pencil size={15} aria-hidden="true" />
          </button>
          <button type="button" className={tool} disabled={change.isPending || s.state === 'reading'} onClick={() => change.mutate({ archived: !s.archived })} aria-label={s.archived ? `Bring back ${s.title}` : `Archive ${s.title}`} title={s.archived ? 'Bring back' : 'Archive'}>
            {s.archived ? <ArchiveRestore size={15} aria-hidden="true" /> : <Archive size={15} aria-hidden="true" />}
          </button>
          {s.given.times === 0 && (s.state !== 'reading' || s.progress?.waiting === 'school') && (
            <button type="button" className={tool} disabled={remove.isPending} onClick={() => confirm({ title: `Delete “${s.title}”?`, message: 'Its questions go too. This can’t be undone.', onConfirm: () => remove.mutate() })} aria-label={`Delete ${s.title}`} title="Delete">
              <Trash2 size={15} aria-hidden="true" />
            </button>
          )}
        </span>
      </div>
      {s.state === 'reading' && s.progress && !s.progress.waiting && <Progress className="mt-3" value={s.progress.percent / 100} tone="info" />}
      {problem && (
        <div className="mt-3">
          <Notice tone="error" message={problem instanceof ApiError && problem.code === 'set_used' ? 'This set was given to a group. Archive it instead.' : describeError(problem)} />
        </div>
      )}
    </li>
  );
}
