import { X } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';

import type { PlayInput, Subject } from '@/api/arena';

import { usePrefs, Topics } from './Lobby';
import { Seg } from './parts';

// A match's settings, in a dialog: subject, topics, format (custom: how many
// questions and how long each), one game or a best of three. Used to play a
// bot, to open a room and to challenge a player.

type FormatChoice = 'bullet' | 'blitz' | 'rapid' | 'custom';
const TILES: { value: FormatChoice; name: string; time: string }[] = [
  { value: 'bullet', name: 'Bullet', time: '0:30' },
  { value: 'blitz', name: 'Blitz', time: '1:00' },
  { value: 'rapid', name: 'Rapid', time: '2:00' },
  { value: 'custom', name: 'Custom', time: 'set' },
];

export function MatchSetup({ title, action, busy, error, onClose, onStart, children }: {
  title: string;
  action: string;
  busy: boolean;
  error?: ReactNode;
  onClose: () => void;
  onStart: (input: PlayInput) => void;
  children?: ReactNode;
}) {
  const [prefs, setPrefs] = usePrefs();
  const [subject, setSubject] = useState<Subject>(prefs.subject);
  const [format, setFormat] = useState<FormatChoice>('blitz');
  const [questions, setQuestions] = useState(5);
  const [seconds, setSeconds] = useState(60);
  const [bestOf, setBestOf] = useState<1 | 3>(prefs.bestOf);
  const [topics, setTopics] = useState<string[]>(prefs.topics);
  const [topicsOpen, setTopicsOpen] = useState(false);
  useEffect(() => {
    const key = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [onClose]);
  const start = () => {
    setPrefs({ subject, bestOf, topics });
    onStart({ subject, format, best_of: bestOf, topics, ...(format === 'custom' ? { questions, seconds } : {}) });
  };
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-center sm:p-4" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label={title} className="ar-pop max-h-[92dvh] w-full max-w-[380px] overflow-y-auto rounded-t-[12px] border border-a-line bg-a-surface p-5 sm:rounded-[8px]" onClick={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="min-w-0 truncate font-serif text-[22px] leading-7 text-a-ink">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="flex size-8 shrink-0 items-center justify-center rounded-[6px] text-a-soft hover:bg-a-surface2 hover:text-a-ink">
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        <Seg label="Subject" value={subject} onChange={(s) => { setSubject(s); setTopics([]); }} options={[{ value: 'math', label: 'Math' }, { value: 'english', label: 'English' }]} />
        <Topics subject={subject} chosen={topics} open={topicsOpen} onOpen={setTopicsOpen} onChange={setTopics} />
        <div role="radiogroup" aria-label="Format" className="mt-3 grid grid-cols-4 gap-2">
          {TILES.map((t) => (
            <button key={t.value} type="button" role="radio" aria-checked={format === t.value} onClick={() => setFormat(t.value)}
              className={`ar-tile flex flex-col items-center rounded-[6px] border py-2.5 ${format === t.value ? 'border-a-brand bg-a-brand-pale' : 'border-a-line'}`}>
              <span className="text-[13px] font-semibold text-a-ink">{t.name}</span>
              <span className="font-mono text-[12px] text-a-soft">{t.time}</span>
            </button>
          ))}
        </div>
        {format === 'custom' && (
          <div className="mt-3 grid grid-cols-2 gap-2">
            <NumberField label="Questions" value={questions} min={1} max={15} onChange={setQuestions} />
            <NumberField label="Seconds / question" value={seconds} min={10} max={300} onChange={setSeconds} />
          </div>
        )}
        <Seg className="mt-3" size="sm" label="Games" value={bestOf} onChange={setBestOf} options={[{ value: 1, label: '1 game' }, { value: 3, label: 'Best of 3' }]} />
        {children}
        {error && <p className="mt-3 text-[13px] text-a-red">{error}</p>}
        <button type="button" className="ar-btn ar-btn-solid mt-4 w-full" disabled={busy} onClick={start}>
          {busy ? 'Starting…' : action}
        </button>
      </div>
    </div>
  );
}

function NumberField({ label, value, min, max, onChange }: { label: string; value: number; min: number; max: number; onChange: (n: number) => void }) {
  return (
    <label className="flex flex-col gap-1 text-[12px] font-semibold text-a-soft">
      {label}
      <input type="number" inputMode="numeric" min={min} max={max} value={value}
        onChange={(e) => onChange(Math.max(min, Math.min(max, Number(e.target.value) || min)))}
        className="h-10 rounded-[6px] border border-a-line bg-a-canvas px-3 font-mono text-[15px] text-a-ink" />
    </label>
  );
}
