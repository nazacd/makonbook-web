import '@fontsource-variable/newsreader/index.css';
import '@fontsource-variable/jetbrains-mono/index.css';

import { useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Award, MessageSquare, Moon, Radio, Swords, Sun, Trophy, Users } from 'lucide-react';
import { Suspense, useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useMatch, useNavigate } from 'react-router';

import { arenaKey, chatsKey, cupsKey, friendsKey, matchKey, mergeMessage, messagesKey, queueKey, roomsKey, useArenaMe, useChats, useCloseRoom, useJoinRoom, FORMAT_LABEL, SUBJECT_LABEL, type ArenaCupEvent, type ArenaMatch, type ArenaMessage, type ArenaRoom, type QueueStatus } from '@/api/arena';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { useTitle } from '@/lib/title';
import { usePerson } from '@/lib/practice/hooks';
import { noteCupMatch, noteServerTime, openArenaStream, type StreamState } from '@/lib/arena/stream';

import { ArenaAvatar, Muted, StreamContext, useArenaTheme } from './parts';

// The Arena (spec 32): its own frame, full screen. A top bar (back to
// SATMAKON, the wordmark, the theme, the player) and a bottom tab bar; the
// match pages drop both. The stream is opened here once for every Arena page;
// a cup's match (the `cup` event) is followed to its duel wherever one is.

const TABS = [
  { to: '/arena', label: 'Play', icon: Swords, end: true },
  { to: '/arena/cups', label: 'Cups', icon: Award },
  { to: '/arena/live', label: 'Live', icon: Radio },
  { to: '/arena/friends', label: 'Friends', icon: Users },
  { to: '/arena/chat', label: 'Chat', icon: MessageSquare },
  { to: '/arena/ranks', label: 'Ranks', icon: Trophy },
];

export function ArenaShell() {
  useTitle('Arena');
  const [theme, setTheme] = useArenaTheme();
  const { pathname } = useLocation();
  const watch = useMatch('/arena/watch/:id')?.params.id ?? null;
  const [challenges, setChallenges] = useState<ArenaRoom[]>([]);
  const state = useArenaStream(watch, setChallenges);
  const wide = pathname.startsWith('/arena/chat') || /^\/arena\/cups\/[^/]+/.test(pathname);
  const immersive = /^\/arena\/(duel|search|result|watch)\b/.test(pathname);
  // The canvas colours the whole window, not only the page.
  useEffect(() => {
    const prev = document.body.style.background;
    document.body.style.background = theme === 'light' ? '#fbfbfa' : '#191919';
    return () => {
      document.body.style.background = prev;
    };
  }, [theme]);
  return (
    <StreamContext.Provider value={state}>
      <div className="arena min-h-dvh font-sans" data-arena={theme}>
        {!immersive && <TopBar theme={theme} onTheme={() => setTheme(theme === 'dark' ? 'light' : 'dark')} />}
        <ErrorBoundary>
          <Suspense fallback={<Muted>Loading…</Muted>}>
            {immersive ? (
              <Outlet />
            ) : (
              <main className={`mx-auto w-full px-4 pb-28 pt-7 sm:px-5 ${wide ? 'max-w-[1050px]' : 'max-w-[576px]'}`}>
                <Outlet />
              </main>
            )}
          </Suspense>
        </ErrorBoundary>
        {!immersive && <BottomTabs />}
        <ChallengeToasts list={challenges} onDone={(id) => setChallenges((l) => l.filter((r) => r.id !== id))} />
      </div>
    </StreamContext.Provider>
  );
}

