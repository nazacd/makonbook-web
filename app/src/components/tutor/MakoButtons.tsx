import { Shuffle } from 'lucide-react';
import { useState } from 'react';

import { useAiAnswer } from '@/api/consent';
import { useMe } from '@/api/queries';
import { useTutorStatus } from '@/api/tutor';
import { MakoOff } from '@/components/consent/AiPermission';
import { Panda } from '@/components/mascot/Panda';

import { MakoPanel, type TutorTarget } from './MakoPanel';
import { RemixInline, RemixPicker, useRemix } from './Remix';

// Where Mako is offered outside the test screen (spec 34): the row under a
// reviewed question (Ask Mako, Remix it), with the panel and the remix it
// opens in place under the question. Only for enrolled students, and only
// when the server has him set up (GET /v1/me/tutor). The test screen has his
// buttons in its footer.

const useEnrolled = () => {
  const me = useMe().data;
  return me?.kind === 'student' && me.status !== 'registered';
};

/** Whether Mako is here for the reader. */
export function useMakoHere(): boolean {
  const student = useEnrolled();
  const no = useAiAnswer() === false;
  const status = useTutorStatus(student);
  return student && !no && !!status.data?.available;
}

/** Whether he is off by the reader's own choice (not to send their text to an AI), so that they can switch him on. */
export function useMakoOff(): boolean {
  const student = useEnrolled();
  return useAiAnswer() === false && student;
}

/** Ask Mako and Remix under a reviewed question, with the panel and the remix they open. */
export function MakoRow({ target, remix = true }: { target: TutorTarget; remix?: boolean }) {
  const here = useMakoHere();
  const off = useMakoOff();
  const [asking, setAsking] = useState(false);
  const [picking, setPicking] = useState(false);
  const ctl = useRemix(target.questionId, target.assessmentId);
  // A remix that is open already stays: only new text needs the AI.
  if (!here) return off ? <><MakoOff small /><RemixInline ctl={ctl} /></> : null;
  const making = ctl.state.status === 'making';
  const r = ctl.remix;
  return (
    <>
      {ctl.state.status === 'idle' && (
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" onClick={() => setAsking(true)} className="t-footnote flex h-9 items-center gap-1.5 rounded-full bg-primary pl-1.5 pr-3.5 font-semibold text-on-primary hover:bg-primary-hover">
            <span className="relative size-6 overflow-hidden rounded-full bg-accent-tint">
              <Panda className="absolute left-1/2 top-px w-[25px] -translate-x-1/2" gaze={false} label="" initial="happy" />
            </span>
            Ask Mako
          </button>
          {remix && (
            <span className="relative">
              <button type="button" onClick={() => setPicking((v) => !v)} disabled={making} aria-expanded={picking} className="t-footnote flex h-9 items-center gap-1.5 rounded-full bg-accent-tint px-3.5 font-semibold text-accent hover:bg-accent/15">
                <Shuffle size={14} aria-hidden="true" /> Remix it
              </button>
              {picking && (
                <RemixPicker
                  className="bottom-[calc(100%+10px)] left-0"
                  onClose={() => setPicking(false)}
                  onGenerate={(level) => {
                    setPicking(false);
                    void ctl.start(level);
                  }}
                />
              )}
            </span>
          )}
        </div>
      )}
      <RemixInline ctl={ctl} onAsk={() => setAsking(true)} />
      {asking && (
        <MakoPanel
          key={r ? `${r.id}-${r.answered ? 'done' : 'open'}` : target.questionId}
          target={r ? { questionId: r.question_id, remixId: r.id, remixAnswered: !!r.answered } : target}
          onClose={() => setAsking(false)}
          onRemix={
            remix && !r
              ? () => {
                  setAsking(false);
                  setPicking(true);
                }
              : undefined
          }
        />
      )}
    </>
  );
}
