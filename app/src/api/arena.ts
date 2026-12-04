import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { usePerson } from '@/lib/practice/hooks';

import { ApiError, api, call } from './client';
import type { components } from './schema';

// The Arena (makonbook-api docs/platform-spec.md §32): live 1-on-1 duels.
// The server plays every match and streams each change (lib/arena/stream);
// the queries here are the state to start from, the stream keeps them fresh.

type Schemas = components['schemas'];
export type ArenaMe = Schemas['ArenaMe'];
export type ArenaCard = Schemas['ArenaCard'];
export type ArenaBot = Schemas['ArenaBot'];
export type ArenaFormat = Schemas['ArenaFormat'];
export type ArenaSettings = Schemas['ArenaSettings'];
export type ArenaRating = Schemas['ArenaRating'];
export type QueueInput = Schemas['ArenaQueueInput'];
export type QueueStatus = Schemas['ArenaQueueStatus'];
export type PlayInput = Schemas['ArenaPlayInput'];
export type ArenaMatch = Schemas['ArenaMatch'];
export type ArenaSeat = Schemas['ArenaSeat'];
export type ArenaQuestion = Schemas['ArenaQuestion'];
export type ArenaReview = Schemas['ArenaReview'];
export type ArenaProfile = Schemas['ArenaProfile'];
export type ArenaMatchSummary = Schemas['ArenaMatchSummary'];
export type ArenaBoard = Schemas['ArenaBoard'];
export type Subject = 'math' | 'english';

export const SUBJECT_LABEL: Record<Subject, string> = { math: 'Math', english: 'English' };
export const KIND_LABEL: Record<ArenaMatch['kind'], string> = { ranked: 'Ranked', casual: 'Casual', bot: 'Bot', friendly: 'Friendly', cup: 'Cup' };
export const FORMAT_LABEL: Record<ArenaMatch['format'], string> = { bullet: 'Bullet', blitz: 'Blitz', rapid: 'Rapid', custom: 'Custom' };

export const arenaKey = (person: string) => ['arena', person] as const;
export const matchKey = (person: string, id: string) => ['arena', person, 'match', id] as const;
export const queueKey = (person: string) => ['arena', person, 'queue'] as const;

/** The player, the lobby's figures (online, live) and their place in the queue. */
export function useArenaMe() {
  const person = usePerson();
  return useQuery({
    queryKey: [...arenaKey(person), 'me'],
    refetchInterval: 20_000,
    queryFn: () => call(api.GET('/v1/arena/me')),
  });
}

export function useArenaTopics(subject: Subject, enabled = true) {
  const person = usePerson();
  return useQuery({
    queryKey: [...arenaKey(person), 'topics', subject],
    enabled,
    staleTime: 10 * 60_000,
    queryFn: async () => (await call(api.GET('/v1/arena/topics', { params: { query: { subject } } }))).topics,
  });
}

export function useBots() {
  const person = usePerson();
  return useQuery({
    queryKey: [...arenaKey(person), 'bots'],
    staleTime: Infinity,
    queryFn: async () => (await call(api.GET('/v1/arena/bots'))).bots,
  });
}

/** The queue's state: from the stream once it is open, read here to begin with. */
export function useQueueStatus() {
  const person = usePerson();
  return useQuery({
    queryKey: queueKey(person),
    queryFn: () => call(api.GET('/v1/arena/queue')),
  });
}

export function useJoinQueue() {
  const queryClient = useQueryClient();
  const person = usePerson();
  return useMutation({
    mutationFn: (input: QueueInput) => call(api.POST('/v1/arena/queue', { body: input })),
    onSuccess: (st) => queryClient.setQueryData(queueKey(person), st),
  });
}

export function useLeaveQueue() {
  const queryClient = useQueryClient();
  const person = usePerson();
  return useMutation({
    mutationFn: () => call(api.DELETE('/v1/arena/queue')),
    onSuccess: (st) => queryClient.setQueryData(queueKey(person), st),
  });
}

export function usePlayBot() {
  const queryClient = useQueryClient();
  const person = usePerson();
  return useMutation({
    mutationFn: ({ code, input }: { code: string; input: PlayInput }) => call(api.POST('/v1/arena/bots/{code}/play', { params: { path: { code } }, body: input })),
    onSuccess: (m) => queryClient.setQueryData(matchKey(person, m.id), m),
  });
}

/** A match: read once, then kept current by the stream's match events. */
export function useArenaMatch(id: string) {
  const person = usePerson();
  return useQuery({
    queryKey: matchKey(person, id),
    retry: false,
    // While playing, the stream brings every change; refetching would only race it.
    staleTime: Infinity,
    queryFn: () => call(api.GET('/v1/arena/matches/{id}', { params: { path: { id } } })),
  });
}

export function useAnswer(id: string) {
  const queryClient = useQueryClient();
  const person = usePerson();
  return useMutation({
    mutationFn: (body: { game: number; index: number; choice: 'A' | 'B' | 'C' | 'D' }) => call(api.POST('/v1/arena/matches/{id}/answer', { params: { path: { id } }, body })),
    onSuccess: (m) => queryClient.setQueryData(matchKey(person, id), m),
  });
}

export function useResign(id: string) {
  const queryClient = useQueryClient();
  const person = usePerson();
  return useMutation({
    mutationFn: () => call(api.POST('/v1/arena/matches/{id}/resign', { params: { path: { id } } })),
    onSuccess: (m) => queryClient.setQueryData(matchKey(person, id), m),
  });
}

export function useArenaReview(id: string) {
  const person = usePerson();
  return useQuery({
    queryKey: [...arenaKey(person), 'review', id],
    retry: (n, e) => n < 1 && !(e instanceof ApiError && e.status < 500),
    queryFn: () => call(api.GET('/v1/arena/matches/{id}/review', { params: { path: { id } } })),
  });
}

/** A player's page: an id, or "me". */
export function useArenaProfile(id: string) {
  const person = usePerson();
  return useQuery({
    queryKey: [...arenaKey(person), 'player', id],
    queryFn: () => call(api.GET('/v1/arena/players/{id}', { params: { path: { id } } })),
  });
}

/** A player's finished matches, newest first, 20 a page. */
export function useArenaHistory(id: string) {
  const person = usePerson();
  return useInfiniteQuery({
    queryKey: [...arenaKey(person), 'player', id, 'matches'],
    initialPageParam: '',
    queryFn: async ({ pageParam }) =>
      (await call(api.GET('/v1/arena/players/{id}/matches', { params: { path: { id }, query: pageParam ? { before: pageParam } : {} } }))).matches,
    getNextPageParam: (last) => (last.length === 20 ? last[last.length - 1]!.finished_at : undefined),
  });
}

export function useSaveArenaSettings() {
  const queryClient = useQueryClient();
  const person = usePerson();
  return useMutation({
    mutationFn: (s: ArenaSettings) => call(api.PUT('/v1/arena/me/settings', { body: s })),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: arenaKey(person) }),
  });
}

export function useLeaderboard(subject: Subject, scope: 'global' | 'friends', q: string, offset: number) {
  const person = usePerson();
  return useQuery({
    queryKey: [...arenaKey(person), 'board', subject, scope, q, offset],
    placeholderData: (prev) => prev,
    queryFn: () => call(api.GET('/v1/arena/leaderboard', { params: { query: { subject, scope, q: q || undefined, offset } } })),
  });
}
