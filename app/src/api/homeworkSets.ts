import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';

import { api, ApiError, call, type Schemas } from './client';

// Teachers' own homework (the API's `/v1/teacher/homework`): a PDF is read
// into a set of questions, the teacher checks them, and gives the set to
// their groups as ordinary homework, as often as they like. The same page
// says which groups have no homework since their last lesson. An older API
// answers 404 and a support teacher without groups 403: then none of it shows.

export type HomeworkHome = Schemas['HomeworkHome'];
export type HomeworkGroup = Schemas['HomeworkGiveGroup'];
/** A PDF's questions, kept for the teacher. `check`: some wait for a look; `ready`: can be given. */
export type HomeworkSet = Schemas['HomeworkSet'];
export type SetQuestion = Schemas['HomeworkQuestion'];
export type Images = Schemas['ImageLinks'];
export type SetQuestions = { set: HomeworkSet; questions: SetQuestion[]; images: Images };
/** `marked_again`: finished work that changed with the answer. */
export type SetChanged = Schemas['HomeworkQuestionChanged'];
export type QuestionPatch = Schemas['HomeworkQuestionChange'];
export type GiveResult = Schemas['HomeworkGiveResult'];
export type Crop = { key: string | null; page: number; x0: number; y0: number; x1: number; y1: number };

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
        return await call(api.GET('/v1/teacher/homework', { params: { query: { ...(group ? { group_id: group } : {}), ...(set ? { set_id: set } : {}) } } }));
      } catch (e) {
        if (e instanceof ApiError && (e.status === 404 || e.status === 403)) return null;
        throw e;
      }
    },
  });
}

/** Bytes as they are, not JSON. */
const bytes = (b: unknown) => b as Blob;

/** While sets are read the page asks again every few seconds; held up (the AI is busy, the school has to look), once a minute. */
function askAgain(sets: HomeworkSet[]) {
  const reading = sets.filter((s) => s.state === 'reading');
  return reading.length === 0 ? false : reading.every((s) => s.progress?.waiting) ? 60_000 : 5_000;
}

export function useSets(q: string, archived: boolean, page: number) {
  return useQuery({
    queryKey: [...key, 'list', q, archived, page],
    placeholderData: (prev) => prev,
    refetchInterval: (query) => askAgain(query.state.data?.sets ?? []),
    queryFn: () => call(api.GET('/v1/teacher/homework/sets', { params: { query: { ...(q ? { q } : {}), ...(archived ? { archived: true } : {}), offset: page * SETS_PAGE, limit: SETS_PAGE } } })),
  });
}
export const SETS_PAGE = 20;

export function useSet(id: string) {
  return useQuery({
    queryKey: setKey(id),
    refetchInterval: (query) => askAgain(query.state.data ? [query.state.data] : []),
    queryFn: () => call(api.GET('/v1/teacher/homework/sets/{id}', { params: { path: { id } } })),
  });
}

/** All the questions, those left out too. The pictures' links end after some hours. */
export function useSetQuestions(id: string, enabled: boolean) {
  return useQuery({
    queryKey: [...setKey(id), 'questions'],
    enabled,
    staleTime: 60 * 60_000,
    queryFn: () => call(api.GET('/v1/teacher/homework/sets/{id}/questions', { params: { path: { id } } })),
  });
}

export function useSetPage(id: string, n: number, enabled = true) {
  return useQuery({
    queryKey: [...setKey(id), 'page', n],
    enabled: enabled && n > 0,
    staleTime: 60 * 60_000,
    queryFn: () => call(api.GET('/v1/teacher/homework/sets/{id}/pages/{n}', { params: { path: { id, n } } })),
  });
}

export const setFile = (id: string) => call(api.GET('/v1/teacher/homework/sets/{id}/file', { params: { path: { id } } }));

export const setPreview = (id: string) => call(api.GET('/v1/teacher/homework/sets/{id}/preview', { params: { path: { id } } }));

