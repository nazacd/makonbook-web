import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';

import { ApiError } from './client';
import { comingCall, type Crop, type GiveInput, type GiveResult, type HomeworkGroup, type HomeworkHome, type HomeworkSet, type Img, type QuestionPatch, type SetChanged, type SetCheck, type SetPreview, type SetQuestion, type SetQuestions, type UploadState } from './coming';

// Teachers' own homework (the API's `/v1/teacher/homework`): a PDF is read
// into a set of questions, the teacher checks them, and gives the set to
// their groups as ordinary homework, as often as they like. The same page
// says which groups have no homework since their last lesson. An older API
// answers 404 and a support teacher without groups 403: then none of it shows.

const BASE = '/v1/teacher/homework';
const key = ['homework-sets'] as const;
const setKey = (id: string) => [...key, 'set', id] as const;

/** The teacher's homework page; null where it isn't theirs or the API doesn't have it. */
export function useHomeworkHome({ group, set, enabled = true }: { group?: number | null; set?: string | null; enabled?: boolean } = {}) {
  return useQuery({
    queryKey: [...key, 'home', group ?? null, set ?? null],
    enabled,
    staleTime: 60_000,
    queryFn: async (): Promise<HomeworkHome | null> => {
      try {
        return await comingCall<HomeworkHome>('GET', BASE, { params: { query: { ...(group ? { group_id: group } : {}), ...(set ? { set_id: set } : {}) } } });
      } catch (e) {
        if (e instanceof ApiError && (e.status === 404 || e.status === 403)) return null;
        throw e;
      }
    },
  });
}

/** While a set is read the page asks again every few seconds. */
const READING_MS = 5_000;

export function useSets(q: string, archived: boolean, page: number) {
  return useQuery({
    queryKey: [...key, 'list', q, archived, page],
    placeholderData: (prev) => prev,
    refetchInterval: (query) => (query.state.data?.sets.some((s) => s.state === 'reading') ? READING_MS : false),
    queryFn: () => comingCall<{ sets: HomeworkSet[]; total: number }>('GET', `${BASE}/sets`, { params: { query: { ...(q ? { q } : {}), ...(archived ? { archived: 'true' } : {}), offset: page * SETS_PAGE, limit: SETS_PAGE } } }),
  });
}
export const SETS_PAGE = 20;

export function useSet(id: string) {
  return useQuery({
    queryKey: setKey(id),
    refetchInterval: (query) => (query.state.data?.state === 'reading' ? READING_MS : false),
    queryFn: () => comingCall<HomeworkSet>('GET', `${BASE}/sets/{id}`, { params: { path: { id } } }),
  });
}

/** All the questions, those left out too. The pictures' links end after some hours. */
export function useSetQuestions(id: string, enabled: boolean) {
  return useQuery({
    queryKey: [...setKey(id), 'questions'],
    enabled,
    staleTime: 60 * 60_000,
    queryFn: () => comingCall<SetQuestions>('GET', `${BASE}/sets/{id}/questions`, { params: { path: { id } } }),
  });
}

export function useSetPage(id: string, n: number, enabled = true) {
  return useQuery({
    queryKey: [...setKey(id), 'page', n],
    enabled: enabled && n > 0,
    staleTime: 60 * 60_000,
    queryFn: () => comingCall<{ page: number; pages: number; image: Img | null }>('GET', `${BASE}/sets/{id}/pages/{n}`, { params: { path: { id, n } } }),
  });
}

export const setFile = (id: string) => comingCall<{ url: string }>('GET', `${BASE}/sets/{id}/file`, { params: { path: { id } } });

export const setPreview = (id: string) => comingCall<SetPreview>('GET', `${BASE}/sets/{id}/preview`, { params: { path: { id } } });

function putSet(qc: QueryClient, set: HomeworkSet) {
  qc.setQueryData(setKey(set.id), set);
  void qc.invalidateQueries({ queryKey: [...key, 'list'] });
  void qc.invalidateQueries({ queryKey: [...key, 'home'] });
}

export function useChangeSet(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { title?: string; archived?: boolean }) => comingCall<HomeworkSet>('PATCH', `${BASE}/sets/{id}`, { params: { path: { id } }, body }),
    onSuccess: (s) => putSet(qc, s),
  });
}

export function useDeleteSet(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => comingCall<void>('DELETE', `${BASE}/sets/{id}`, { params: { path: { id } } }),
    onSuccess: () => {
      for (const k of ['list', 'home']) void qc.invalidateQueries({ queryKey: [...key, k] });
    },
  });
}

export function useRetrySet(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => comingCall<HomeworkSet>('POST', `${BASE}/sets/{id}/retry`, { params: { path: { id } } }),
    onSuccess: (s) => putSet(qc, s),
  });
}

