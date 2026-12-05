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

// The social side (spec 32.6–32.8) ------------------------------------------

export type ArenaHit = Schemas['ArenaHit'];
export type ArenaFriendList = Schemas['ArenaFriendList'];
export type ArenaRoom = Schemas['ArenaRoom'];
export type ArenaRooms = Schemas['ArenaRooms'];
export type RoomInput = Schemas['ArenaRoomInput'];
export type ArenaLiveMatch = Schemas['ArenaLiveMatch'];
export type ArenaMessage = Schemas['ArenaMessage'];
export type ArenaChatEntry = Schemas['ArenaChatEntry'];
export type ReportInput = Schemas['ArenaReportInput'];

export const friendsKey = (person: string) => ['arena', person, 'friends'] as const;
export const roomsKey = (person: string) => ['arena', person, 'rooms'] as const;
export const chatsKey = (person: string) => ['arena', person, 'chats'] as const;
export const messagesKey = (person: string, channel: string) => ['arena', person, 'messages', channel] as const;

export function useSearchPlayers(q: string) {
  const person = usePerson();
  return useQuery({
    queryKey: [...arenaKey(person), 'search', q],
    enabled: q.trim().length >= 2,
    placeholderData: (prev) => prev,
    queryFn: async () => (await call(api.GET('/v1/arena/players', { params: { query: { q } } }))).players,
  });
}

export function useFriends() {
  const person = usePerson();
  return useQuery({ queryKey: friendsKey(person), refetchInterval: 30_000, queryFn: () => call(api.GET('/v1/arena/friends')) });
}

/** Changes where the reader stands with a player; refreshes the lists and pages. */
function useRelationChange<T>(fn: (id: number) => Promise<T>) {
  const queryClient = useQueryClient();
  const person = usePerson();
  return useMutation({
    mutationFn: fn,
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: friendsKey(person) });
      void queryClient.invalidateQueries({ queryKey: [...arenaKey(person), 'player'] });
      void queryClient.invalidateQueries({ queryKey: [...arenaKey(person), 'search'] });
      void queryClient.invalidateQueries({ queryKey: chatsKey(person) });
    },
  });
}

export const useBefriend = () => useRelationChange((id) => call(api.PUT('/v1/arena/friends/{id}', { params: { path: { id } } })));
export const useUnfriend = () => useRelationChange((id) => call(api.DELETE('/v1/arena/friends/{id}', { params: { path: { id } } })));
export const useBlock = () => useRelationChange((id) => call(api.PUT('/v1/arena/blocks/{id}', { params: { path: { id } } })));
export const useUnblock = () => useRelationChange((id) => call(api.DELETE('/v1/arena/blocks/{id}', { params: { path: { id } } })));

export function useRooms() {
  const person = usePerson();
  return useQuery({ queryKey: roomsKey(person), refetchInterval: 15_000, queryFn: () => call(api.GET('/v1/arena/rooms')) });
}

export function useOpenRoom() {
  const queryClient = useQueryClient();
  const person = usePerson();
  return useMutation({
    mutationFn: (input: RoomInput) => call(api.POST('/v1/arena/rooms', { body: input })),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: roomsKey(person) }),
  });
}

export function useJoinRoom() {
  const queryClient = useQueryClient();
  const person = usePerson();
  return useMutation({
    mutationFn: (code: string) => call(api.POST('/v1/arena/rooms/join', { body: { code } })),
    onSuccess: (m) => {
      queryClient.setQueryData(matchKey(person, m.id), m);
      void queryClient.invalidateQueries({ queryKey: roomsKey(person) });
    },
  });
}

export function useCloseRoom() {
  const queryClient = useQueryClient();
  const person = usePerson();
  return useMutation({
    mutationFn: (id: string) => call(api.DELETE('/v1/arena/rooms/{id}', { params: { path: { id } } })),
    onSettled: () => void queryClient.invalidateQueries({ queryKey: roomsKey(person) }),
  });
}

export function useLive() {
  const person = usePerson();
  return useQuery({ queryKey: [...arenaKey(person), 'live'], refetchInterval: 10_000, queryFn: async () => (await call(api.GET('/v1/arena/live'))).matches });
}

export function useChats() {
  const person = usePerson();
  return useQuery({ queryKey: chatsKey(person), refetchInterval: 60_000, queryFn: async () => (await call(api.GET('/v1/arena/chat'))).chats });
}

/** A chat's newest 50 messages, oldest first; the stream adds to them. */
export function useMessages(channel: string, enabled = true) {
  const person = usePerson();
  return useQuery({
    queryKey: messagesKey(person, channel),
    enabled,
    staleTime: Infinity,
    retry: false,
    queryFn: async () => (await call(api.GET('/v1/arena/chat/{channel}', { params: { path: { channel } } }))).messages,
  });
}

/** Earlier messages, before the oldest one shown. */
export function olderMessages(channel: string, before: number) {
  return call(api.GET('/v1/arena/chat/{channel}', { params: { path: { channel }, query: { before } } })).then((r) => r.messages);
}

