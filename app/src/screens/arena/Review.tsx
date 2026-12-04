import { ArrowLeft, Check, ChevronDown, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router';

import { FORMAT_LABEL, SUBJECT_LABEL, useArenaReview, type ArenaQuestion, type ArenaSeat } from '@/api/arena';
import { describeError } from '@/api/errors';
import { RichContent, type ImageLinks } from '@/components/practice/RichContent';
import type { PackageImage } from '@/lib/practice/types';

import { ArenaAvatar, Muted, seatName } from './parts';

// A finished match, question by question (spec 32.10): the key, the
// explanation, and both answers with their points and time.

type Letter = 'A' | 'B' | 'C' | 'D';

export function Review() {
  const { id = '' } = useParams();
  const review = useArenaReview(id);
  if (review.isPending) return <Muted>Loading…</Muted>;
  if (review.isError) return <p className="py-10 text-center text-[14px] text-a-red">{describeError(review.error)}</p>;
  const { match: m, items } = review.data;
  const seats = m.seats as [ArenaSeat, ArenaSeat];
  const meSeat = m.you || 1;
  const me = seats[meSeat - 1]!;
  const them = seats[2 - meSeat]!;
  return (
    <div className="ar-fade">
      <Link to={m.you ? `/arena/result/${m.id}` : '/arena'} className="mb-4 inline-flex items-center gap-1.5 text-[13px] font-semibold text-a-soft hover:text-a-ink">
        <ArrowLeft size={15} aria-hidden="true" /> Back
      </Link>
      <header className="mb-6 flex flex-wrap items-center gap-3">
        <h1 className="font-serif text-[34px] leading-10 text-a-ink">Review</h1>
        <span className="rounded-[4px] bg-a-surface2 px-2 text-[11px] font-bold uppercase leading-[22px] tracking-[0.08em] text-a-soft">
          {SUBJECT_LABEL[m.subject]} · {FORMAT_LABEL[m.format]}
        </span>
        <span className="ml-auto text-[13px] text-a-soft">
          {seatName(me)} <span className="ar-num text-a-ink">{me.total}</span> — <span className="ar-num text-a-ink">{them.total}</span> {seatName(them)}
        </span>
      </header>
      {items.length === 0 && <Muted>No question was answered in this match.</Muted>}
      <ol className="flex flex-col gap-3">
        {items.map((it) => (
          <Item key={`${it.game}-${it.index}`} it={it} bestOf={m.best_of} meSeat={meSeat} me={me} them={them} />
        ))}
      </ol>
      <div className="mt-8 flex justify-center">
        <Link to="/arena" className="ar-btn ar-btn-solid w-full max-w-[362px]">Play again</Link>
      </div>
    </div>
  );
}

function useImages(q: ArenaQuestion) {
  return useMemo(() => {
    const images: Record<string, PackageImage> = {};
    const links: ImageLinks = {};
    for (const [key, img] of Object.entries(q.images)) {
      images[key] = { file: key, bytes: 0, width: img.width, height: img.height };
      links[key] = img.url;
    }
    return { images, links };
  }, [q.images]);
}

type ReviewItem = NonNullable<ReturnType<typeof useArenaReview>['data']>['items'][number];

function Item({ it, bestOf, meSeat, me, them }: { it: ReviewItem; bestOf: number; meSeat: number; me: ArenaSeat; them: ArenaSeat }) {
  const { images, links } = useImages(it.question);
  const [open, setOpen] = useState(false);
  const mine = it.answers.find((a) => a.seat === meSeat);
  const theirs = it.answers.find((a) => a.seat !== meSeat);
  const letters = (['A', 'B', 'C', 'D'] as Letter[]).filter((l) => it.question.choices[l] !== undefined);
  return (
    <li className="rounded-[8px] border border-a-line bg-a-surface p-4">
      <div className="flex items-center justify-between gap-3">
        <span className="font-mono text-[12px] text-a-soft">
          {bestOf === 3 ? `G${it.game} · ` : ''}Q{it.index + 1}
        </span>
        <span className="flex items-center gap-2">
          <Chip a={mine} label="You" />
          <Chip a={theirs} label={seatName(them)} seat={them} />
        </span>
      </div>
      <div className="mt-3 text-[15px] leading-6 text-a-ink">
        {it.question.passage && <RichContent text={it.question.passage} images={images} links={links} className="rich mb-3 border-b border-a-line pb-3" />}
        <RichContent text={it.question.stem} images={images} links={links} className="rich" />
      </div>
      <ul className="mt-3 flex flex-col gap-1.5">
        {letters.map((l) => {
          const right = it.correct === l;
          const wrongMine = mine?.choice === l && !right;
          return (
            <li key={l} className={`flex items-center gap-3 rounded-[6px] border px-3 py-2 text-[14px] ${right ? 'border-a-green bg-a-green-pale' : wrongMine ? 'border-a-red bg-a-red-pale' : 'border-a-line'}`}>
              <span className="w-4 font-mono text-[12px] text-a-soft">{l}</span>
              <span className="min-w-0 flex-1 text-a-ink">
                <RichContent text={it.question.choices[l]!} images={images} links={links} displayMath className="rich" />
              </span>
              {mine?.choice === l && <span className="text-[11px] font-semibold text-a-soft">you</span>}
              {theirs?.choice === l && <ArenaAvatar player={them.player} bot={them.bot} size={18} />}
              {right && <Check size={16} className="text-a-green" aria-label="Right answer" />}
              {wrongMine && <X size={16} className="text-a-red" aria-label="Your wrong answer" />}
            </li>
          );
        })}
      </ul>
      {it.explanation && (
        <div className="mt-3">
          <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="inline-flex items-center gap-1 text-[13px] font-semibold text-a-soft hover:text-a-ink">
            Explanation <ChevronDown size={14} className={`transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
          </button>
          {open && (
            <div className="ar-fade mt-2 rounded-[6px] bg-a-surface2 p-3 text-[14px] leading-6 text-a-ink">
              <RichContent text={it.explanation} images={images} links={links} className="rich" />
            </div>
          )}
        </div>
      )}
      <span className="sr-only">{me.player?.name}</span>
    </li>
  );
}

function Chip({ a, label, seat }: { a?: { choice?: string | null; correct: boolean; points: number; ms: number }; label: string; seat?: ArenaSeat }) {
  if (!a) return null;
  const tone = a.correct ? 'bg-a-green-pale text-a-green' : 'bg-a-surface2 text-a-soft';
  return (
    <span className={`inline-flex max-w-[180px] items-center gap-1.5 rounded-full px-2.5 text-[12px] leading-[22px] ${tone}`} title={label}>
      {seat && <ArenaAvatar player={seat.player} bot={seat.bot} size={14} />}
      <span className="ar-num">{a.correct ? `+${a.points}` : a.choice ? '0' : '—'}</span>
      <span className="font-mono text-[11px]">{(a.ms / 1000).toFixed(1)}s</span>
    </span>
  );
}
