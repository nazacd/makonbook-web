import { useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Ban, Flag, MoreHorizontal, Pencil, Send, Trash2 } from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router';

import { arenaKey, messagesKey, markRead, olderMessages, useArenaMe, useBlock, useChats, useDeleteMessage, useEditMessage, useMessages, useReport, useSend, type ArenaChatEntry, type ArenaMessage } from '@/api/arena';
import { ApiError } from '@/api/client';
import { hasRules, rulesAccepted, useAcceptRules, useAiAnswer, useSchoolLinks } from '@/api/consent';
import { describeError } from '@/api/errors';
import { useMe } from '@/api/queries';
import { AiPermissionDialog } from '@/components/consent/AiPermission';
import { RULES, RULES_AFTER } from '@/components/consent/words';
import { usePerson } from '@/lib/practice/hooks';

import { ART, ArenaAvatar, Muted, NameLine } from './parts';

// Chat (spec 32.7): the global chat and one per friend. Two panes on wide
// screens, the list then a conversation on phones. ChatPane is also the
// duel's chat drawer. Messages are checked before others read them (spec
// 33): the writer's own shows "Checking" until it passes, and one taken
// down stays with its writer alone, saying why.

/** Why a message was taken down, in words (the check's categories). */
const REMOVED_FOR: Record<string, string> = {
  insult: 'insulting someone',
  harassment: 'harassing someone',
  hate: 'hateful words',
  sexual: 'sexual content',
  violence: 'threats or violence',
  profanity: 'swearing',
  drugs: 'drugs, alcohol or betting',
  spam: 'advertising or spam',
  personal_info: 'contact details in a public chat',
  cheating: 'sharing test answers',
  impersonation: 'pretending to be staff',
};

/** When a mute ends, for a sentence: "15:40", or "Sat 6 Dec, 15:40". */
function untilText(iso: string) {
  const t = new Date(iso);
  const time = t.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  return t.toDateString() === new Date().toDateString() ? time : `${t.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })}, ${time}`;
}

export function Chat() {
  const { channel } = useParams();
  const chats = useChats();
  const list = chats.data ?? [];
  const open = channel ?? null;
  const current = list.find((c) => c.channel === open);
  return (
    <div className="ar-fade">
      <h1 className="mb-4 font-serif text-[34px] leading-10 text-a-ink">Chat</h1>
      <div className="flex h-[calc(100dvh-230px)] min-h-[420px] overflow-hidden rounded-[8px] border border-a-line">
        <aside className={`w-full shrink-0 overflow-y-auto border-a-line md:block md:w-[280px] md:border-r ${open ? 'hidden' : 'block'}`}>
          {chats.isPending ? <Muted>Loading…</Muted> : <ChatList list={list} open={open} />}
        </aside>
        <section className={`min-w-0 flex-1 flex-col ${open ? 'flex' : 'hidden md:flex'}`}>
          {open ? (
            <>
              <header className="flex h-12 shrink-0 items-center gap-2 border-b border-a-line px-3">
                <Link to="/arena/chat" className="flex size-8 items-center justify-center rounded-[6px] text-a-soft hover:bg-a-surface2 md:hidden" aria-label="All chats">
                  <ArrowLeft size={17} aria-hidden="true" />
                </Link>
                {current?.player ? (
                  <Link to={`/arena/players/${current.player.id}`} className="flex min-w-0 items-center gap-2 text-[14px] font-semibold text-a-ink">
                    <ArenaAvatar player={current.player} size={24} /> <NameLine player={current.player} small />
                  </Link>
                ) : (
                  <span className="text-[14px] font-semibold text-a-ink">Global chat</span>
                )}
                {open === 'global' && <span className="ml-auto hidden text-[12px] text-a-soft sm:block">Tap a name to see their profile</span>}
              </header>
              <ChatPane key={open} channel={open} />
            </>
          ) : (
            <Muted>Choose a chat.</Muted>
          )}
        </section>
      </div>
    </div>
  );
}

