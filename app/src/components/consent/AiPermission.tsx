import { useState } from 'react';
import { createPortal } from 'react-dom';

import { aiAnswer, useAnswerAi, useSchoolLinks } from '@/api/consent';
import { describeError } from '@/api/errors';
import { useHomeworkHome } from '@/api/homeworkSets';
import { useMe } from '@/api/queries';
import { Panda } from '@/components/mascot/Panda';
import { Notice } from '@/components/Notice';
import { Action, Modal } from '@/components/ui';

import { AI_INTRO, AI_NO, AI_NOT_SENT, AI_TITLE, AI_YES, aiIfNo, aiSends, answerWord } from './words';

/** Whether the person's text may go to the AI: what is sent, to whom, and what "no" means. Opened only by a press; closing it changes nothing. */
export function AiPermissionDialog({ onClose }: { onClose: () => void }) {
  const me = useMe().data;
  const save = useAnswerAi();
  const { privacy_url } = useSchoolLinks();
  const pdfs = !!useHomeworkHome({ enabled: me?.kind === 'teacher' && me.groups.length > 0 }).data;
  const now = aiAnswer(me);
  const choose = (allowed: boolean) => save.mutate(allowed, { onSuccess: onClose });
  // In the body: the Arena's pages and its tab bar stack above what is drawn inside them.
  return createPortal(
    <Modal
      title={AI_TITLE}
      onClose={onClose}
      width={520}
      footer={
        <>
          <Action variant="outline" onClick={() => choose(false)} disabled={save.isPending}>
            {AI_NO}
          </Action>
          <Action onClick={() => choose(true)} disabled={save.isPending}>
            {AI_YES}
          </Action>
        </>
      }>
      <div className="t-subhead flex flex-col gap-3 text-ink">
        <p>{AI_INTRO}</p>
        <ul className="flex list-disc flex-col gap-1.5 pl-5 marker:text-accent">
          {aiSends(me, pdfs).map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
        <p className="text-ink-2">{AI_NOT_SENT}</p>
        <p className="text-ink-2">{aiIfNo(me, pdfs)}</p>
        {now != null && <p className="font-semibold">Your choice now: {answerWord(now)}</p>}
        {privacy_url && (
          <a href={privacy_url} target="_blank" rel="noreferrer" className="self-start font-semibold text-accent hover:underline">
            Privacy policy
          </a>
        )}
        {save.isError && <Notice tone="error" message={describeError(save.error)} />}
      </div>
    </Modal>,
    document.body,
  );
}

/** Where Mako (or the reading of a PDF) would be, for someone who said no: that it is off, and the way to switch it on. `small` under a question in a list. */
export function MakoOff({ small = false, line = 'Mako is off, because you chose not to send your text to an AI.' }: { small?: boolean; line?: string }) {
  const [asking, setAsking] = useState(false);
  const button = (
    <button type="button" onClick={() => setAsking(true)} className="t-footnote shrink-0 font-semibold text-accent hover:underline">
      Switch on
    </button>
  );
  return (
    <>
      {small ? (
        <p className="t-footnote mt-3 flex items-center gap-2 text-ink-2">
          Mako is off. {button}
        </p>
      ) : (
        <div className="flex items-center gap-3 rounded-card border border-line bg-surface py-2 pl-3 pr-4">
          <span className="size-10 shrink-0">
            <Panda initial="sleepy" gaze={false} label="" />
          </span>
          <p className="t-footnote min-w-0 flex-1 text-ink-2">{line}</p>
          {button}
        </div>
      )}
      {asking && <AiPermissionDialog onClose={() => setAsking(false)} />}
    </>
  );
}

/** The choice as it stands, among the profile's settings. Nothing from a server that doesn't have it. */
export function AiSetting() {
  const now = aiAnswer(useMe().data);
  const [asking, setAsking] = useState(false);
  if (now === undefined) return null;
  return (
    <div className="mt-4 flex items-center justify-between gap-4 border-t border-line pt-4">
      <div className="min-w-0">
        <p className="t-headline text-ink">My text and AI</p>
        <p className="t-footnote text-ink-2">Whether your text may go to an AI: for Mako, and to check chats, names and reports. Now: {answerWord(now).toLowerCase()}.</p>
      </div>
      <button type="button" onClick={() => setAsking(true)} className="inline-flex h-9 shrink-0 items-center rounded-full border border-line-strong px-3.5 text-[13px] font-semibold text-ink hover:bg-surface-2" aria-label="My text and AI: change">
        Change
      </button>
      {asking && <AiPermissionDialog onClose={() => setAsking(false)} />}
    </div>
  );
}
