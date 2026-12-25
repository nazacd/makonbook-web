import { useSyncExternalStore } from 'react';

import { ApiError, sameSession } from '@/api/client';
import type { WeekInput, WeekSaved } from '@/api/coming';
import { saveWeek } from '@/api/rating';

// The weekly ratings on their way to the server. Each row the teacher
// confirms goes here and is sent at once, one request at a time; what finds
// no connection waits and is sent again, wherever in the app the teacher is.
// Each carries when it was confirmed (`saved_at`), the same again on every try,
// so the server knows a repeat from a new rating.
// The newest rating of a student replaces an older one still waiting. Kept
// while the tab is open: closing it with something unsent asks first. Someone
// else signing in drops it.

const RETRY_MS = 10_000;

export type Waiting = { group: number; week: string; input: WeekInput & { saved_at: string }; state: 'sending' | 'waiting' };
export type Refused = { group: number; week: string; client_id: number; status: 'older' | 'taken_back' | 'refused'; code: string | null };
type State = { waiting: Record<string, Waiting>; refused: Record<string, Refused> };

const EMPTY: State = { waiting: {}, refused: {} };
export const queueKey = (group: number, week: string, client: number) => `${group}:${week}:${client}`;

let state = EMPTY;
let session: () => boolean = () => false;
let sending = false;
let timer: ReturnType<typeof setTimeout> | null = null;
let onAnswer: ((group: number, week: string, a: WeekSaved) => void) | null = null;
const listeners = new Set<() => void>();

function set(next: State) {
  const had = Object.keys(state.waiting).length > 0;
  const has = Object.keys(next.waiting).length > 0;
  state = next;
  if (has !== had) (has ? window.addEventListener : window.removeEventListener)('beforeunload', ask);
  listeners.forEach((l) => l());
}
const ask = (e: Event) => e.preventDefault();
const without = <T>(o: Record<string, T>, keys: string[]) => Object.fromEntries(Object.entries(o).filter(([k]) => !keys.includes(k)));

/** Confirmed by the teacher: save it. */
export function confirmWeek(group: number, week: string, input: WeekInput) {
  if (!session()) {
    session = sameSession();
    set(EMPTY);
  }
  const key = queueKey(group, week, input.client_id);
  set({ waiting: { ...state.waiting, [key]: { group, week, input: { ...input, saved_at: new Date().toISOString() }, state: 'sending' } }, refused: without(state.refused, [key]) });
  void send();
}

export function forgetRefused(key: string) {
  if (state.refused[key]) set({ ...state, refused: without(state.refused, [key]) });
}

/** Sends what waits, group by group; also what the "Try again" button does. */
export async function send(): Promise<void> {
  if (sending) return;
  if (timer) clearTimeout(timer);
  timer = null;
  sending = true;
  const mine = session;
  /** Someone else's session now: their queue, if they have one, is left alone. */
  const gone = () => {
    if (mine()) return false;
    if (session === mine) set(EMPTY);
    return true;
  };
  try {
    for (;;) {
      if (gone()) return;
      const first = Object.values(state.waiting)[0];
      if (!first) return;
      const { group, week } = first;
      const batch = Object.entries(state.waiting).filter(([, w]) => w.group === group && w.week === week).slice(0, 100);
      set({ ...state, waiting: { ...state.waiting, ...Object.fromEntries(batch.map(([k, w]) => [k, { ...w, state: 'sending' as const }])) } });
      const sent = new Map(batch.map(([k, w]) => [k, w.input.saved_at]));
      // Confirmed again while the request was out: the newer one stays in the queue.
      const settled = () => batch.map(([k]) => k).filter((k) => state.waiting[k]?.input.saved_at === sent.get(k));
      let answer: WeekSaved;
      try {
        answer = await saveWeek(group, week, batch.map(([, w]) => w.input));
      } catch (e) {
        if (gone()) return;
        const code = e instanceof ApiError ? e.code : null;
        if (e instanceof ApiError && e.status >= 400 && e.status < 500 && e.status !== 429) {
          // The whole request was turned down: sending it again won't help.
          const keys = settled();
          set({ waiting: without(state.waiting, keys), refused: { ...state.refused, ...Object.fromEntries(keys.map((k) => [k, { group, week, client_id: state.waiting[k]!.input.client_id, status: 'refused' as const, code }])) } });
          continue;
        }
        set({ ...state, waiting: Object.fromEntries(Object.entries(state.waiting).map(([k, w]) => [k, { ...w, state: 'waiting' as const }])) });
        timer = setTimeout(() => void send(), RETRY_MS);
        return;
      }
      if (gone()) return;
      const keys = settled();
      const turned = answer.results.filter((r) => r.status !== 'saved' && keys.includes(queueKey(group, week, r.client_id)));
      onAnswer?.(group, week, answer);
      set({ waiting: without(state.waiting, keys), refused: { ...state.refused, ...Object.fromEntries(turned.map((r) => [queueKey(group, week, r.client_id), { group, week, client_id: r.client_id, status: r.status === 'refused' ? ('refused' as const) : r.rating ? ('older' as const) : ('taken_back' as const), code: r.code }])) } });
    }
  } finally {
    sending = false;
    if (session !== mine && Object.keys(state.waiting).length > 0) void send();
  }
}

/** Where the answers go (the query cache). */
export function onWeekAnswer(f: NonNullable<typeof onAnswer>) {
  onAnswer = f;
}

window.addEventListener('online', () => {
  if (Object.keys(state.waiting).length > 0) void send();
});

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}
export const useWeekQueue = () => useSyncExternalStore(subscribe, () => state);