/** Puts a changed question into the open set. The counts come from the questions, so they are right at once. */
function putQuestion(qc: QueryClient, id: string, question: SetQuestion, images: SetQuestions['images'], set?: HomeworkSet) {
  qc.setQueryData<SetQuestions>([...setKey(id), 'questions'], (d) => {
    if (!d) return d;
    const known = d.questions.some((q) => q.id === question.id);
    const questions = known ? d.questions.map((q) => (q.id === question.id ? question : q)) : [...d.questions, question].sort((a, b) => a.number - b.number);
    const counted = questions.filter((q) => q.state !== 'left_out');
    const to_check = counted.filter((q) => q.state === 'to_check').length;
    const next = set ?? { ...d.set, questions: counted.length, to_check, left_out: questions.length - counted.length, state: to_check > 0 || counted.length === 0 ? ('check' as const) : ('ready' as const) };
    qc.setQueryData(setKey(id), next);
    return { set: next, questions, images: { ...d.images, ...images } };
  });
  void qc.invalidateQueries({ queryKey: [...key, 'list'] });
  void qc.invalidateQueries({ queryKey: [...key, 'home'] });
}

export type CheckInput = { do: 'ok' | 'leave_out' | 'undo' } | { do: 'answer'; answer: string };

/** One tap on a question: right as it is, this answer, leave it out, or undo. */
export function useCheckQuestion(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ qid, ...body }: CheckInput & { qid: string }) => comingCall<SetCheck>('POST', `${BASE}/sets/{id}/questions/{qid}/check`, { params: { path: { id, qid } }, body }),
    onSuccess: (r) => r.checked && putQuestion(qc, id, r.checked, r.images),
  });
}

export function usePatchQuestion(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ qid, body }: { qid: string; body: QuestionPatch }) => comingCall<SetChanged>('PATCH', `${BASE}/sets/{id}/questions/{qid}`, { params: { path: { id, qid } }, body }),
    onSuccess: (r) => putQuestion(qc, id, r.question, r.images, r.set),
  });
}

export function useAddQuestion(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: QuestionPatch & { after: number }) => comingCall<SetChanged>('POST', `${BASE}/sets/{id}/questions`, { params: { path: { id } }, body }),
    // The numbers after it move on.
    onSuccess: () => qc.invalidateQueries({ queryKey: setKey(id) }),
  });
}

/** A picture: its bytes (PNG or JPEG), or cut out of a page of the PDF. Without a key a new one, at the end of the text. */
export function useQuestionPicture(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ qid, ...how }: { qid: string } & ({ picture: Blob; key: string | null } | { crop: Crop })) =>
      'crop' in how
        ? comingCall<SetChanged>('POST', `${BASE}/sets/{id}/questions/{qid}/figures/crop`, { params: { path: { id, qid } }, body: how.crop })
        : comingCall<SetChanged>('PUT', `${BASE}/sets/{id}/questions/{qid}/figures`, { params: { path: { id, qid }, query: how.key ? { key: how.key } : {} }, body: how.picture, bodySerializer: (b) => b as Blob, headers: { 'Content-Type': how.picture.type } }),
    onSuccess: (r) => putQuestion(qc, id, r.question, r.images, r.set),
  });
}

/** Gives a set, or a homework given before, to groups; each group answers on its own. The same `key` never gives twice. */
export function useGive() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: GiveInput) => comingCall<{ results: GiveResult[] }>('POST', `${BASE}/give`, { body }).then((r) => r.results),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: key });
      void qc.invalidateQueries({ queryKey: ['assignments', 'teacher'] });
    },
  });
}

/** What a group's lesson had in place of homework here; null takes it back. */
export function useAnswerLesson() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ group, day, answer }: { group: number; day: string; answer: 'paper' | 'skipped' | null }) => comingCall<HomeworkGroup>('PUT', `${BASE}/lessons/{group_id}/{day}`, { params: { path: { group_id: group, day } }, body: { answer } }),
    onSuccess: (g) => {
      qc.setQueriesData<HomeworkHome | null>({ queryKey: [...key, 'home'] }, (d) => d && { ...d, groups: d.groups.map((x) => (x.id === g.id ? g : x)) });
    },
  });
}

// --- The upload's three calls (lib/homework/upload.ts runs them) ---

export const startUpload = (body: { key: string; size: number; name: string; subject: 'math' | 'english'; title: string }) => comingCall<UploadState>('POST', `${BASE}/uploads`, { body });
export const sendPart = (uploadKey: string, n: number, part: Blob) =>
  comingCall<{ have: number[]; parts: number }>('PUT', `${BASE}/uploads/{key}/parts/{n}`, { params: { path: { key: uploadKey, n } }, body: part, bodySerializer: (b) => b as Blob, headers: { 'Content-Type': 'application/octet-stream' } });
export const finishUpload = (uploadKey: string, again: boolean) => comingCall<HomeworkSet>('POST', `${BASE}/uploads/{key}/finish`, { params: { path: { key: uploadKey } }, body: { again } });
export const setsChanged = (qc: QueryClient) => qc.invalidateQueries({ queryKey: key });
