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
export type HomeworkMark = Schemas['HomeworkMark'];
/**
 * A group's check with its students' marks. Written out because the OpenAPI
 * file gives `students` two types at once (the summary's count and this list);
 * the API sends the list.
 */
export type GroupCheck = Omit<Schemas['HomeworkCheckSummary'], 'students'> & {
  students: { client_id: number; first_name: string; last_name: string; mark: HomeworkMark | null }[];
};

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
    queryFn: async () => (await call(api.GET('/v1/teacher/groups/{id}/homework-checks', { params: { path: { id: groupId } } }))).checks as unknown as GroupCheck[],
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
