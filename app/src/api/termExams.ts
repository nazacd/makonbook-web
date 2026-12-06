import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { api, call, type Schemas } from './client';

// Mid-term and final exams (spec 35), on paper: the office sets them in the
// admin panel; after a sitting its groups' teachers type each paper's
// answers into the sheet here and check them; publishing writes the results
// into the term grades (spec 30) and tells the students, who may ask once for
// a re-check. The API grades every paper (the sheet's colours here are only
// a preview from the key it sends) and says what may be done when.
// Not the assignments' "exams" (spec 23, at /exams): these live at /term-exams.

export type StudentExam = Schemas['StudentExam'];
export type ExamResult = Schemas['ExamResult'];
export type ExamRef = Schemas['ExamRef'];
export type TeacherExamSession = Schemas['TeacherExamSession'];
export type ExamSheet = Schemas['ExamSheet'];
export type SheetSeat = ExamSheet['seats'][number];
export type ExamKeyItem = Schemas['ExamKeyItem'];
export type SeatStatus = Schemas['ExamSeatStatus'];
export type ExamChange = ExamSheet['changes'][number];
export type TeacherExamAppeal = Schemas['TeacherExamAppeal'];
export type Mark = 'right' | 'wrong' | 'skipped';

export const KIND_LABEL: Record<ExamRef['kind'], string> = { midterm: 'Mid-term exam', final: 'Final exam' };
export const SUBJECT_LABEL: Record<'english' | 'math', string> = { english: 'Reading and Writing', math: 'Math' };

/** "Math", "Math retake". */
export const sittingName = (s: { subject: 'english' | 'math'; retake: boolean }) => SUBJECT_LABEL[s.subject] + (s.retake ? ' retake' : '');

/** The paper statuses as a teacher reads them. */
export const STATUS_LABEL: Record<SeatStatus, string> = { pending: 'Not checked', checked: 'Checked', absent: 'Absent', late: 'Late', annulled: 'Annulled' };

// Students -------------------------------------------------------------------

const mine = ['term-exams', 'mine'] as const;

export function useMyExams(enabled = true) {
  return useQuery({ queryKey: mine, enabled, queryFn: async () => (await call(api.GET('/v1/me/exams'))).exams });
}

export function useMyExam(seat: number) {
  return useQuery({ queryKey: [...mine, seat], enabled: seat > 0, queryFn: () => call(api.GET('/v1/me/exams/{id}', { params: { path: { id: seat } } })) });
}

/** Asks for a re-check of a published paper (once, within the days the API allows). */
export function useAskRecheck(seat: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (reason: string) => call(api.POST('/v1/me/exams/{id}/appeal', { params: { path: { id: seat } }, body: { reason } })),
    onSuccess: (exam) => {
      queryClient.setQueryData([...mine, seat], exam);
      void queryClient.invalidateQueries({ queryKey: mine, exact: true });
    },
  });
}

// Teachers -------------------------------------------------------------------

const sessionsKey = ['term-exams', 'sessions'] as const;
const sheetKey = (id: string) => ['term-exams', 'sheet', id] as const;
const appealsKey = ['term-exams', 'appeals'] as const;

export function useExamSessions(enabled = true) {
  return useQuery({ queryKey: sessionsKey, enabled, queryFn: async () => (await call(api.GET('/v1/teacher/exam-sessions'))).sessions });
}

export function useExamSheet(id: string) {
  return useQuery({ queryKey: sheetKey(id), queryFn: () => call(api.GET('/v1/teacher/exam-sessions/{id}', { params: { path: { id } } })) });
}

export type SeatInput = { id: number; answers: Record<string, string>; status: SeatStatus; reason: string };

function useSheetWrite<T>(id: string, write: (input: T) => Promise<ExamSheet>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: write,
    onSuccess: (sheet) => {
      queryClient.setQueryData(sheetKey(id), sheet);
      void queryClient.invalidateQueries({ queryKey: sessionsKey });
    },
  });
}

/** Saves the papers typed: their answers and statuses. The answer is the sheet as it is now. */
export function useSaveSheet(id: string) {
  return useSheetWrite(id, (seats: SeatInput[]) => call(api.PUT('/v1/teacher/exam-sessions/{id}/seats', { params: { path: { id } }, body: { seats } })));
}

/** Marks every typed paper that isn't checked yet as checked. */
export function useCheckTyped(id: string) {
  return useSheetWrite(id, () => call(api.POST('/v1/teacher/exam-sessions/{id}/checked', { params: { path: { id } } })));
}

export type CorrectionInput = { seat: number; answers: Record<string, string>; status: Exclude<SeatStatus, 'pending'>; reason: string };

/** Corrects a published paper, with a reason: the term grade follows, and an open re-check is answered. */
export function useCorrectPaper(id: string) {
  const queryClient = useQueryClient();
  return useSheetWrite(id, async ({ seat, ...body }: CorrectionInput) => {
    const sheet = await call(api.POST('/v1/teacher/exam-seats/{id}/correction', { params: { path: { id: seat } }, body }));
    void queryClient.invalidateQueries({ queryKey: appealsKey });
    return sheet;
  });
}

export function useExamAppeals(enabled = true) {
  return useQuery({ queryKey: appealsKey, enabled, queryFn: async () => (await call(api.GET('/v1/teacher/exam-appeals'))).appeals });
}

/** Answers a re-check by keeping the result as it is, with why. */
export function useKeepResult() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, response }: { id: number; response: string }) => call(api.POST('/v1/teacher/exam-appeals/{id}/keep', { params: { path: { id } }, body: { response } })),
    onSuccess: (r) => queryClient.setQueryData(appealsKey, r.appeals),
  });
}
