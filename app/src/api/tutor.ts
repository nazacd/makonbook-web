import { useQuery, useQueryClient } from '@tanstack/react-query';

import { api, ApiError, call, getToken, type Schemas } from '@/api/client';
import { usePerson } from '@/lib/practice/hooks';

// Mako the tutor (spec 34): hints, Ask, Solve together and Remix on a
// question, for enrolled students. The API decides how far he may go (guide:
// the answer held back; full: the work is over) and counts what a teacher
// sees; the web only draws. A message's answer streams as server-sent events.

export type TutorOpened = Schemas['TutorOpened'];
export type TutorMessage = Schemas['TutorMessage'];
export type TutorThread = Schemas['TutorThread'];
export type TutorSent = Schemas['TutorSent'];
export type TutorSendInput = Schemas['TutorSendInput'];
export type TutorRemix = Schemas['TutorRemix'];

export const tutorKey = (person: string) => ['tutor', person] as const;

/** Whether Mako is here for the reader (enrolled, and set up on the server), and today's allowance. */
export function useTutorStatus(enabled = true) {
  const person = usePerson();
  return useQuery({
    queryKey: [...tutorKey(person), 'status'],
    enabled,
    staleTime: 60_000,
    retry: false,
    queryFn: () => call(api.GET('/v1/me/tutor')),
  });
}

/** Mako opened on a question (in a set, or not). */
export function useTutorOpen(questionId: string | null, assessmentId?: string, enabled = true) {
  const person = usePerson();
  return useQuery({
    queryKey: [...tutorKey(person), 'open', questionId, assessmentId ?? ''],
    enabled: enabled && !!questionId,
    retry: false,
    queryFn: () =>
      call(api.GET('/v1/me/tutor/questions/{id}', { params: { path: { id: questionId! }, query: assessmentId ? { assessment_id: assessmentId } : {} } })),
  });
}

/** An earlier conversation. */
export function fetchThread(id: string) {
  return call(api.GET('/v1/me/tutor/threads/{id}', { params: { path: { id } } }));
}

/** Opens the hints up to n; they all come back. */
export function openHints(questionId: string, assessmentId: string | undefined, n: number) {
  return call(api.POST('/v1/me/tutor/questions/{id}/hints', { params: { path: { id: questionId } }, body: { assessment_id: assessmentId, n } }));
}

/** How hard a remix is against its question (the slider). */
export type RemixLevel = NonNullable<TutorRemix['difficulty']>;

export function requestRemix(questionId: string, assessmentId: string | undefined, difficulty: RemixLevel) {
  return call(api.POST('/v1/me/tutor/questions/{id}/remix', { params: { path: { id: questionId } }, body: { assessment_id: assessmentId, difficulty } }));
}

export function checkRemix(id: string, answer: string) {
  return call(api.POST('/v1/me/tutor/remixes/{id}/check', { params: { path: { id } }, body: { answer } }));
}

/**
 * Sends a message (or presses a button) and reads Mako's answer as it is
 * written: onThread once the conversation is known, onText for each piece.
 * Resolves with the whole exchange; rejects with an ApiError.
 */
export async function sendTutor(input: TutorSendInput, on: { thread?: (id: string) => void; text?: (delta: string) => void } = {}): Promise<TutorSent> {
  const token = getToken();
  let res: Response;
  try {
    res = await fetch('/v1/me/tutor/messages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'text/event-stream', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify(input),
      cache: 'no-store',
    });
  } catch {
    throw new ApiError(0, 'network', 'Can’t reach SATMAKON. Check the connection and try again.');
  }
  if (!res.ok || !res.body) {
    const body = (await res.json().catch(() => ({}))) as { error?: { code?: string; message?: string } };
    const retry = Number(res.headers.get('Retry-After'));
    throw new ApiError(res.status, body.error?.code ?? 'unknown', body.error?.message ?? `Unexpected answer (${res.status}).`, undefined, Number.isFinite(retry) && retry > 0 ? retry : undefined);
  }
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
      if (!data) continue;
      const parsed = JSON.parse(data) as Record<string, unknown>;
      if (kind === 'thread') on.thread?.(parsed.thread_id as string);
      else if (kind === 'delta') on.text?.(parsed.text as string);
      else if (kind === 'done') return parsed as unknown as TutorSent;
      else if (kind === 'error') throw new ApiError(200, (parsed.code as string) ?? 'unknown', (parsed.message as string) ?? 'Mako couldn’t answer.');
    }
  }
  throw new ApiError(0, 'network', 'Mako’s answer was cut off. Try again.');
}

/** After a send: the day's allowance and the question's conversations change. */
export function useTutorRefresh() {
  const queryClient = useQueryClient();
  const person = usePerson();
  return () => queryClient.invalidateQueries({ queryKey: tutorKey(person) });
}
