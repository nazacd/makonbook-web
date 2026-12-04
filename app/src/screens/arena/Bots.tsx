import { X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';

import { usePlayBot, useArenaMe, useBots, type ArenaBot, type PlayInput, type Subject } from '@/api/arena';
import { ApiError } from '@/api/client';
import { describeError } from '@/api/errors';

import { usePrefs, Topics } from './Lobby';
import { ArenaAvatar, Muted, Seg, SerifTitle, SubjectIcon } from './parts';

// Play a bot (spec 32.4): any of thirty, any format, always casual.

export function Bots() {
  const bots = useBots();
  const [chosen, setChosen] = useState<ArenaBot | null>(null);
  return (
    <div className="ar-fade">
      <SerifTitle sub="Instant matches against a bot are always casual — no rating change.">Play a bot</SerifTitle>
      {bots.isPending ? (
        <Muted>Loading…</Muted>
      ) : bots.isError ? (
        <p className="text-[14px] text-a-red">{describeError(bots.error)}</p>
      ) : (
        <ul className="border-y border-a-line">
          {bots.data.map((b, i) => (
            <li key={b.code} className={`flex items-center gap-3 py-3 ${i > 0 ? 'border-t border-a-line' : ''}`}>
              <ArenaAvatar bot={b} size={36} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[15px] font-semibold text-a-ink">{b.name}</span>
                <span className="flex items-center gap-3 text-[12px] text-a-soft">
                  <span className="inline-flex items-center gap-1">
                    <SubjectIcon subject="math" size={12} /> <span className="font-mono">{b.math}</span>
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <SubjectIcon subject="english" size={12} /> <span className="font-mono">{b.english}</span>
                  </span>
                </span>
              </span>
              <button type="button" className="ar-btn h-9 px-4 text-[14px]" onClick={() => setChosen(b)}>
                Play
              </button>
            </li>
          ))}
        </ul>
      )}
      {chosen && <BotSetup bot={chosen} onClose={() => setChosen(null)} />}
    </div>
  );
}

type FormatChoice = 'bullet' | 'blitz' | 'rapid' | 'custom';
const TILES: { value: FormatChoice; name: string; time: string }[] = [
  { value: 'bullet', name: 'Bullet', time: '0:30' },
  { value: 'blitz', name: 'Blitz', time: '1:00' },
  { value: 'rapid', name: 'Rapid', time: '2:00' },
  { value: 'custom', name: 'Custom', time: 'set' },
];

function BotSetup({ bot, onClose }: { bot: ArenaBot; onClose: () => void }) {
  const [prefs, setPrefs] = usePrefs();
  const [subject, setSubject] = useState<Subject>(prefs.subject);
  const [format, setFormat] = useState<FormatChoice>('blitz');
  const [questions, setQuestions] = useState(5);
  const [seconds, setSeconds] = useState(60);
  const [bestOf, setBestOf] = useState<1 | 3>(prefs.bestOf);
  const [topics, setTopics] = useState<string[]>(subject === prefs.subject ? prefs.topics : []);
  const [topicsOpen, setTopicsOpen] = useState(false);
  const play = usePlayBot();
  const me = useArenaMe();
  const navigate = useNavigate();
  useEffect(() => {
    const key = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [onClose]);
  const start = () => {
    const input: PlayInput = { subject, format, best_of: bestOf, topics, ...(format === 'custom' ? { questions, seconds } : {}) };
    setPrefs({ subject, bestOf, topics });
    play.mutate(
      { code: bot.code, input },
      {
        onSuccess: (m) => navigate(`/arena/duel/${m.id}`),
        onError: (e) => {
          if (e instanceof ApiError && e.code === 'in_match') void me.refetch().then((r) => r.data?.playing && navigate(`/arena/duel/${r.data.playing}`));
        },
      },
    );
  };
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label={`Play ${bot.name}`} className="ar-pop w-full max-w-[380px] rounded-t-[12px] border border-a-line bg-a-surface p-5 sm:rounded-[8px]" onClick={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-serif text-[22px] leading-7 text-a-ink">Play {bot.name.split(' ')[0]}</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="flex size-8 items-center justify-center rounded-[6px] text-a-soft hover:bg-a-surface2 hover:text-a-ink">
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        <Seg label="Subject" value={subject} onChange={(s) => { setSubject(s); setTopics([]); }} options={[{ value: 'math', label: 'Math' }, { value: 'english', label: 'English' }]} />
        <Topics subject={subject} chosen={topics} open={topicsOpen} onOpen={setTopicsOpen} onChange={setTopics} />
        <div role="radiogroup" aria-label="Format" className="mt-3 grid grid-cols-4 gap-2">
          {TILES.map((t) => (
            <button key={t.value} type="button" role="radio" aria-checked={format === t.value} onClick={() => setFormat(t.value)}
              className={`ar-tile flex flex-col items-center rounded-[6px] border py-2.5 ${format === t.value ? 'border-a-ink' : 'border-a-line'}`}>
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
        {play.isError && !(play.error instanceof ApiError && play.error.code === 'in_match') && <p className="mt-3 text-[13px] text-a-red">{describeError(play.error)}</p>}
        <button type="button" className="ar-btn ar-btn-solid mt-4 w-full" disabled={play.isPending} onClick={start}>
          {play.isPending ? 'Starting…' : 'Start match'}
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
