import { useMutation, useQueryClient, type QueryClient } from '@tanstack/react-query';

import { useAppConfig } from './accounts';
import { api, ApiError, call } from './client';
import { meKey, useMe } from './queries';
import type { Profile } from './types';

// A person may say that their text must not go to the AI company behind Mako
// and the check of chats and names. The phone app asks; the web never asks by
// itself, but does what they said: after "no" Mako is off (with a way to
// switch him on), homework goes on without him and chats can be read, not
// written. The answer is the account's, in the profile. An older server
// sends none of it: everything is as before.

/** true, false, null (not asked yet), or undefined: this server doesn't have the question. */
export const aiAnswer = (me: Profile | undefined): boolean | null | undefined => me?.ai_permission?.allowed;
export const useAiAnswer = () => aiAnswer(useMe().data);

/** Names that wait for a person to look at them, because no AI may: until then the old ones show. */
export const namesWaiting = (me: Profile | undefined) => me?.names_waiting ?? { username: null, first_name: null, last_name: null };

/** Saves the answer; it can be changed at any time. What depends on it (Mako, homework mistakes, a teacher's PDFs) is read again. */
export function useAnswerAi() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (allowed: boolean) => call(api.PUT('/v1/me/ai-permission', { body: { allowed } })),
    onSuccess: (me) => {
      queryClient.setQueryData(meKey, me);
      for (const queryKey of [['tutor'], ['foundation'], ['homework-sets']]) void queryClient.invalidateQueries({ queryKey });
    },
  });
}

/** Refused because the person said no meanwhile (on their phone): the page learns it from the profile. */
export function noteAiRefusal(queryClient: QueryClient, error: unknown) {
  if (!(error instanceof ApiError) || error.code !== 'ai_not_allowed') return;
  void queryClient.invalidateQueries({ queryKey: meKey });
  void queryClient.invalidateQueries({ queryKey: ['foundation'] });
}

// --- The Arena's chat rules ---

/** The same number and words as the phone app's: raise it when their words change so that people must read them again. */
export const CHAT_RULES_VERSION = 1;
/** False while the rules still have to be read; true from a server that doesn't ask. */
export const rulesAccepted = (me: Profile | undefined) => {
  const rules = me?.chat_rules;
  return !rules || (rules.version ?? 0) >= CHAT_RULES_VERSION;
};
export const hasRules = (me: Profile | undefined) => !!me?.chat_rules;

export function useAcceptRules() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => call(api.PUT('/v1/me/chat-rules', { body: { version: CHAT_RULES_VERSION } })),
    onSuccess: (me) => queryClient.setQueryData(meKey, me),
  });
}

/** The privacy policy's page and the school's address, when the server names them. */
export function useSchoolLinks(): { privacy_url?: string; contact_email?: string } {
  return useAppConfig().data ?? {};
}

// --- Reporting what Mako wrote ---

/** One thing Mako wrote: a message, the explanation of a homework mistake, a hint, or a question he made. */
export type MakoAnswer = { message_id: number } | { thread_id: string } | { question_id: string; hint: number } | { remix_id: string };
export type ReportReason = 'wrong' | 'unclear' | 'offensive' | 'other';

export function useReportAnswer() {
  return useMutation({ mutationFn: ({ answer, reason, note }: { answer: MakoAnswer; reason: ReportReason; note: string }) => call(api.POST('/v1/me/tutor/reports', { body: { ...answer, reason, note } })) });
}
