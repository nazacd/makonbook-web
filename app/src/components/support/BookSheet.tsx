import { Check, LifeBuoy, Users } from 'lucide-react';
import { useRef, useState } from 'react';

import { ApiError } from '@/api/client';
import { useBook, useBookingOptions, useChangeBooking, type Booking, type BookingChange, type BookingSlot, type JoinLesson } from '@/api/bookings';
import { describeError } from '@/api/errors';
import { useMe } from '@/api/queries';
import { SUBJECT_LABEL, type Subject } from '@/api/support';
import { EmptyState, ErrorState, Skeleton } from '@/components/States';
import { groupTitle } from '@/components/TeacherGroupRow';
import { Clashes, clashesOf, inView, Maybes, Refused } from '@/components/support/booking';
import { Field, INPUT, TEXTAREA, Toggle } from '@/components/support/parts';
import { fitOf, suits, TimeWeek } from '@/components/support/TimeWeek';
import { roomText, sittingWhen } from '@/components/termExams/parts';
import { Action, Modal } from '@/components/ui';
import { useNow } from '@/lib/clock';
import { uuid } from '@/lib/device-id';

// Booking a support lesson for one's own students (spec 36): who, when, about
// what, and a note only the support teacher reads. The first time that suits
// everybody and the last topic are chosen already, so it can be two presses.
// The same sheet changes a booking, or books a cancelled one again.

const OWN = 'own';
const both: Subject[] = ['math', 'english'];