function TopBar({ theme, onTheme }: { theme: 'dark' | 'light'; onTheme: () => void }) {
  const me = useArenaMe().data;
  return (
    <header className="sticky top-0 z-30 h-[57px] border-b border-a-line bg-a-canvas/80 backdrop-blur-md">
      <div className="mx-auto flex h-full w-full max-w-[576px] items-center gap-2 px-4 sm:px-5">
        <Link to="/" className="-ml-2 flex size-9 items-center justify-center rounded-[6px] text-a-soft hover:bg-a-surface2 hover:text-a-ink" aria-label="Back to SATMAKON" title="Back to SATMAKON">
          <ArrowLeft size={18} strokeWidth={1.75} aria-hidden="true" />
        </Link>
        <Link to="/arena" className="font-serif text-[21px] leading-none tracking-[-0.01em] text-a-ink">
          Arena<span className="text-a-brand">.</span>
        </Link>
        <div className="ml-auto flex items-center gap-2">
          <button type="button" onClick={onTheme} className="flex size-9 items-center justify-center rounded-[6px] text-a-soft hover:bg-a-surface2 hover:text-a-ink" aria-label={theme === 'dark' ? 'Light theme' : 'Dark theme'}>
            {theme === 'dark' ? <Sun size={17} strokeWidth={1.75} aria-hidden="true" /> : <Moon size={17} strokeWidth={1.75} aria-hidden="true" />}
          </button>
          {me && (
            <Link to="/arena/players/me" className="flex min-w-0 items-center gap-2 rounded-[6px] py-1 pl-2 pr-1 hover:bg-a-surface2">
              <span className="hidden max-w-[160px] truncate text-[14px] text-a-ink sm:block">{me.player.name}</span>
              <ArenaAvatar player={me.player} size={32} />
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}

function BottomTabs() {
  const unread = (useChats().data ?? []).reduce((n, c) => n + (c.channel === 'global' ? 0 : c.unread), 0);
  return (
    <nav aria-label="Arena" className="fixed inset-x-0 bottom-0 z-30 h-[65px] border-t border-a-line bg-a-canvas/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-md">
      <div className="mx-auto flex h-full max-w-[576px] items-stretch justify-around px-2">
        {TABS.map((t) => (
          <NavLink key={t.to} to={t.to} end={t.end} className={({ isActive }) => `flex min-w-0 flex-1 flex-col items-center justify-center gap-1 text-[11px] font-semibold ${isActive ? 'text-a-ink' : 'text-a-soft hover:text-a-ink'}`}>
            <span className="relative">
              <t.icon size={18} strokeWidth={1.75} aria-hidden="true" />
              {t.to === '/arena/chat' && unread > 0 && <span className="absolute -right-2 -top-1.5 min-w-4 rounded-full bg-a-brand px-1 text-center text-[10px] font-bold leading-4 text-a-canvas">{unread}</span>}
            </span>
            {t.label}
          </NavLink>
        ))}
      </div>
    </nav>
  );
}

/**
 * Opens the stream for as long as the Arena is open: each match event goes
 * into that match's query, each queue event into the queue's, a chat
 * message into its chat; a search that found a match, or a room someone
 * joined, goes to the match; a challenge shows as a toast.
 */
function useArenaStream(watch: string | null, setChallenges: (f: (l: ArenaRoom[]) => ArenaRoom[]) => void): StreamState {
  const queryClient = useQueryClient();
  const person = usePerson();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [state, setState] = useState<StreamState>('connecting');
  const where = useRef(pathname);
  useEffect(() => {
    where.current = pathname;
  }, [pathname]);
  useEffect(() => {
    if (person === 'nobody') return;
    return openArenaStream(
      watch,
      ({ kind, data }) => {
        if (kind === 'hello') {
          noteServerTime((data as { server_time?: string }).server_time);
          void queryClient.invalidateQueries({ queryKey: [...arenaKey(person), 'me'] });
        } else if (kind === 'match') {
          const m = data as ArenaMatch;
          noteServerTime(m.server_time);
          queryClient.setQueryData(matchKey(person, m.id), m);
          if (m.status !== 'playing') void queryClient.invalidateQueries({ queryKey: [...arenaKey(person), 'me'] });
        } else if (kind === 'queue') {
          const st = data as QueueStatus;
          queryClient.setQueryData(queueKey(person), st.match_id ? { ...st, searching: false } : st);
          if (st.match_id && (where.current === '/arena/search' || where.current === '/arena')) navigate(`/arena/duel/${st.match_id}`);
        } else if (kind === 'chat') {
          const m = data as ArenaMessage;
          queryClient.setQueryData<ArenaMessage[]>(messagesKey(person, m.channel), (list) => mergeMessage(list, m));
          void queryClient.invalidateQueries({ queryKey: chatsKey(person) });
        } else if (kind === 'friends') {
          void queryClient.invalidateQueries({ queryKey: friendsKey(person) });
          void queryClient.invalidateQueries({ queryKey: [...arenaKey(person), 'player'] });
          void queryClient.invalidateQueries({ queryKey: chatsKey(person) });
        } else if (kind === 'challenge') {
          const c = data as { room?: ArenaRoom; room_id?: string; closed?: boolean };
          void queryClient.invalidateQueries({ queryKey: roomsKey(person) });
          if (c.room) setChallenges((l) => [...l.filter((r) => r.id !== c.room!.id), c.room!]);
          else if (c.closed) setChallenges((l) => l.filter((r) => r.id !== c.room_id));
        } else if (kind === 'room') {
          const r = data as { room_id: string; match_id?: string };
          void queryClient.invalidateQueries({ queryKey: roomsKey(person) });
          if (r.match_id) navigate(`/arena/duel/${r.match_id}`);
        } else if (kind === 'cup') {
          // A cup the reader plays in moved on; with a match, theirs has started.
          const c = data as ArenaCupEvent;
          void queryClient.invalidateQueries({ queryKey: cupsKey(person) });
          void queryClient.invalidateQueries({ queryKey: [...arenaKey(person), 'me'] });
          if (c.match_id) {
            noteCupMatch(c.match_id, c.cup_id);
            if (where.current !== `/arena/duel/${c.match_id}`) navigate(`/arena/duel/${c.match_id}`);
          }
        }
      },
      setState,
    );
  }, [person, watch, queryClient, navigate, setChallenges]);
  return state;
}

/** A challenge to the reader, until they answer it or it is withdrawn. */
function ChallengeToasts({ list, onDone }: { list: ArenaRoom[]; onDone: (id: string) => void }) {
  const join = useJoinRoom();
  const close = useCloseRoom();
  const navigate = useNavigate();
  if (list.length === 0) return null;
  return (
    <div className="fixed inset-x-0 top-3 z-50 flex flex-col items-center gap-2 px-3" aria-live="assertive">
      {list.map((r) => (
        <div key={r.id} role="alertdialog" aria-label={`${r.host?.name ?? 'Someone'} challenges you`} className="ar-pop flex w-full max-w-[460px] items-center gap-3 rounded-[8px] border border-a-brand bg-a-surface px-3 py-2.5 shadow-[0_12px_32px_rgba(0,0,0,.35)]">
          <ArenaAvatar player={r.host} size={32} />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[14px] font-semibold text-a-ink">{r.host?.name ?? 'Someone'} challenges you</span>
            <span className="block text-[12px] text-a-soft">{SUBJECT_LABEL[r.subject]} · {r.format === 'custom' ? `${r.questions} × ${r.seconds}s` : FORMAT_LABEL[r.format]}{r.best_of === 3 ? ' · Bo3' : ''}</span>
          </span>
          <button type="button" className="ar-btn ar-btn-solid h-9 px-3 text-[13px]" disabled={join.isPending}
            onClick={() => join.mutate(r.code, { onSuccess: (m) => { onDone(r.id); navigate(`/arena/duel/${m.id}`); }, onError: () => onDone(r.id) })}>
            Accept
          </button>
          <button type="button" className="ar-btn h-9 px-3 text-[13px]" onClick={() => { close.mutate(r.id); onDone(r.id); }}>Decline</button>
        </div>
      ))}
    </div>
  );
}