function ChatList({ list, open }: { list: ArenaChatEntry[]; open: string | null }) {
  const friends = list.filter((c) => c.channel !== 'global');
  const global = list.find((c) => c.channel === 'global');
  return (
    <nav aria-label="Chats">
      {global && <Entry c={global} on={open === 'global'} />}
      <p className="px-3 pb-1 pt-4 text-[11px] font-bold uppercase tracking-[0.1em] text-a-soft">Friends</p>
      {friends.length === 0 ? (
        <p className="px-3 py-2 text-[13px] text-a-soft">
          No friends yet. <Link to="/arena/friends" className="font-semibold text-a-brand underline-offset-2 hover:underline">Find some</Link>. A direct chat only opens between friends.
        </p>
      ) : (
        friends.map((c) => <Entry key={c.channel} c={c} on={open === c.channel} />)
      )}
    </nav>
  );
}

function Entry({ c, on }: { c: ArenaChatEntry; on: boolean }) {
  return (
    <Link to={`/arena/chat/${c.channel}`} aria-current={on ? 'page' : undefined} className={`flex items-center gap-2.5 px-3 py-2.5 ${on ? 'bg-a-surface2' : 'hover:bg-a-surface2'}`}>
      {c.player ? (
        <span className="relative">
          <ArenaAvatar player={c.player} size={32} />
          {c.online && <span className="absolute -bottom-0.5 -right-0.5 size-2.5 rounded-full border-2 border-a-canvas bg-a-green" aria-label="Online" />}
        </span>
      ) : (
        <span className="flex size-8 items-center justify-center rounded-[6px] bg-a-surface2 font-serif text-[15px] text-a-ink">#</span>
      )}
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5 text-[14px] font-semibold text-a-ink">{c.player ? <NameLine player={c.player} small /> : 'Global'}</span>
        <span className="block truncate text-[12px] text-a-soft">{c.last ? (c.last.mine ? `You: ${c.last.body}` : c.last.body || 'News') : 'No messages yet'}</span>
      </span>
      {c.unread > 0 && <span className="rounded-full bg-a-brand px-1.5 text-[11px] font-bold leading-[18px] text-a-canvas">{c.unread}</span>}
    </Link>
  );
}