export function BookSheet({ group, students = [], booking, onClose, onDone }: { group?: number; students?: number[]; booking?: Booking; onClose: () => void; onDone: (b: Booking) => void }) {
  const now = useNow();
  const groups = useMe().data?.groups ?? [];
  // One key per opening: pressing twice, or again after a lost connection, books once.
  const [key] = useState(uuid);
  // A cancelled one is for whom it was cancelled, not for somebody who had said they can't come.
  const before = (booking?.students ?? []).filter((s) => s.status === 'booked' || (booking?.status === 'cancelled' && s.cancelled_by === booking.cancelled_by)).map((s) => s.id);
  const [ticked, setTicked] = useState<ReadonlySet<number>>(() => new Set(booking ? before : students));
  // What the times were asked for: ticking a listed student needs no new answer.
  const [asked, setAsked] = useState<{ group?: number; students: number[]; topic: number | null; ownWords: boolean }>({ group: group ?? (!booking && groups.length === 1 ? groups[0]!.id : undefined), students: booking ? before : students, topic: null, ownWords: false });
  const [picking, setPicking] = useState(ticked.size === 0);
  // The time: undefined follows the proposal, null is none (somebody took it).
  const [picked, setPicked] = useState<BookingSlot | null | undefined>(booking && booking.status === 'booked' && !booking.problem?.sure ? { starts_at: booking.starts_at, ends_at: booking.ends_at, suits: true, busy: [], maybe: [] } : undefined);
  const [join, setJoin] = useState<string | null>(null);
  const [topicPick, setTopicPick] = useState<string | null>(null);
  const [own, setOwn] = useState('');
  const [ownSubject, setOwnSubject] = useState<Subject>(booking?.topic.subject ?? 'math');
  const [note, setNote] = useState(booking?.note ?? '');
  const [onlyMine, setOnlyMine] = useState(booking?.only_mine ?? false);
  const [reason, setReason] = useState('');
  const q = useBookingOptions({ ...asked, booking: booking?.id });
  const book = useBook();
  const change = useChangeBooking();
  const write = booking ? change : book;
  const sending = useRef(false);

  const o = q.data;
  const first = o?.support_teacher?.name.split(' ')[0] ?? 'The support teacher';
  const title = booking ? (booking.status === 'cancelled' ? 'Choose another time' : 'Change the booking') : 'Book support';
  if (!o || !o.support_teacher || o.why_not === 'no_support_teacher' || o.why_not === 'support_off')
    return (
      <Modal title={title} onClose={onClose} width={620}>
        {q.isPending ? (
          <div className="flex flex-col gap-3 pb-2">
            <Skeleton height={44} radius={12} />
            <Skeleton height={260} radius={12} />
          </div>
        ) : q.isError ? (
          <ErrorState title="Couldn’t load the free times" message={describeError(q.error)} onRetry={() => void q.refetch()} retrying={q.isFetching} />
        ) : (
          <EmptyState icon={LifeBuoy} title={o?.why_not === 'support_off' ? 'No support lessons right now' : 'No support teacher yet'} message={o?.message ?? 'You don’t have a support teacher yet. Please ask the office.'} />
        )}
      </Modal>
    );

  // Of a subject the support teacher gives: theirs may be another one than when it was booked.
  const gives = (s: Subject) => o.support_teacher!.subjects.length === 0 || o.support_teacher!.subjects.includes(s);
  const old = booking && gives(booking.topic.subject) ? String(booking.topic.id) : '';
  const topicId = topicPick ?? (booking ? old : o.topic ? String(o.topic) : '');
  const byTime = [...o.slots].sort((a, b) => a.starts_at.localeCompare(b.starts_at));
  // Only listed people count: one ticked in another group is in the answer too, as they were asked for.
  const ids = new Set([...ticked].filter((id) => o.students.some((s) => s.id === id)));
  const chosen = o.students.filter((s) => ids.has(s.id));
  const lesson = o.join.find((j) => j.session_id === join) ?? null;
  const proposal = ids.size > 0 ? byTime.find((s) => suits(s, ids) && s.starts_at !== booking?.starts_at) : undefined;
  // Theirs already, though too soon to choose now: only the note or a student changes.
  const kept = (at: string) => !!booking && booking.status === 'booked' && !booking.problem?.sure && at === booking.starts_at && topicId === String(booking.topic.id);
  const offered = (at: string) => write.error instanceof ApiError && !!write.error.detail?.nearest?.some((n) => n.starts_at === at);
  const slot = lesson ? null : picked === undefined ? (proposal ?? null) : picked && (o.slots.find((s) => s.starts_at === picked.starts_at) ?? (offered(picked.starts_at) || kept(picked.starts_at) ? picked : null));
  const over = lesson ?? slot;
  // Planned lessons everybody can come to, the chosen topic's first.
  const joins = o.join
    .filter((j) => fitOf(j, ids) !== 'busy' || j.session_id === join)
    .sort((a, b) => Number(String(b.topic.id) === topicId) - Number(String(a.topic.id) === topicId) || a.starts_at.localeCompare(b.starts_at))
    .slice(0, 3);
  const clashes = over ? clashesOf(over, o.students, ids.size ? ids : new Set([-1])) : [];
  // Own words from before are topics too, only not in the list.
  const mine: { id: number; subject: Subject; name: string; minutes?: number }[] = [...(booking ? [booking.topic] : []), ...o.recent].filter((t, i, all) => gives(t.subject) && !o.topics.some((x) => x.id === t.id) && all.findIndex((x) => x.id === t.id) === i);
  const topic = o.topics.find((t) => String(t.id) === topicId);
  const ownOk = topicId !== OWN || own.trim().length >= 3;
  const tooMany = !!lesson && ids.size > lesson.places;
  const leftOut = booking?.status === 'booked' ? booking.students.filter((s) => s.status === 'booked' && !ids.has(s.id)) : [];
  // Times of another length are on their way: what is shown isn't for this topic yet.
  const stale = q.isPlaceholderData;
  const ready = !stale && ids.size > 0 && !!over && clashes.length === 0 && !tooMany && (!!lesson || (!!topicId && ownOk));

  const choose = (s: BookingSlot) => {
    setPicked(s);
    setJoin(null);
    write.reset();
  };
  const toggle = (id: number) => {
    const next = new Set(ticked);
    if (!next.delete(id)) next.add(id);
    setTicked(next);
    write.reset();
  };
  const pickTopic = (v: string) => {
    setTopicPick(v);
    write.reset();
    // Another length has other free times: own words always take the same, a booking keeps its own.
    if (v === OWN) {
      if (o.minutes !== o.own_words_minutes) setAsked((a) => ({ ...a, topic: null, ownWords: true }));
    } else if (v === old) setAsked((a) => ({ ...a, topic: null, ownWords: false }));
    else {
      const t = [...o.topics, ...o.recent].find((x) => String(x.id) === v);
      if (t && t.minutes !== o.minutes) setAsked((a) => ({ ...a, topic: t.id, ownWords: false }));
    }
  };
  const send = () => {
    if (sending.current || !ready || !over) return;
    sending.current = true;
    const about = topicId === OWN ? { topic_text: own.trim(), ...(o.subject ? {} : { subject: ownSubject }) } : { topic_id: Number(topicId) };
    const done = {
      onSuccess: (b: Booking) => onDone(b),
      onError: (e: Error) => {
        if (e instanceof ApiError && e.code === 'support_slot_taken') setPicked(null);
      },
      onSettled: () => {
        sending.current = false;
      },
    };
    if (!booking) return book.mutate({ key, student_ids: [...ids], ...(lesson ? { session_id: lesson.session_id } : { starts_at: over.starts_at, ...about }), note: note.trim(), only_mine: lesson ? false : onlyMine }, done);
    // Only what changes; a cancelled one is booked again, so its time always goes along.
    const same = ids.size === before.length && before.every((id) => ids.has(id));
    const body: BookingChange = {
      ...(lesson ? { session_id: lesson.session_id } : { ...(over.starts_at !== booking.starts_at || booking.status === 'cancelled' ? { starts_at: over.starts_at } : {}), ...(Number(topicId) === booking.topic.id ? {} : about) }),
      ...(same && booking.status !== 'cancelled' ? {} : { student_ids: [...ids] }),
      ...(note.trim() !== booking.note ? { note: note.trim() } : {}),
      ...(!lesson && onlyMine !== booking.only_mine ? { only_mine: onlyMine } : {}),
      ...(leftOut.length && reason.trim() ? { reason: reason.trim() } : {}),
    };
    if (Object.keys(body).length === 0) return onClose();
    change.mutate({ id: booking.id, change: body }, done);
  };

  return (
    <Modal
      title={title}
      subtitle={`With ${o.support_teacher.name}${o.support_teacher.room ? `, ${roomText(o.support_teacher.room)}` : o.support_teacher.online ? ', online' : ''}`}
      onClose={onClose}
      width={620}
      footer={
        <>
          <p className="t-footnote min-w-0 flex-1 basis-40 self-center text-ink-2" aria-live="polite">
            {ids.size === 0 ? 'Choose who needs help.' : !over ? (o.slots.length === 0 && joins.length === 0 ? 'There is no free time now.' : 'Choose a time.') : clashes.length > 0 ? 'Somebody can’t come then.' : !lesson && !topicId ? 'Choose a topic.' : !lesson && !ownOk ? 'Write the topic.' : stale ? 'Looking for free times…' : `${sittingWhen(over.starts_at, over.ends_at)}, ${ids.size === 1 ? chosen[0]!.name.split(' ')[0] : `${ids.size} students`}`}
          </p>
          <Action onClick={send} disabled={!ready || write.isPending}>
            {write.isPending ? 'Saving…' : booking ? (booking.status === 'cancelled' ? 'Book it again' : 'Save') : 'Book'}
          </Action>
        </>
      }>
      <div className="flex flex-col gap-5">
        <section aria-labelledby="bk-who">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <h3 id="bk-who" className="t-headline text-ink">
              Who
            </h3>
            {!picking && (
              <button type="button" onClick={() => setPicking(true)} className="t-footnote font-semibold text-accent hover:underline">
                Add or take out
              </button>
            )}
          </div>
          {picking && !group && groups.length > 0 && (
            <select
              aria-label="Group"
              value={asked.group ?? ''}
              onChange={(e) => setAsked((a) => ({ ...a, group: Number(e.target.value) || undefined, students: [...ticked] }))}
              className="mb-2 h-11 w-full rounded-control border border-line bg-surface px-3 text-[15px] text-ink">
              <option value="">Choose a group</option>
              {groups.map((g) => (
                <option key={g.id} value={g.id}>
                  {groupTitle(g)}
                </option>
              ))}
            </select>
          )}
          {picking && o.students.length > 0 ? (
            <ul className="flex flex-wrap gap-1.5">
              {o.students.map((s) => {
                const on = ids.has(s.id);
                return (
                  <li key={s.id}>
                    <button
                      type="button"
                      aria-pressed={on}
                      onClick={() => toggle(s.id)}
                      className={`inline-flex h-9 items-center gap-1.5 rounded-full border px-3 text-[13px] font-semibold transition-colors ${on ? 'border-primary bg-primary text-on-primary' : 'border-line bg-surface-2 text-ink hover:border-line-strong'}`}>
                      {on && <Check size={14} strokeWidth={2.6} aria-hidden="true" />}
                      {s.name}
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : picking ? (
            <p className="t-subhead text-ink-2">{asked.group ? 'This group has no students yet.' : 'Choose a group to see its students.'}</p>
          ) : (
            <p className="t-subhead text-ink">{chosen.map((s) => s.name).join(', ')}</p>
          )}
          {leftOut.length > 0 && (
            <div className="mt-3">
              <Field label={`Why ${leftOut.map((s) => s.name.split(' ')[0]).join(' and ')} ${leftOut.length === 1 ? 'is' : 'are'} left out (optional, they read it)`} htmlFor="bk-why">
                <input id="bk-why" value={reason} maxLength={300} onChange={(e) => setReason(e.target.value)} className={INPUT} />
              </Field>
            </div>
          )}
        </section>

        <section aria-labelledby="bk-when">
          <h3 id="bk-when" className="t-headline mb-2 text-ink">
            When
          </h3>
          {o.slots.length > 0 ? (
            <TimeWeek slots={o.slots} chosen={ids} value={slot?.starts_at ?? null} now={now} onChange={(at) => choose(o.slots.find((s) => s.starts_at === at)!)} />
          ) : (
            <p className="t-subhead rounded-control bg-surface-2 px-3 py-2.5 text-ink-2">{o.message ?? `${first} has no free time in the next two weeks.`}</p>
          )}
          {clashes.length > 0 && (
            <div className="mt-3" role="status" ref={inView}>
              <Clashes
                list={clashes}
                action={(p) =>
                  ids.size > 1 && (
                    <button type="button" onClick={() => toggle(p.id)} className="t-footnote font-semibold text-accent hover:underline">
                      Leave out {p.name.split(' ')[0]}
                    </button>
                  )
                }
              />
            </div>
          )}
          {over && clashes.length === 0 && <Maybes slot={over} students={o.students} ids={ids.size ? ids : new Set([-1])} />}
          {tooMany && <p className="t-footnote mt-2 text-bad">{lesson.places === 1 ? 'That lesson has 1 place left.' : `That lesson has ${lesson.places} places left.`}</p>}
          {write.isError && (
            <div className="mt-3" ref={inView}>
              <Refused error={write.error} onTake={choose} />
            </div>
          )}
          {joins.length > 0 && (
            <div className="mt-3">
              <p className="t-footnote mb-1.5 text-ink-2">{o.slots.length > 0 ? 'Or join a lesson that is planned already' : 'You can join a lesson that is planned already'}</p>
              <ul className="flex flex-col gap-1.5">
                {joins.map((j) => (
                  <li key={j.session_id}>
                    <JoinRow
                      j={j}
                      on={join === j.session_id}
                      onClick={() => {
                        setJoin(join === j.session_id ? null : j.session_id);
                        write.reset();
                      }}
                    />
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>

        {lesson ? (
          <p className="t-subhead text-ink-2">
            That lesson is about <b className="font-semibold text-ink">{lesson.topic.name}</b>.
          </p>
        ) : (
          <section aria-labelledby="bk-about">
            <h3 id="bk-about" className="t-headline mb-2 text-ink">
              About
            </h3>
            <select aria-label="Topic" value={topicId} onChange={(e) => pickTopic(e.target.value)} className="h-11 w-full rounded-control border border-line bg-surface px-3 text-[15px] text-ink">
              {!topicId && <option value="">Choose a topic</option>}
              {both.map((sub) => {
                const list = o.topics.filter((t) => t.subject === sub);
                return (
                  list.length > 0 && (
                    <optgroup key={sub} label={SUBJECT_LABEL[sub]}>
                      {list.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.name}
                        </option>
                      ))}
                    </optgroup>
                  )
                );
              })}
              {mine.length > 0 && (
                <optgroup label="Your own words">
                  {mine.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </optgroup>
              )}
              <option value={OWN}>In other words…</option>
            </select>
            {o.recent.length > 0 && (
              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                <span className="t-footnote text-ink-3">You booked before:</span>
                {o.recent.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => pickTopic(String(t.id))}
                    className="h-8 rounded-full border border-line bg-surface-2 px-3 text-[12.5px] font-semibold text-ink hover:border-line-strong">
                    {t.name}
                  </button>
                ))}
              </div>
            )}
            {topicId === OWN ? (
              <div className="mt-2.5 flex flex-col gap-2.5">
                <input aria-label="The topic in your own words" value={own} maxLength={80} onChange={(e) => setOwn(e.target.value)} placeholder="Signs in linear equations" className={INPUT} />
                {!o.subject && (
                  <div className="flex gap-1.5" role="radiogroup" aria-label="Subject">
                    {both.map((s) => (
                      <button key={s} type="button" role="radio" aria-checked={ownSubject === s} onClick={() => setOwnSubject(s)} className={`h-9 rounded-full border px-3 text-[13px] font-semibold ${ownSubject === s ? 'border-primary bg-primary text-on-primary' : 'border-line bg-surface-2 text-ink'}`}>
                        {SUBJECT_LABEL[s]}
                      </button>
                    ))}
                  </div>
                )}
                <p className="t-footnote text-ink-3">3 to 80 characters. Your students see it. The lesson takes {o.own_words_minutes} minutes.</p>
              </div>
            ) : (
              topic && (
                <p className="t-footnote mt-1.5 text-ink-3">
                  {topic.description ? `${topic.description}. ` : ''}
                  {topic.minutes} minutes.
                </p>
              )
            )}
          </section>
        )}

        <Field label={`A note for ${first} (optional)`} htmlFor="bk-note" hint={`Only ${first} reads it. Students and their parents never see it.`}>
          <textarea id="bk-note" value={note} maxLength={500} rows={2} onChange={(e) => setNote(e.target.value)} placeholder="What to work on, and what they find hard" className={TEXTAREA} />
        </Field>
        {!lesson && (
          <div>
            <Toggle on={!onlyMine} onChange={(v) => setOnlyMine(!v)} label="Others may join">
              Others may join
            </Toggle>
            <p className="t-footnote mt-1.5 text-ink-3">{onlyMine ? (booking && !booking.only_mine ? 'Nobody else can join any more. Those who are in it already stay.' : 'Only your students come.') : 'Students who ask for the same topic may join while there are places.'}</p>
          </div>
        )}
      </div>
    </Modal>
  );
}

function JoinRow({ j, on, onClick }: { j: JoinLesson; on: boolean; onClick: () => void }) {
  return (
    <button type="button" aria-pressed={on} onClick={onClick} className={`flex w-full items-center justify-between gap-3 rounded-control border px-3 py-2 text-left transition-colors ${on ? 'border-primary bg-accent-tint' : 'border-line bg-surface hover:border-line-strong'}`}>
      <span className="min-w-0">
        <span className={`t-subhead block font-semibold ${on ? 'text-accent' : 'text-ink'}`}>{j.topic.name}</span>
        <span className="t-footnote block text-ink-2">{sittingWhen(j.starts_at, j.ends_at)}</span>
      </span>
      <span className="t-footnote inline-flex shrink-0 items-center gap-1.5 text-ink-2">
        <Users size={14} aria-hidden="true" /> {j.places === 1 ? '1 place' : `${j.places} places`}
      </span>
    </button>
  );
}