function putSet(qc: QueryClient, set: HomeworkSet) {
  qc.setQueryData(setKey(set.id), set);
  void qc.invalidateQueries({ queryKey: [...key, 'list'] });
  void qc.invalidateQueries({ queryKey: [...key, 'home'] });
}

export function useChangeSet(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { title?: string; archived?: boolean }) => call(api.PATCH('/v1/teacher/homework/sets/{id}', { params: { path: { id } }, body })),
    onSuccess: (s) => putSet(qc, s),
  });
}

export function useDeleteSet(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => call(api.DELETE('/v1/teacher/homework/sets/{id}', { params: { path: { id } } })),
    onSuccess: () => {
      for (const k of ['list', 'home']) void qc.invalidateQueries({ queryKey: [...key, k] });
    },
  });
}

export function useRetrySet(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => call(api.POST('/v1/teacher/homework/sets/{id}/retry', { params: { path: { id } } })),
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
    mutationFn: ({ qid, ...body }: CheckInput & { qid: string }) => call(api.POST('/v1/teacher/homework/sets/{id}/questions/{questionId}/check', { params: { path: { id, questionId: qid } }, body })),
    onSuccess: (r) => r.checked && putQuestion(qc, id, r.checked, r.images),
  });
}

export function usePatchQuestion(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ qid, body }: { qid: string; body: QuestionPatch }) => call(api.PATCH('/v1/teacher/homework/sets/{id}/questions/{questionId}', { params: { path: { id, questionId: qid } }, body })),
    onSuccess: (r) => putQuestion(qc, id, r.question, r.images, r.set),
  });
}

export function useAddQuestion(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: QuestionPatch & { after: number }) => call(api.POST('/v1/teacher/homework/sets/{id}/questions', { params: { path: { id } }, body })),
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
        ? call(api.POST('/v1/teacher/homework/sets/{id}/questions/{questionId}/figures/crop', { params: { path: { id, questionId: qid } }, body: how.crop }))
        : call(api.PUT('/v1/teacher/homework/sets/{id}/questions/{questionId}/figures', { params: { path: { id, questionId: qid }, query: how.key ? { key: how.key } : {} }, body: how.picture as unknown as string, bodySerializer: bytes, headers: { 'Content-Type': how.picture.type } })),
    onSuccess: (r) => putQuestion(qc, id, r.question, r.images, r.set),
  });
}

/** Gives a set, or a homework given before, to groups; each group answers on its own. The same `key` never gives twice. */
export function useGive() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: Schemas['HomeworkGive']) => call(api.POST('/v1/teacher/homework/give', { body })).then((r) => r.results),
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
    mutationFn: ({ group, day, answer }: { group: number; day: string; answer: 'paper' | 'skipped' | null }) => call(api.PUT('/v1/teacher/homework/lessons/{groupId}/{day}', { params: { path: { groupId: group, day } }, body: { answer } })),
    onSuccess: (g) => {
      qc.setQueriesData<HomeworkHome | null>({ queryKey: [...key, 'home'] }, (d) => d && { ...d, groups: d.groups.map((x) => (x.id === g.id ? g : x)) });
    },
  });
}

// --- The upload's three calls (lib/homework/upload.ts runs them) ---

export const startUpload = (body: Schemas['HomeworkUploadInput']) => call(api.POST('/v1/teacher/homework/uploads', { body }));
export const sendPart = (uploadKey: string, n: number, part: Blob) =>
  call(api.PUT('/v1/teacher/homework/uploads/{key}/parts/{n}', { params: { path: { key: uploadKey, n } }, body: part as unknown as string, bodySerializer: bytes, headers: { 'Content-Type': 'application/octet-stream' } }));
export const finishUpload = (uploadKey: string, again: boolean) => call(api.POST('/v1/teacher/homework/uploads/{key}/finish', { params: { path: { key: uploadKey } }, body: { again } }));
export const setsChanged = (qc: QueryClient) => qc.invalidateQueries({ queryKey: key });
