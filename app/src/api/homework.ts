import { useQuery } from '@tanstack/react-query';

import { api, call } from './client';
import type { components } from './schema';

// The homework checks (makonbook-api docs/platform-spec.md, section 43): on
// a lesson day a support teacher marks each student's homework done or not
// done, in the phone app. Here the marks are only read: a student's own, and
// a group's for its teachers. An API without them yet answers 404, and the
// app shows nothing.

type Schemas = components['schemas'];

export type MyHomeworkMark = Schemas['HomeworkMyMark'];
type Check = Schemas['HomeworkGroupCheck'];
/**
 * A student in a group's check. `attendance` is what the lesson's attendance
 * says; the API gives it to the support teacher only for now, so it is
 * optional here and shows once the group's teachers get it too.
 */
export type CheckStudent = Check['students'][number] & { attendance?: Schemas['HomeworkCard']['attendance'] };
/** A group's check with its students' marks. */
export type GroupCheck = Omit<Check, 'students'> & { students: CheckStudent[] };

/** The student's homework marks of the last 60 days, newest first. */
export function useMyHomeworkChecks(enabled = true) {
  return useQuery({
    queryKey: ['homework-checks', 'me'],
    enabled,
    retry: false,
    staleTime: 60_000,
    queryFn: async () => (await call(api.GET('/v1/me/homework-checks'))).marks,
  });
}

/** A group's homework checks of the last 60 days, newest first, for its teachers. */
export function useGroupHomeworkChecks(groupId: number) {
  return useQuery({
    queryKey: ['homework-checks', 'group', groupId],
    retry: false,
    staleTime: 60_000,
    queryFn: async (): Promise<GroupCheck[]> => (await call(api.GET('/v1/teacher/groups/{id}/homework-checks', { params: { path: { id: groupId } } }))).checks,
  });
}

/** Whether the API has the homework checks (a support teacher's own list answers): the phone app has the marking then. */
export function useHomeworkMarking() {
  return useQuery({
    queryKey: ['homework-checks', 'marking'],
    retry: false,
    staleTime: 10 * 60_000,
    queryFn: async () => (await call(api.GET('/v1/teacher/homework-checks'))).checks.length,
  }).isSuccess;
}