/** Puts a message (new, edited or deleted) into its chat's list. */
export function mergeMessage(list: ArenaMessage[] | undefined, m: ArenaMessage): ArenaMessage[] | undefined {
  if (!list) return list;
  if (m.deleted) return list.filter((x) => x.id !== m.id);
  const at = list.findIndex((x) => x.id === m.id);
  if (at >= 0) return list.map((x) => (x.id === m.id ? m : x));
  // A new one goes last; one the office put back goes where it was.
  const last = list[list.length - 1];
  return !last || m.id > last.id ? [...list, m] : [...list, m].sort((a, b) => a.id - b.id);
}

export function useSend(channel: string) {
  const queryClient = useQueryClient();
  const person = usePerson();
  return useMutation({
    mutationFn: (body: string) => call(api.POST('/v1/arena/chat/{channel}', { params: { path: { channel } }, body: { body } })),
    onSuccess: (m) => queryClient.setQueryData<ArenaMessage[]>(messagesKey(person, channel), (list) => mergeMessage(list, m)),
  });
}

export function useEditMessage(channel: string) {
  const queryClient = useQueryClient();
  const person = usePerson();
  return useMutation({
    mutationFn: ({ id, body }: { id: number; body: string }) => call(api.PATCH('/v1/arena/messages/{id}', { params: { path: { id } }, body: { body } })),
    onSuccess: (m) => queryClient.setQueryData<ArenaMessage[]>(messagesKey(person, channel), (list) => mergeMessage(list, m)),
  });
}

export function useDeleteMessage(channel: string) {
  const queryClient = useQueryClient();
  const person = usePerson();
  return useMutation({
    mutationFn: (id: number) => call(api.DELETE('/v1/arena/messages/{id}', { params: { path: { id } } })),
    onSuccess: (_, id) => queryClient.setQueryData<ArenaMessage[]>(messagesKey(person, channel), (list) => list?.filter((x) => x.id !== id)),
  });
}

export function markRead(channel: string, lastId: number) {
  return call(api.POST('/v1/arena/chat/{channel}/read', { params: { path: { channel } }, body: { last_id: lastId } }));
}

export function useReport() {
  return useMutation({ mutationFn: (input: ReportInput) => call(api.POST('/v1/arena/reports', { body: input })) });
}

// Cups (§32.12) ---------------------------------------------------------------

export type ArenaCupSummary = Schemas['ArenaCupSummary'];
export type ArenaCup = Schemas['ArenaCup'];
export type ArenaCupTie = Schemas['ArenaCupTie'];
export type ArenaCupInput = Schemas['ArenaCupInput'];
export type ArenaCupEvent = Schemas['ArenaCupEvent'];
export type CupFormat = ArenaCupInput['format'];

export const cupsKey = (person: string) => ['arena', person, 'cups'] as const;
export const cupKey = (person: string, id: string) => ['arena', person, 'cups', id] as const;

export const CUP_STATUS_LABEL: Record<ArenaCupSummary['status'], string> = {
  registration: 'Open to join', groups: 'Groups', knockout: 'Knockout', finished: 'Finished', cancelled: 'Called off',
};

/** The listed cups and the reader's own. */
export function useCups() {
  const person = usePerson();
  return useQuery({ queryKey: cupsKey(person), refetchInterval: 20_000, queryFn: () => call(api.GET('/v1/arena/cups')) });
}

/** A cup's page; read every few seconds while it is being played (the stream
 *  only tells its players). */
export function useCup(id: string) {
  const person = usePerson();
  return useQuery({
    queryKey: cupKey(person, id),
    refetchInterval: (q) => {
      const s = q.state.data?.status;
      return s === 'groups' || s === 'knockout' ? 4_000 : s === 'registration' ? 15_000 : false;
    },
    queryFn: () => call(api.GET('/v1/arena/cups/{id}', { params: { path: { id } } })),
  });
}

function useCupWrite<T>(fn: (input: T) => Promise<ArenaCup>) {
  const queryClient = useQueryClient();
  const person = usePerson();
  return useMutation({
    mutationFn: fn,
    onSuccess: (c) => {
      queryClient.setQueryData(cupKey(person, c.id), c);
      void queryClient.invalidateQueries({ queryKey: cupsKey(person), exact: true });
      void queryClient.invalidateQueries({ queryKey: [...arenaKey(person), 'me'] });
    },
  });
}

export const useMakeCup = () => useCupWrite((input: ArenaCupInput) => call(api.POST('/v1/arena/cups', { body: input })));
export const useJoinCup = () =>
  useCupWrite(({ id, password }: { id: string; password?: string }) =>
    call(api.POST('/v1/arena/cups/{id}/join', { params: { path: { id } }, body: password ? { password } : {} })));
export const useJoinCupByCode = () =>
  useCupWrite(({ code, password }: { code: string; password?: string }) => call(api.POST('/v1/arena/cups/join', { body: { code, ...(password ? { password } : {}) } })));
export const useLeaveCup = () => useCupWrite((id: string) => call(api.DELETE('/v1/arena/cups/{id}/join', { params: { path: { id } } })));
export const useStartCup = () => useCupWrite((id: string) => call(api.POST('/v1/arena/cups/{id}/start', { params: { path: { id } } })));

export function useCancelCup() {
  const queryClient = useQueryClient();
  const person = usePerson();
  return useMutation({
    mutationFn: (id: string) => call(api.DELETE('/v1/arena/cups/{id}', { params: { path: { id } } })),
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: cupsKey(person) });
      void queryClient.invalidateQueries({ queryKey: [...arenaKey(person), 'me'] });
    },
  });
}
