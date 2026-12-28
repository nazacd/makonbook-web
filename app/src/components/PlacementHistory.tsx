import { useEffect } from 'react';
import { usePlacement, returnKey } from '@/api/placement';
import { LEVEL_LABEL } from '@/api/roadmaps';
import { Rich } from './lesson/Math';
import { Prompt } from '@/screens/PlacementRun';

export function PlacementHistory() {
  const history = usePlacement();
  useEffect(() => {
    sessionStorage.removeItem(returnKey);
  }, []);
  if (history.isError)
    return (
      <button className="my-3 underline" onClick={() => void history.refetch()}>
        Retry loading Level Checks
      </button>
    );
  if (!history.data?.length) return null;
  return (
    <section className="my-4 max-h-[50dvh] overflow-y-auto rounded-card border border-line bg-surface p-4">
      <h2 className="mb-2 text-lg font-bold">Level Checks</h2>
      {history.data.map((a) => (
        <details key={a.id} className="border-t border-line py-3">
          <summary className="cursor-pointer font-bold">
            <span className="capitalize">
              {a.online ? 'Online ' : ''}
              {a.subject}
            </span>{' '}
            · {a.score === null ? 'Below 500' : a.score + '/800'} · {LEVEL_LABEL[a.level]} · {new Date(a.finished).toLocaleDateString()} ·{' '}
            {a.missed.length} to review
          </summary>
          {a.missed.map((q) => (
            <details key={q.id} className="mt-3 rounded-xl bg-surface-2 p-4">
              <summary className="cursor-pointer">
                Question {q.id} · Your answer: {a.answers?.[q.id] || 'Skipped'}
              </summary>
              <div className="mt-4">
                <Prompt q={q} />
              </div>
              {Object.entries(q.options ?? {}).map(([letter, value]) => (
                <div key={letter} className="my-2">
                  {letter}. <Rich text={value} />
                </div>
              ))}
              <p className="my-3 font-bold">Correct answer: {q.correct}</p>
              {q.explanation && <Rich text={q.explanation} />}
            </details>
          ))}
        </details>
      ))}
    </section>
  );
}
