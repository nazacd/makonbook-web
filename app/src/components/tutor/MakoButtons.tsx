import { Shuffle } from 'lucide-react';
import { useState } from 'react';

import { useMe } from '@/api/queries';
import { useTutorStatus } from '@/api/tutor';
import { Panda } from '@/components/mascot/Panda';

import { MakoPanel, type TutorTarget } from './MakoPanel';
import { RemixCard } from './RemixCard';

// Where Mako is offered (spec 34): his face on a button, and the row under a
// reviewed question (Ask Mako, Remix). Only for enrolled students, and only
// when the server has him set up (GET /v1/me/tutor).

/** Whether Mako is here for the reader. */
export function useMakoHere(): boolean {
  const me = useMe().data;
  const student = me?.kind === 'student' && me.status !== 'registered';
  const status = useTutorStatus(student);
  return student && !!status.data?.available;
}

/** The test screen's tool for Mako, beside Calculator and Highlight. */
export function MakoTool({ on, onClick }: { on: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      aria-label="Ask Mako, your tutor"
      className={`flex h-14 min-w-11 flex-col items-center justify-center gap-0.5 rounded-chip px-2 sm:min-w-16 ${on ? 'bg-paper text-accent shadow-sm' : 'text-ink active:bg-paper'}`}>
      <span className="relative size-[22px] overflow-hidden rounded-full bg-accent-tint">
        <Panda className="absolute left-1/2 top-px w-[23px] -translate-x-1/2" gaze={false} label="" initial="happy" />
      </span>
      <span className="t-caption hidden whitespace-nowrap font-medium sm:block">Mako</span>
    </button>
  );
}

/** Ask Mako and Remix under a reviewed question, with the panel and the remix they open. */
export function MakoRow({ target, remix = true }: { target: TutorTarget; remix?: boolean }) {
  const here = useMakoHere();
  const [asking, setAsking] = useState(false);
  const [remixing, setRemixing] = useState(false);
  if (!here) return null;
  return (
    <>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" onClick={() => setAsking(true)} className="t-footnote flex h-9 items-center gap-1.5 rounded-full border border-line-strong bg-surface pl-1.5 pr-3.5 font-semibold text-ink hover:border-accent hover:text-accent">
          <span className="relative size-6 overflow-hidden rounded-full bg-accent-tint">
            <Panda className="absolute left-1/2 top-px w-[25px] -translate-x-1/2" gaze={false} label="" initial="happy" />
          </span>
          Ask Mako
        </button>
        {remix && (
          <button type="button" onClick={() => setRemixing(true)} className="t-footnote flex h-9 items-center gap-1.5 rounded-full border border-line-strong bg-surface px-3.5 font-semibold text-ink hover:border-accent hover:text-accent">
            <Shuffle size={14} aria-hidden="true" /> Remix it
          </button>
        )}
      </div>
      {asking && (
        <MakoPanel
          target={target}
          onClose={() => setAsking(false)}
          onRemix={
            remix
              ? () => {
                  setAsking(false);
                  setRemixing(true);
                }
              : undefined
          }
        />
      )}
      {remixing && <RemixCard questionId={target.questionId} assessmentId={target.assessmentId} onClose={() => setRemixing(false)} />}
    </>
  );
}
