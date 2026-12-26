import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { api, ApiError, call, type Schemas } from './client';
import type { paths } from './schema';

// A teacher books support lessons for their own students with the support
// teacher the office attached to them (spec 36.7). A booking stands at once:
// the free times come from the support teacher's hours, and the API says who
// can't come when. An API from before answers 404, and nothing of it shows.

export type Booking = Schemas['SupportBooking'];
/** Something changed after the booking; the lesson stands until somebody moves or cancels it. Not `sure`: a student may have a lesson then. */
export type BookingProblem = Schemas['SupportProblem'];
/** A free time of the support teacher. `busy`: every listed student who can't then; `maybe`: who may have a lesson. */
export type BookingSlot = Schemas['SupportFreeSlot'];
export type BookingStudent = Schemas['SupportBookStudent'];
export type JoinLesson = Schemas['SupportBookOptions']['join'][number];
type Bookings = paths['/v1/teacher/support-bookings']['get']['responses'][200]['content']['application/json'];
type NewBooking = NonNullable<paths['/v1/teacher/support-bookings']['post']['requestBody']>['content']['application/json'];
export type BookingChange = NonNullable<paths['/v1/teacher/support-bookings/{id}']['put']['requestBody']>['content']['application/json'];

const key = ['support', 'bookings'] as const;
export const PAST_PAGE = 20;

/**
 * Whether a booking waits for its teacher: something changed, or somebody else cancelled it and there is still time.
 * A student who only may have a lesson then is said on the booking, but nothing has to happen.
 */
export const needsTeacher = (b: Booking) => (b.status === 'booked' && !!b.problem?.sure) || (b.status === 'cancelled' && b.can_change);

const read = (offset: number) => call(api.GET('/v1/teacher/support-bookings', { params: { query: { offset, limit: PAST_PAGE } } }));

/** The teacher's bookings, with the latest past ones; null from an API without them. */
export function useBookings(enabled = true) {
  return useQuery({
    queryKey: key,
    enabled,
    staleTime: 30_000,
    queryFn: async (): Promise<Bookings | null> => {
      try {
        return await read(0);
      } catch (e) {
        if (e instanceof ApiError && (e.status === 404 || e.status === 403)) return null;
        throw e;
      }
    },
  });
}

/** Older past ones; page 0 is in `useBookings`. */
export function useOlderBookings(page: number) {
  return useQuery({ queryKey: [...key, 'past', page], enabled: page > 0, placeholderData: keepPreviousData, queryFn: () => read(page * PAST_PAGE) });
}

/** One booking, for a link to one that isn't on the page. */
export function useBooking(id: string, enabled: boolean) {
  return useQuery({ queryKey: [...key, id], enabled, retry: false, queryFn: () => call(api.GET('/v1/teacher/support-bookings/{id}', { params: { path: { id } } })) });
}

/** `topic`: the times are for its length; `ownWords`: for the hour a topic in the teacher's own words takes. */
export type OptionsInput = { group?: number; students?: number[]; topic?: number | null; ownWords?: boolean; booking?: string };

/** Everything the sheet needs. Ticking a listed student needs no new call. */
export function useBookingOptions({ group, students = [], topic, ownWords = false, booking }: OptionsInput) {
  return useQuery({
    queryKey: [...key, 'options', group ?? null, students.join(), topic ?? null, ownWords, booking ?? null],
    // The times change under it: never an old answer when the sheet opens again.
    staleTime: 0,
    gcTime: 0,
    placeholderData: keepPreviousData,
    queryFn: () =>
      call(
        api.GET('/v1/teacher/support-bookings/options', {
          params: { query: { ...(group ? { group_id: group } : {}), ...(students.length ? { students: students.join() } : {}), ...(topic ? { topic_id: topic } : {}), ...(ownWords ? { own_words: true } : {}), ...(booking ? { booking_id: booking } : {}) } },
        }),
      ),
  });
}

function useBookingWrite<T>(write: (input: T) => Promise<Booking>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: write,
    // Also after a refusal: the times or the booking aren't what the page shows.
    onSettled: () => void queryClient.invalidateQueries({ queryKey: key }),
  });
}

export const useBook = () => useBookingWrite((body: NewBooking) => call(api.POST('/v1/teacher/support-bookings', { body })));
export const useChangeBooking = () => useBookingWrite(({ id, change }: { id: string; change: BookingChange }) => call(api.PUT('/v1/teacher/support-bookings/{id}', { params: { path: { id } }, body: change })));
export const useCancelBooking = () => useBookingWrite(({ id, reason }: { id: string; reason: string }) => call(api.POST('/v1/teacher/support-bookings/{id}/cancel', { params: { path: { id } }, body: { reason } })));

// The support teacher moves a whole lesson in one step ----------------------------

export function useMoveTimes(session: string) {
  return useQuery({ queryKey: ['support', 'move', session], staleTime: 0, gcTime: 0, queryFn: () => call(api.GET('/v1/teacher/support/sessions/{id}/slots', { params: { path: { id: session } } })) });
}

export function useMoveSession(session: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (starts_at: string) => call(api.POST('/v1/teacher/support/sessions/{id}/move', { params: { path: { id: session } }, body: { starts_at } })),
    onSuccess: (p) => queryClient.setQueryData(['support', 'planner'], p),
    onError: () => void queryClient.invalidateQueries({ queryKey: ['support', 'move', session] }),
  });
}
