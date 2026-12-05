import { useEffect } from 'react';
import { Navigate, useNavigate } from 'react-router';

import { FORMAT_LABEL, SUBJECT_LABEL, useLeaveQueue, useQueueStatus } from '@/api/arena';

import { ART, ArtMedia, Facts, pad2, SubjectIcon, useElapsed, useStreamState } from './parts';

// Waiting for an opponent (spec 32.5): the queue's state comes from the
// stream; once it found a match the shell goes to it.

export function Searching() {
  const status = useQueueStatus();
  const leave = useLeaveQueue();
  const navigate = useNavigate();
  const stream = useStreamState();
  const st = status.data;
  const elapsed = useElapsed(st?.since);
  useEffect(() => {
    if (st?.match_id) navigate(`/arena/duel/${st.match_id}`, { replace: true });
  }, [st?.match_id, navigate]);
  if (status.isPending) return <div className="min-h-dvh" />;
  if (!st?.searching && !st?.match_id) return <Navigate to="/arena" replace />;
  const input = st.input;
  const down = stream === 'down';
  return (
    <main className="relative isolate flex min-h-dvh flex-col items-center justify-center overflow-hidden px-6 text-center">
      {/* The lobby's pencils, faint and moving, behind the search. */}
      <ArtMedia art={ART.lobby} className="absolute inset-x-0 top-0 -z-10 h-[46vh] w-full opacity-40 [mask-image:linear-gradient(to_bottom,black_40%,transparent)]" position="center" />
      <div className="relative flex size-20 items-center justify-center">
        <span className="ar-ring absolute inset-0 rounded-full border border-a-brand" />
        <span className="ar-breathe flex size-20 items-center justify-center rounded-full border border-a-brand bg-a-surface text-a-brand shadow-[0_0_40px_var(--color-a-brand-glow)]">
          {input && <SubjectIcon subject={input.subject} size={28} />}
        </span>
      </div>
      <h1 className="mt-7 font-serif text-[30px] leading-9 tracking-[-0.01em] text-a-ink" aria-live="polite">
        {down ? 'Connection problem' : st.match_id ? 'Found one' : 'Finding an opponent'}
      </h1>
      {input && (
        <Facts
          className="mt-2 justify-center text-[12px] font-semibold uppercase tracking-[0.1em] text-a-soft"
          items={[`${SUBJECT_LABEL[input.subject]} ${FORMAT_LABEL[input.format]}`, input.ranked ? 'Ranked' : 'Casual', input.best_of === 3 && 'Best of 3']}
        />
      )}
      <p className="mt-5 font-mono text-[22px] font-medium tabular-nums text-a-ink" role="timer">
        {pad2(elapsed)}
      </p>
      <p className="mt-2 text-[12px] text-a-soft">
        {down ? 'Reconnecting… you keep your place for a little while.' : st.range === 0 ? 'Anyone now' : `Within ±${st.range} of your rating, widening as you wait`}
        {input?.bots && !down ? '. If nobody comes, a bot will.' : ''}
      </p>
      <button type="button" className="ar-btn mt-8 w-40" disabled={leave.isPending} onClick={() => leave.mutate(undefined, { onSettled: () => navigate('/arena', { replace: true }) })}>
        Cancel
      </button>
    </main>
  );
}
