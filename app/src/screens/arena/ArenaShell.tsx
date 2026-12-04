import '@fontsource-variable/newsreader/index.css';
import '@fontsource-variable/jetbrains-mono/index.css';

import { useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Moon, Swords, Sun, Trophy, User } from 'lucide-react';
import { Suspense, useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useMatch, useNavigate } from 'react-router';

import { arenaKey, matchKey, queueKey, useArenaMe, type ArenaMatch, type QueueStatus } from '@/api/arena';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { useTitle } from '@/lib/title';
import { usePerson } from '@/lib/practice/hooks';
import { noteServerTime, openArenaStream, type StreamState } from '@/lib/arena/stream';

import { ArenaAvatar, Muted, StreamContext, useArenaTheme } from './parts';

// The Arena (spec 32): its own frame, full screen. A top bar (back to
// SATMAKON, the wordmark, the theme, the player) and a bottom tab bar; the
// match pages drop both. The stream is opened here once for every Arena page.

const TABS = [
  { to: '/arena', label: 'Play', icon: Swords, end: true },
  { to: '/arena/ranks', label: 'Ranks', icon: Trophy },
  { to: '/arena/players/me', label: 'Profile', icon: User },
];

export function ArenaShell() {
  useTitle('Arena');
  const [theme, setTheme] = useArenaTheme();
  const { pathname } = useLocation();
  const watch = useMatch('/arena/watch/:id')?.params.id ?? null;
  const state = useArenaStream(watch);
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
              <main className="mx-auto w-full max-w-[576px] px-4 pb-28 pt-7 sm:px-5">
                <Outlet />
              </main>
            )}
          </Suspense>
        </ErrorBoundary>
        {!immersive && <BottomTabs />}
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
  return (
    <nav aria-label="Arena" className="fixed inset-x-0 bottom-0 z-30 h-[65px] border-t border-a-line bg-a-canvas/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-md">
      <div className="mx-auto flex h-full max-w-[576px] items-stretch justify-around px-2">
        {TABS.map((t) => (
          <NavLink key={t.to} to={t.to} end={t.end} className={({ isActive }) => `flex min-w-[64px] flex-col items-center justify-center gap-1 text-[11px] font-semibold ${isActive ? 'text-a-ink' : 'text-a-soft hover:text-a-ink'}`}>
            <t.icon size={18} strokeWidth={1.75} aria-hidden="true" />
            {t.label}
          </NavLink>
        ))}
      </div>
    </nav>
  );
}

/**
 * Opens the stream for as long as the Arena is open: each match event goes
 * into that match's query, each queue event into the queue's, and a search
 * that found a match goes to it.
 */
function useArenaStream(watch: string | null): StreamState {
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
        }
      },
      setState,
    );
  }, [person, watch, queryClient, navigate]);
  return state;
}
