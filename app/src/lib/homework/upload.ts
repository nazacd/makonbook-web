import { useSyncExternalStore } from 'react';

import { ApiError, sameSession } from '@/api/client';
import type { HomeworkSet } from '@/api/coming';
import { finishUpload, sendPart, startUpload } from '@/api/homeworkSets';

// A teacher's PDF on its way: sent in small parts, up to three at a time,
// each safe to send again. A lost connection only makes it wait; it goes on
// by itself, on any page, for as long as the tab is open (closing it asks).

export type Upload = {
  key: string;
  file: File;
  title: string;
  subject: 'math' | 'english';
  /** 0 to 1. */
  progress: number;
  state: 'sending' | 'waiting' | 'same' | 'failed' | 'done';
  /** The set it became, or the one this file made before (`same`). */
  set?: HomeworkSet;
  error?: unknown;
};

const RETRY_MS = 5_000;
const AT_ONCE = 3;
let uploads: Upload[] = [];
const listeners = new Set<() => void>();
const ask = (e: Event) => e.preventDefault();
const moving = (u: Upload) => u.state === 'sending' || u.state === 'waiting';

function set(next: Upload[]) {
  const was = uploads.some(moving);
  uploads = next;
  const is = uploads.some(moving);
  if (was !== is) (is ? window.addEventListener : window.removeEventListener)('beforeunload', ask);
  listeners.forEach((l) => l());
}
const change = (key: string, to: Partial<Upload>) => set(uploads.map((u) => (u.key === key ? { ...u, ...to } : u)));
const alive = (key: string) => uploads.some((u) => u.key === key);
/** Worth sending again: no connection, or the server had a hard moment. */
const passing = (e: unknown) => e instanceof ApiError && (e.status === 0 || e.status >= 500);
const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));

export function forgetUpload(key: string) {
  set(uploads.filter((u) => u.key !== key));
}

export function beginUpload(file: File, title: string, subject: 'math' | 'english') {
  const u: Upload = { key: crypto.randomUUID(), file, title, subject, progress: 0, state: 'sending' };
  set([...uploads.filter((x) => x.state !== 'failed'), u]);
  void run(u, false);
}

/** The same file was read before, and the teacher wants it read once more. */
export function readAgain(key: string) {
  const u = uploads.find((x) => x.key === key);
  if (!u) return;
  change(key, { state: 'sending', set: undefined });
  void run(u, true);
}

async function run(u: Upload, again: boolean) {
  const mine = sameSession();
  const { key, file } = u;
  // Every step again after a lost connection; what is there already isn't sent twice.
  const steady = async <T>(step: () => Promise<T>): Promise<T> => {
    for (;;) {
      if (!mine() || !alive(key)) throw new Error('stopped');
      try {
        const r = await step();
        change(key, { state: 'sending' });
        return r;
      } catch (e) {
        if (!passing(e)) throw e;
        change(key, { state: 'waiting' });
        await wait(RETRY_MS);
      }
    }
  };
  try {
    for (let round = 0; ; round++) {
      const start = await steady(() => startUpload({ key, size: file.size, name: file.name, subject: u.subject, title: u.title }));
      if (start.set) return change(key, { state: 'done', progress: 1, set: start.set });
      const have = new Set(start.have);
      const left = Array.from({ length: start.parts }, (_, n) => n).filter((n) => !have.has(n));
      const report = () => change(key, { progress: have.size / start.parts });
      report();
      const lane = async () => {
        for (let n = left.shift(); n != null; n = left.shift()) {
          const at = n;
          await steady(() => sendPart(key, at, file.slice(at * start.part_size, (at + 1) * start.part_size)));
          have.add(at);
          report();
        }
      };
      try {
        await Promise.all(Array.from({ length: AT_ONCE }, lane));
        const made = await steady(() => finishUpload(key, again));
        return change(key, { state: 'done', progress: 1, set: made });
      } catch (e) {
        if (e instanceof ApiError && e.code === 'same_file') return change(key, { state: 'same', progress: 1, set: e.detail?.set as HomeworkSet });
        // Parts lost on the way, or the server let the whole upload go: from the start, which says what is there.
        if (round < 2 && e instanceof ApiError && (e.code === 'parts_missing' || e.status === 404)) continue;
        throw e;
      }
    }
  } catch (error) {
    if (!mine()) return set([]);
    if (alive(key)) change(key, { state: 'failed', error });
  }
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}
export const useUploads = () => useSyncExternalStore(subscribe, () => uploads);
