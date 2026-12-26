import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { api, call, type Schemas } from './client';

// Support lessons (spec 36): extra help from a support teacher of the
// student's branch. HolliHop doesn't mark support teachers, so the office
// chooses them in the admin panel. A student asks one for a topic, with a
// note; the request joins a planned session of that topic when one has a
// seat, or waits until the teacher plans one. The API keeps every rule
// (the notice, the open limit, the weekly hours, clashes); the web shows what
// it says. Teachers the office made support teachers have `me.support`.

export type Subject = 'english' | 'math';
export type SupportTopic = Schemas['SupportTopic'];
export type SupportTeacherCard = Schemas['SupportTeacherCard'];
export type SupportRequest = Schemas['SupportRequest'];
export type SupportView = Schemas['SupportStudentView'];
export type SupportWindow = Schemas['SupportWindow'];
export type SupportPlanner = Schemas['SupportPlanner'];
export type SupportSession = Schemas['SupportSession'];
export type SupportSessionStudent = SupportSession['students'][number];
export type SupportWaiting = SupportPlanner['waiting'][number];
export type SupportOwnProfile = Schemas['SupportOwnProfile'];

export const SUBJECT_LABEL: Record<Subject, string> = { english: 'Reading and Writing', math: 'Math' };
export const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
export const WEEKDAYS_SHORT = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

/** "Math", "Reading and Writing", or both, for a teacher (empty: both). */
export const subjectsOf = (s: Subject[]): Subject[] => (s.length === 0 ? ['math', 'english'] : s);

// Students -------------------------------------------------------------------

const mineKey = ['support', 'mine'] as const;

export function useSupport(enabled = true) {
  return useQuery({ queryKey: mineKey, enabled, queryFn: () => call(api.GET('/v1/me/support')) });
}

/** Writes a changed request into the page's query; the teachers' seats are read again. */
function useRequestWrite<T>(write: (input: T) => Promise<SupportRequest>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: write,
    onSuccess: (r) => {
      queryClient.setQueryData<SupportView>(mineKey, (v) => (v ? { ...v, requests: [r, ...v.requests.filter((x) => x.id !== r.id)] } : v));
      void queryClient.invalidateQueries({ queryKey: mineKey });
    },
  });
}

export function useAskSupport() {
  return useRequestWrite((body: { teacher_id: number; topic_id: number; note: string }) => call(api.POST('/v1/me/support/requests', { body })));
}

export function useCancelSupportRequest() {
  return useRequestWrite(({ id, reason }: { id: string; reason: string }) => call(api.POST('/v1/me/support/requests/{id}/cancel', { params: { path: { id } }, body: { reason } })));
}

export function useRateSupport() {
  return useRequestWrite(({ id, rating, feedback }: { id: string; rating: number; feedback: string }) =>
    call(api.POST('/v1/me/support/requests/{id}/rating', { params: { path: { id } }, body: { rating, feedback } })),
  );
}

// Support teachers -----------------------------------------------------------

/** What teachers booked in a lesson; none from an API without bookings. */
export const bookingsOf = (s: SupportSession) => (s.bookings as SupportSession['bookings'] | undefined) ?? [];
/** Something changed under a teacher's booking in it: it wants another time. A student who only may have a lesson then doesn't count. */
export const needsTime = (s: SupportSession) => s.status === 'scheduled' && bookingsOf(s).some((b) => b.problem?.sure);

const plannerKey = ['support', 'planner'] as const;

export function usePlanner(enabled = true) {
  return useQuery({ queryKey: plannerKey, enabled, queryFn: () => call(api.GET('/v1/teacher/support')) });
}

function usePlannerWrite<T>(write: (input: T) => Promise<SupportPlanner>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: write,
    onSuccess: (p) => queryClient.setQueryData(plannerKey, p),
  });
}

export function useSaveSupportProfile() {
  return usePlannerWrite((body: SupportOwnProfile) => call(api.PUT('/v1/teacher/support/profile', { body })));
}

export function useSaveSupportHours() {
  return usePlannerWrite((hours: SupportWindow[]) => call(api.PUT('/v1/teacher/support/hours', { body: { hours } })));
}

export type PlanInput = { topic_id: number; starts_at: string; minutes: number; capacity: number; room: string; meeting_link: string; note: string; open: boolean };

/** Plans a session: the waiting requests of its topic join it. Answers how many joined and how many were busy then. */
export function usePlanSession() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: PlanInput) => call(api.POST('/v1/teacher/support/sessions', { body })),
    onSuccess: (r) => queryClient.setQueryData(plannerKey, r.planner),
  });
}

export type SessionChange = { capacity: number; room: string; meeting_link: string; note: string; open: boolean };

export function useChangeSession() {
  return usePlannerWrite(({ id, ...body }: SessionChange & { id: string }) => call(api.PUT('/v1/teacher/support/sessions/{id}', { params: { path: { id } }, body })));
}

export function useCloseSession() {
  return usePlannerWrite((id: string) => call(api.POST('/v1/teacher/support/sessions/{id}/done', { params: { path: { id } } })));
}

export function useCancelSession() {
  return usePlannerWrite(({ id, reason }: { id: string; reason: string }) => call(api.POST('/v1/teacher/support/sessions/{id}/cancel', { params: { path: { id } }, body: { reason } })));
}

/** Turns down a waiting request, or takes a student out of a planned session. */
export function useTurnDown() {
  return usePlannerWrite(({ id, reason }: { id: string; reason: string }) => call(api.POST('/v1/teacher/support/requests/{id}/cancel', { params: { path: { id } }, body: { reason } })));
}

export function useSetMissed() {
  return usePlannerWrite(({ id, missed }: { id: string; missed: boolean }) => call(api.PUT('/v1/teacher/support/requests/{id}/missed', { params: { path: { id } }, body: { missed } })));
}
