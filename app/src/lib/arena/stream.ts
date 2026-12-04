import { getToken } from '@/api/client';

// The Arena's live stream (GET /v1/arena/stream, server-sent events). Read
// with fetch rather than EventSource, which can't send the bearer token. A
// dropped stream comes back by itself, sooner first, then every 10 s at most;
// each reconnect starts with `hello` and the state as it is, so nothing has to
// be replayed.

export type StreamState = 'connecting' | 'open' | 'down';

export type StreamEvent = { kind: string; data: unknown };

/**
 * Opens the stream (with `watch`, also that match as a spectator sees it) and
 * calls onEvent for each event until stop() is called.
 */
export function openArenaStream(watch: string | null, onEvent: (e: StreamEvent) => void, onState: (s: StreamState) => void): () => void {
  let stopped = false;
  let controller: AbortController | null = null;
  let retry = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const connect = async () => {
    if (stopped) return;
    controller = new AbortController();
    onState(retry === 0 ? 'connecting' : 'down');
    try {
      const token = getToken();
      const res = await fetch(`/v1/arena/stream${watch ? `?watch=${encodeURIComponent(watch)}` : ''}`, {
        headers: { Accept: 'text/event-stream', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        signal: controller.signal,
        cache: 'no-store',
      });
      if (res.status === 401 || res.status === 403) {
        // Signed out, or no access: the pages' own requests say why.
        onState('down');
        return;
      }
      if (!res.ok || !res.body) throw new Error(`stream ${res.status}`);
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buf = '';
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        buf += decoder.decode(value, { stream: true });
        let cut: number;
        while ((cut = buf.indexOf('\n\n')) >= 0) {
          const block = buf.slice(0, cut);
          buf = buf.slice(cut + 2);
          let kind = 'message';
          let data = '';
          for (const line of block.split('\n')) {
            if (line.startsWith('event: ')) kind = line.slice(7);
            else if (line.startsWith('data: ')) data += line.slice(6);
          }
          if (!data) continue; // a comment: the server's heartbeat
          if (kind === 'hello') {
            retry = 0;
            onState('open');
          }
          try {
            onEvent({ kind, data: JSON.parse(data) as unknown });
          } catch {
            // A malformed event: skipped.
          }
        }
      }
    } catch {
      if (stopped) return;
    }
    if (stopped) return;
    onState('down');
    retry++;
    timer = setTimeout(() => void connect(), Math.min(10_000, 500 * 2 ** Math.min(retry, 5)));
  };
  void connect();
  return () => {
    stopped = true;
    clearTimeout(timer);
    controller?.abort();
  };
}

// How far this computer's clock is from the server's (ms to add to
// Date.now()), from the last event that carried the server's time.
let skew = 0;
export function noteServerTime(iso: string | null | undefined): void {
  if (!iso) return;
  const t = Date.parse(iso);
  if (Number.isFinite(t)) skew = t - Date.now();
}
export function serverNow(): number {
  return Date.now() + skew;
}

// Which cup a match belongs to (the `cup` event says), so its result can lead
// back to the cup. Kept for the tab's life.
const CUP_MATCHES = 'mb.arena.cupMatches';
export function noteCupMatch(match: string, cup: string): void {
  try {
    const all = JSON.parse(sessionStorage.getItem(CUP_MATCHES) ?? '{}') as Record<string, string>;
    all[match] = cup;
    sessionStorage.setItem(CUP_MATCHES, JSON.stringify(all));
  } catch {
    // Not kept: the result leads to the list of cups.
  }
}
export function cupOfMatch(match: string): string | null {
  try {
    return (JSON.parse(sessionStorage.getItem(CUP_MATCHES) ?? '{}') as Record<string, string>)[match] ?? null;
  } catch {
    return null;
  }
}
