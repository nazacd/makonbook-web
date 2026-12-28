import { useQuery } from '@tanstack/react-query';
import { getToken } from './client';
import { useMe } from './queries';
import type { Level } from './roadmaps';

export type Subject = 'math' | 'english';
export type Question = {
  id: number;
  content: {
    text: string | null;
    image: string | null;
    underline?: string;
    table?: { title: string; headers: string[]; rows: string[][] };
  };
  question: string;
  options: Record<string, string> | null;
};
type Tally = { total: number; correct: number; blank: number };
export type Result = {
  subject: Subject;
  online: boolean;
  breakdown?: { first: Tally; second: Tally; topics: Record<string, Tally> };
  score: number | null;
  level: Level;
  finished: string;
};
export type Review = Result & {
  id: number;
  answers: Record<number, string>;
  missed: (Question & { correct: number | string; explanation: string })[];
};
export const pendingKey = 'placement.claim';
export const returnKey = 'placement.training';
export async function request<T>(path: string, body?: unknown): Promise<T> {
  const token = path.startsWith('/me/') ? getToken() : null;
  const r = await fetch('/v1' + path, {
    method: body ? 'POST' : 'GET',
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await r.json();
  if (!r.ok) throw new Error(data.error?.message ?? 'Please try again.');
  return data;
}
export function usePlacement() {
  const me = useMe().data;
  return useQuery({
    queryKey: ['placement', me?.id],
    queryFn: () => request<Review[]>('/me/placement'),
    enabled: me?.kind === 'student',
    staleTime: 60000,
    retry: 1,
  });
}