/** A chat's messages and the box to write in. */
export function ChatPane({ channel, note }: { channel: string; note?: string }) {
  const messages = useMessages(channel);
  const queryClient = useQueryClient();
  const person = usePerson();
  const send = useSend(channel);
  const me = useArenaMe();
  const profile = useMe().data;
  // Every message is checked by an AI before others read it: someone who said no reads along.
  const aiOff = useAiAnswer() === false;
  const mustRead = !rulesAccepted(profile);
  const [reading, setReading] = useState(false);
  const [asking, setAsking] = useState(false);
  const [now] = useState(() => Date.now());
  const mutedUntil = me.data?.muted_until && Date.parse(me.data.muted_until) > now ? me.data.muted_until : null;
  const [text, setText] = useState('');
  const [older, setOlder] = useState<'idle' | 'loading' | 'done'>('idle');
  const scroller = useRef<HTMLDivElement>(null);
  const list = messages.data ?? [];
  const last = list.length ? list[list.length - 1]! : null;
  const lastId = last?.id ?? 0;
  // The last message changes height when its check answers (a removal adds a note).
  const lastState = last ? `${last.id}:${last.pending}:${last.removed ?? ''}` : '';
  // The newest in view (also when the box gives way to a mute's note), and read.
  useLayoutEffect(() => {
    const el = scroller.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [lastState, mutedUntil, aiOff, mustRead, reading]);
  useEffect(() => {
    if (lastId && !channel.startsWith('match-')) void markRead(channel, lastId).then(() => queryClient.invalidateQueries({ queryKey: ['arena', person, 'chats'] }));
  }, [channel, lastId, queryClient, person]);
  const loadOlder = async () => {
    if (!list.length) return;
    setOlder('loading');
    const earlier = await olderMessages(channel, list[0]!.id).catch(() => []);
    queryClient.setQueryData<ArenaMessage[]>(messagesKey(person, channel), (cur) => [...earlier, ...(cur ?? [])]);
    setOlder(earlier.length < 50 ? 'done' : 'idle');
  };
  const submit = () => {
    const body = text.trim();
    if (!body || send.isPending) return;
    send.mutate(body, {
      onSuccess: () => setText(''),
      onError: (e) => {
        if (e instanceof ApiError && e.code === 'muted') void queryClient.invalidateQueries({ queryKey: [...arenaKey(person), 'me'] });
      },
    });
  };
  const sendError =
    send.error instanceof ApiError && send.error.code === 'slow_down'
      ? 'Slow down a little.'
      : send.error instanceof ApiError && send.error.code === 'muted'
        ? null
        : send.isError
          ? describeError(send.error)
          : null;
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div ref={scroller} className="min-h-0 flex-1 overflow-y-auto px-3 py-3" aria-live="polite">
        {note && <p className="mb-3 rounded-[6px] bg-a-surface2 px-3 py-2 text-[12px] text-a-soft">{note}</p>}
        {messages.isPending ? (
          <Muted>Loading…</Muted>
        ) : messages.isError ? (
          <p className="py-6 text-center text-[13px] text-a-red">{describeError(messages.error)}</p>
        ) : list.length === 0 ? (
          <div className="flex flex-col items-center py-8 text-center">
            <img src={ART.chat.image} alt="" aria-hidden="true" className="h-[120px] w-[214px] rounded-[10px] object-cover" />
            <p className="mt-3 text-[13px] text-a-soft">No messages yet. Say something.</p>
          </div>
        ) : (
          <>
            {list.length >= 50 && older !== 'done' && (
              <button type="button" onClick={() => void loadOlder()} disabled={older === 'loading'} className="mx-auto mb-3 block text-[12px] font-semibold text-a-soft hover:text-a-ink">
                {older === 'loading' ? 'Loading…' : 'Earlier messages'}
              </button>
            )}
            <ol className="flex flex-col gap-3">
              {list.map((m) => <Line key={m.id} m={m} channel={channel} readOnly={aiOff} />)}
            </ol>
          </>
        )}
      </div>
      {!messages.isError && mutedUntil && (
        <p className="shrink-0 border-t border-a-line px-3 py-3 text-[13px] leading-[18px] text-a-soft" role="status">
          Several of your messages were taken down today, so you can write again at <b className="font-semibold text-a-ink">{untilText(mutedUntil)}</b>. You can still read along.
        </p>
      )}
      {!messages.isError && !mutedUntil && aiOff && (
        <p className="shrink-0 border-t border-a-line px-3 py-3 text-[13px] leading-[18px] text-a-soft" role="status">
          You can read the chats but not write, because an AI checks messages and you chose not to send it your text.{' '}
          <button type="button" onClick={() => setAsking(true)} className="font-semibold text-a-brand hover:underline">
            Change this
          </button>
        </p>
      )}
      {asking && <AiPermissionDialog onClose={() => setAsking(false)} />}
      {!messages.isError && !mutedUntil && !aiOff && (mustRead || reading) && <Rules mustRead={mustRead} onClose={() => setReading(false)} />}
      {!messages.isError && !mutedUntil && !aiOff && !mustRead && !reading && (
        <form className="shrink-0 border-t border-a-line p-2" onSubmit={(e) => { e.preventDefault(); submit(); }}>
          <div className="flex items-end gap-2">
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value.slice(0, 500))}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  submit();
                }
              }}
              rows={1}
              placeholder="Write a message"
              aria-label="Message"
              className="max-h-28 min-h-10 flex-1 resize-none rounded-[6px] border border-a-line bg-a-canvas px-3 py-2 text-[14px] text-a-ink placeholder:text-a-soft"
            />
            <button type="submit" disabled={!text.trim() || send.isPending} aria-label="Send" className="flex size-10 shrink-0 items-center justify-center rounded-[6px] bg-a-ink text-a-canvas disabled:bg-a-surface2 disabled:text-a-soft">
              <Send size={16} aria-hidden="true" />
            </button>
          </div>
          {sendError && <p className="mt-1 text-[12px] text-a-red">{sendError}</p>}
          {hasRules(profile) && (
            <button type="button" onClick={() => setReading(true)} className="mt-1 px-1 text-[12px] text-a-soft hover:text-a-ink hover:underline">
              Chat rules
            </button>
          )}
        </form>
      )}
    </div>
  );
}

