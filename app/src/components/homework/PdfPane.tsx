import { ChevronLeft, ChevronRight, ExternalLink, Minus, Plus, X } from 'lucide-react';
import { useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';

import type { Crop, SetQuestion } from '@/api/coming';
import { describeError } from '@/api/errors';
import { setFile, useSetPage } from '@/api/homeworkSets';
import { ErrorState, Skeleton } from '@/components/States';
import { Segmented } from '@/components/ui';

// The PDF beside a set's questions: its pages as pictures, or only the part
// where this question is printed. A picture for a question is cut out here,
// by drawing a box on the page.

export type PdfView = 'page' | 'cut';
type Box = { x0: number; y0: number; x1: number; y1: number };
const tidy = (b: Box): Box => ({ x0: Math.min(b.x0, b.x1), y0: Math.min(b.y0, b.y1), x1: Math.max(b.x0, b.x1), y1: Math.max(b.y0, b.y1) });
const SMALLEST = 0.02;

export function PdfPane({ setId, pages, page, onPage, question, view, onView, cropping, onCrop, onStopCrop }: { setId: string; pages: number; page: number; onPage: (n: number) => void; question: SetQuestion | null; view: PdfView; onView: (v: PdfView) => void; /** Drawing a box for a picture. */ cropping: boolean; onCrop: (c: Omit<Crop, 'key'>) => void; onStopCrop: () => void }) {
  const [zoom, setZoom] = useState(1);
  const [failed, setFailed] = useState(false);
  const cut = question?.cut ?? null;
  const showCut = !cropping && view === 'cut' && !!cut;
  const q = useSetPage(setId, page, !showCut);
  const tool = 'flex size-8 items-center justify-center rounded-chip text-ink-2 hover:bg-surface-2 hover:text-ink disabled:opacity-35';
  const openFile = () => {
    setFailed(false);
    // Opened now, in the press itself, and sent to the file once its link is here.
    const tab = window.open('', '_blank');
    setFile(setId).then(
      (f) => {
        if (tab) tab.location.href = f.url;
      },
      () => {
        tab?.close();
        setFailed(true);
      },
    );
  };
  return (
    <section aria-label="The PDF" className="flex h-full min-h-0 flex-col">
      <div className="flex h-12 shrink-0 items-center gap-1.5 border-b border-line bg-surface px-3">
        {cropping ? (
          <>
            <p className="t-subhead min-w-0 flex-1 truncate font-semibold text-accent">Draw a box around the picture</p>
            <PageTurner page={page} pages={pages} onPage={onPage} tool={tool} />
            <button type="button" onClick={onStopCrop} className={tool} aria-label="Don’t cut a picture">
              <X size={17} aria-hidden="true" />
            </button>
          </>
        ) : (
          <>
            {cut ? (
              <Segmented
                label="What to show"
                value={showCut ? 'cut' : 'page'}
                onChange={onView}
                options={[
                  { value: 'page', label: 'Page' },
                  { value: 'cut', label: 'This question' },
                ]}
              />
            ) : null}
            <span className="ml-auto flex items-center">
              {!showCut && (
                <>
                  <PageTurner page={page} pages={pages} onPage={onPage} tool={tool} />
                  <span className="hidden sm:flex">
                    <button type="button" className={tool} disabled={zoom <= 1} onClick={() => setZoom((z) => Math.max(1, z - 0.25))} aria-label="Smaller">
                      <Minus size={16} aria-hidden="true" />
                    </button>
                    <button type="button" className={tool} disabled={zoom >= 2.5} onClick={() => setZoom((z) => Math.min(2.5, z + 0.25))} aria-label="Larger">
                      <Plus size={16} aria-hidden="true" />
                    </button>
                  </span>
                </>
              )}
              <button type="button" className={tool} onClick={openFile} aria-label="Open the PDF" title="Open the PDF">
                <ExternalLink size={16} aria-hidden="true" />
              </button>
            </span>
          </>
        )}
      </div>
      {failed && <p className="t-footnote shrink-0 bg-bad-tint px-3 py-2 font-semibold text-bad">The PDF didn’t open. Please try again.</p>}
      <div className="min-h-0 flex-1 overflow-auto bg-surface-2 p-3">
        {showCut ? (
          <img src={cut.url} width={cut.width} height={cut.height} alt={`Question ${question!.number} as printed`} className="mx-auto h-auto max-w-full rounded-[6px] border border-line bg-white" />
        ) : q.isError ? (
          <ErrorState title="The page didn’t load" message={describeError(q.error)} onRetry={() => void q.refetch()} retrying={q.isFetching} />
        ) : !q.data ? (
          <Skeleton height={620} radius={6} />
        ) : !q.data.image ? (
          <p className="t-subhead py-10 text-center text-ink-2">There is no picture of this page. Open the PDF to see it.</p>
        ) : (
          <PageImage key={page} img={q.data.image} alt={`Page ${page} of the PDF`} zoom={zoom} cropping={cropping} onCrop={(b) => onCrop({ page, ...b })} />
        )}
      </div>
    </section>
  );
}

function PageTurner({ page, pages, onPage, tool }: { page: number; pages: number; onPage: (n: number) => void; tool: string }) {
  return (
    <span className="flex items-center">
      <button type="button" className={tool} disabled={page <= 1} onClick={() => onPage(page - 1)} aria-label="The page before">
        <ChevronLeft size={17} aria-hidden="true" />
      </button>
      <span className="t-footnote min-w-14 text-center font-semibold text-ink-2 tabular">
        {page} of {pages}
      </span>
      <button type="button" className={tool} disabled={page >= pages} onClick={() => onPage(page + 1)} aria-label="The next page">
        <ChevronRight size={17} aria-hidden="true" />
      </button>
    </span>
  );
}

function PageImage({ img, alt, zoom, cropping, onCrop }: { img: { url: string; width: number; height: number }; alt: string; zoom: number; cropping: boolean; onCrop: (b: Box) => void }) {
  const area = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState<Box | null>(null);
  const drawing = useRef(false);
  const at = (e: ReactPointerEvent) => {
    const r = area.current!.getBoundingClientRect();
    const part = (v: number) => Math.max(0, Math.min(1, v));
    return { x: part((e.clientX - r.left) / r.width), y: part((e.clientY - r.top) / r.height) };
  };
  const b = box && tidy(box);
  const enough = !!b && b.x1 - b.x0 > SMALLEST && b.y1 - b.y0 > SMALLEST;
  return (
    <div
      ref={area}
      className={`relative mx-auto select-none ${cropping ? 'cursor-crosshair touch-none' : ''}`}
      style={{ width: `${zoom * 100}%` }}
      onPointerDown={(e) => {
        if (!cropping || (e.target as HTMLElement).closest('button')) return;
        const p = at(e);
        e.currentTarget.setPointerCapture(e.pointerId);
        drawing.current = true;
        setBox({ x0: p.x, y0: p.y, x1: p.x, y1: p.y });
      }}
      onPointerMove={(e) => {
        if (!drawing.current) return;
        const p = at(e);
        setBox((x) => x && { ...x, x1: p.x, y1: p.y });
      }}
      onPointerUp={() => {
        drawing.current = false;
      }}>
      <img src={img.url} width={img.width} height={img.height} alt={alt} draggable={false} className="block h-auto w-full rounded-[4px] border border-line bg-white" />
      {cropping && b && (
        <div className="absolute border-2 border-primary bg-primary/10" style={{ left: `${b.x0 * 100}%`, top: `${b.y0 * 100}%`, width: `${(b.x1 - b.x0) * 100}%`, height: `${(b.y1 - b.y0) * 100}%` }}>
          {enough && (
            <button type="button" onClick={() => onCrop(b)} className="t-footnote absolute left-0 top-[calc(100%+6px)] h-9 whitespace-nowrap rounded-full bg-primary px-4 font-semibold text-on-primary shadow-[0_6px_18px_-6px_rgba(0,0,0,.5)] hover:bg-primary-hover">
              Use this part
            </button>
          )}
        </div>
      )}
    </div>
  );
}
