import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { api, call, type Schemas } from './client';

// Mid-term and final exams (spec 35), on paper: the office sets them in the
// admin panel, and the examiners type and check the papers there (D59);
// publishing writes the results into the term grades (spec 30) and tells the
// students, who may ask once for a re-check. The API grades every paper and
// says what may be done when; this side is the students'.
// Not the assignments' "exams" (spec 23, at /exams): these live at /term-exams.

export type StudentExam = Schemas['StudentExam'];
export type ExamResult = Schemas['ExamResult'];
export type ExamRef = Schemas['ExamRef'];
export type Mark = 'right' | 'wrong' | 'skipped';

export const KIND_LABEL: Record<ExamRef['kind'], string> = { midterm: 'Mid-term exam', final: 'Final exam' };
export const SUBJECT_LABEL: Record<'english' | 'math', string> = { english: 'Reading and Writing', math: 'Math' };

/** "Math", "Math retake". */
export const sittingName = (s: { subject: 'english' | 'math'; retake: boolean }) => SUBJECT_LABEL[s.subject] + (s.retake ? ' retake' : '');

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