/** The chat rules, in the message box's place: once before the first message, and whenever someone wants to read them. */
function Rules({ mustRead, onClose }: { mustRead: boolean; onClose: () => void }) {
  const accept = useAcceptRules();
  const { contact_email } = useSchoolLinks();
  return (
    <section aria-label="Chat rules" className="flex max-h-[70%] shrink-0 flex-col border-t border-a-line px-3 py-3 text-[13px] leading-[18px] text-a-ink">
      <div className="min-h-0 overflow-y-auto">
      <h2 className="mb-1.5 text-[14px] font-semibold">Chat rules</h2>
      <ul className="flex list-disc flex-col gap-1 pl-4 marker:text-a-brand">
        {RULES.map((r) => (
          <li key={r}>{r}</li>
        ))}
      </ul>
      <p className="mt-2 text-a-soft">{RULES_AFTER}</p>
      {contact_email && (
        <p className="mt-2">
          Write to us:{' '}
          <a href={`mailto:${contact_email}`} className="font-semibold text-a-brand hover:underline">
            {contact_email}
          </a>
        </p>
      )}
      </div>
      {accept.isError && <p className="mt-2 text-a-red">{describeError(accept.error)}</p>}
      <button type="button" disabled={accept.isPending} onClick={() => (mustRead ? accept.mutate() : onClose())} className={`ar-btn mt-3 h-9 shrink-0 self-start px-3 text-[13px] ${mustRead ? 'ar-btn-solid' : ''}`}>
        {mustRead ? 'I’ll keep to them' : 'Close'}
      </button>
    </section>
  );
}

