import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { ApiError } from './client';
import { comingCall, type Booking, type BookingChange, type BookingOptions, type Bookings, type MoveTimes, type NewBooking } from './coming';
import { meKey } from './queries';
import type { SupportPlanner } from './support';
import type { Profile } from './types';

// A teacher books support lessons for their own students with the support
// teacher the office attached to them (spec 36). A booking stands at once:
// the free times come from the support teacher's hours, and the API says who
// can't come when. An API from before answers 404, and nothing of it shows.

const BASE = '/v1/teacher/support-bookings';
const key = ['support', 'bookings'] as const;

/** Whether a booking waits for its teacher: something changed, or somebody else cancelled it and there is still time. */
export const needsTeacher = (b: Booking) => (b.status === 'booked' && !!b.problem) || (b.status === 'cancelled' && b.can_change);

/** The teacher's bookings; null from an API without them. */
export function useBookings(enabled = true) {
  return useQuery({
    queryKey: key,
    enabled,
    staleTime: 30_000,
    queryFn: async (): Promise<Bookings | null> => {
      try {
        return await comingCall<Bookings>('GET', BASE);
      } catch (e) {
        if (e instanceof ApiError && (e.status === 404 || e.status === 403)) return null;
        throw e;
      }
    },
  });
}

/** One booking, for a link to one that isn't in the lists any more. */
export function useBooking(id: string, enabled: boolean) {
  return useQuery({ queryKey: [...key, id], enabled, retry: false, queryFn: () => comingCall<Booking>('GET', `${BASE}/{id}`, { params: { path: { id } } }) });
}

export type OptionsInput = { group?: number; students?: number[]; topic?: number | null; booking?: string };

/** Everything the sheet needs. Ticking a listed student needs no new call. */
export function useBookingOptions({ group, students = [], topic, booking }: OptionsInput) {
  return useQuery({
    queryKey: [...key, 'options', group ?? null, students.join(), topic ?? null, booking ?? null],
    // The times change under it: never an old answer when the sheet opens again.
    staleTime: 0,
    gcTime: 0,
    placeholderData: keepPreviousData,
    queryFn: () =>
      comingCall<BookingOptions>('GET', `${BASE}/options`, {
        params: { query: { ...(group ? { group_id: group } : {}), ...(students.length ? { students: students.join() } : {}), ...(topic ? { topic_id: topic } : {}), ...(booking ? { booking_id: booking } : {}) } },
      }),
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

export const useBook = () => useBookingWrite((body: NewBooking) => comingCall<Booking>('POST', BASE, { body }));
export const useChangeBooking = () => useBookingWrite(({ id, change }: { id: string; change: BookingChange }) => comingCall<Booking>('PUT', `${BASE}/{id}`, { params: { path: { id } }, body: change }));
export const useCancelBooking = () => useBookingWrite(({ id, reason }: { id: string; reason: string }) => comingCall<Booking>('POST', `${BASE}/{id}/cancel`, { params: { path: { id } }, body: { reason } }));

// The support teacher moves a whole lesson in one step ----------------------------

export function useMoveTimes(session: string) {
  return useQuery({ queryKey: ['support', 'move', session], staleTime: 0, gcTime: 0, queryFn: () => comingCall<MoveTimes>('GET', '/v1/teacher/support/sessions/{id}/slots', { params: { path: { id: session } } }) });
}

export function useMoveSession(session: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (starts_at: string) => comingCall<SupportPlanner>('POST', '/v1/teacher/support/sessions/{id}/move', { params: { path: { id: session } }, body: { starts_at } }),
    onSuccess: (p) => queryClient.setQueryData(['support', 'planner'], p),
    onError: () => void queryClient.invalidateQueries({ queryKey: ['support', 'move', session] }),
  });
}

// A teacher's Telegram username, which parents of their students see ---------------

export function useSetTelegramUsername() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (username: string | null) => comingCall<Profile>('PUT', '/v1/me/telegram-username', { body: { username } }),
    onSuccess: (me) => queryClient.setQueryData(meKey, me),
  });
}