function Line({ m, channel, readOnly }: { m: ArenaMessage; channel: string; /** Their own messages can be deleted, not changed. */ readOnly: boolean }) {
  const [menu, setMenu] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(m.body);
  const edit = useEditMessage(channel);
  const del = useDeleteMessage(channel);
  const report = useReport();
  const block = useBlock();
  const queryClient = useQueryClient();
  const person = usePerson();
  const [reported, setReported] = useState(false);
  const time = new Date(m.created_at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  if (!m.player) return <SystemCard m={m} />;
  return (
    <li className="group flex gap-2.5">
      <Link to={`/arena/players/${m.player.id}`} className="shrink-0">
        <ArenaAvatar player={m.player} size={28} />
      </Link>
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-1.5 text-[12px] text-a-soft">
          <Link to={`/arena/players/${m.player.id}`} className="min-w-0 hover:text-a-ink">
            <NameLine player={m.player} small />
          </Link>
          <span>{time}</span>
          {m.edited_at && <span>(edited)</span>}
          {m.pending && <span className="text-a-soft">Checking</span>}
          {reported && <span className="text-a-green">Reported, thank you</span>}
          <span className="relative ml-auto">
            <button type="button" onClick={() => setMenu(!menu)} aria-label="Message options" aria-expanded={menu} className="flex size-6 items-center justify-center rounded-[4px] text-a-soft opacity-0 hover:bg-a-surface2 group-hover:opacity-100 focus:opacity-100">
              <MoreHorizontal size={15} aria-hidden="true" />
            </button>
            {menu && (
              <span role="menu" className="absolute right-0 top-7 z-10 flex w-40 flex-col rounded-[6px] border border-a-line bg-a-surface py-1 shadow-lg" onMouseLeave={() => setMenu(false)}>
                {m.mine ? (
                  <>
                    {!m.removed && !readOnly && <MenuButton icon={Pencil} label="Edit" onClick={() => { setEditing(true); setDraft(m.body); setMenu(false); }} />}
                    <MenuButton icon={Trash2} label="Delete" onClick={() => { del.mutate(m.id); setMenu(false); }} />
                  </>
                ) : (
                  <>
                    <MenuButton icon={Flag} label="Report" onClick={() => { report.mutate({ kind: 'message', target: String(m.id), reason: 'rude' }, { onSuccess: () => setReported(true) }); setMenu(false); }} />
                    <MenuButton icon={Ban} label="Block" onClick={() => { block.mutate(m.player!.id, { onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['arena', person, 'messages'] }) }); setMenu(false); }} />
                  </>
                )}
              </span>
            )}
          </span>
        </p>
        {editing ? (
          <form className="mt-1 flex gap-2" onSubmit={(e) => { e.preventDefault(); edit.mutate({ id: m.id, body: draft }, { onSuccess: () => setEditing(false) }); }}>
            <input value={draft} onChange={(e) => setDraft(e.target.value.slice(0, 500))} aria-label="Edit the message" className="h-8 min-w-0 flex-1 rounded-[6px] border border-a-line bg-a-canvas px-2 text-[14px] text-a-ink" autoFocus />
            <button type="submit" className="ar-btn h-8 px-3 text-[13px]">Save</button>
            <button type="button" onClick={() => setEditing(false)} className="ar-btn h-8 px-3 text-[13px]">Cancel</button>
          </form>
        ) : m.removed ? (
          <div className="mt-0.5 rounded-[6px] border border-dashed border-a-line px-2.5 py-1.5">
            <p className="whitespace-pre-wrap break-words text-[14px] leading-5 text-a-soft line-through decoration-a-soft/60">{m.body}</p>
            <p className="mt-1 text-[12px] leading-4 text-a-soft">
              {m.removed === 'self_harm'
                ? 'Held for a person at SAT MAKON to read. If something is wrong, please talk to a teacher or someone you trust.'
                : `Taken down for ${REMOVED_FOR[m.removed] ?? 'breaking the chat rules'}. Only you can see it.`}
            </p>
          </div>
        ) : (
          <p className={`whitespace-pre-wrap break-words text-[14px] leading-5 ${m.pending ? 'text-a-ink/70' : 'text-a-ink'}`}>{m.body}</p>
        )}
      </div>
    </li>
  );
}

function MenuButton({ icon: I, label, onClick }: { icon: typeof Flag; label: string; onClick: () => void }) {
  return (
    <button type="button" role="menuitem" onClick={onClick} className="flex items-center gap-2 px-3 py-1.5 text-left text-[13px] text-a-ink hover:bg-a-surface2">
      <I size={14} aria-hidden="true" /> {label}
    </button>
  );
}

type Card = { kind?: string; title?: string; meta?: string; status?: string; lines?: string[]; link?: string };

/** A system message: news as a card (a cup's). */
function SystemCard({ m }: { m: ArenaMessage }) {
  const d = (m.data ?? {}) as Card;
  return (
    <li className="rounded-[8px] border border-a-line bg-a-surface p-3">
      <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-a-soft">{d.kind ?? 'News'}</p>
      {d.title && <p className="mt-0.5 text-[14px] font-semibold text-a-ink">{d.title}</p>}
      {d.meta && <p className="text-[12px] text-a-soft">{d.meta}</p>}
      {d.status && <p className="text-[12px] font-semibold text-a-brand">{d.status}</p>}
      {d.lines?.map((l) => <p key={l} className="text-[13px] text-a-ink">{l}</p>)}
      {d.link && <Link to={d.link} className="mt-1 inline-block text-[12px] font-semibold text-a-brand hover:underline">Open</Link>}
    </li>
  );
}

