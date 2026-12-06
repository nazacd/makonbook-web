import type { LucideIcon } from 'lucide-react';
import { useEffect, useState, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react';

import { Icon } from '@/components/Icon';
import { dragging } from '@/components/practice/Calculator';
import { useDialog } from '@/lib/dialog';

// The frame of a question screen, shared by the test (screens/PracticeRun)
// and by practice sets, homework and competitions (screens/roadmap/
// AssessmentRun): the header's tools, the menu under More, the docked
// calculator's pane and the navigator's popover over the footer.

/**
 * A header tool, as Bluebook's: the icon over its label. With `on` it is a
 * toggle (Calculator, Reference); with `menu` it opens a menu (More);
 * `accent` marks a state (Asked).
 */
export function Tool({ icon, label, ariaLabel, on, menu = false, accent = false, disabled = false, onClick }: { icon: LucideIcon; label: string; ariaLabel?: string; on?: boolean; menu?: boolean; accent?: boolean; disabled?: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={menu ? undefined : on}
      aria-haspopup={menu ? 'menu' : undefined}
      aria-expanded={menu ? !!on : undefined}
      aria-label={ariaLabel ?? label}
      title={ariaLabel}
      className={`flex h-14 min-w-11 flex-col items-center justify-center gap-0.5 rounded-chip px-2 disabled:opacity-40 sm:min-w-16 ${on ? 'bg-paper text-accent shadow-sm' : accent ? 'text-accent active:bg-paper' : 'text-ink active:bg-paper'}`}>
      <Icon as={icon} size={20} className="text-current" />
      <span className="t-caption hidden whitespace-nowrap font-medium sm:block">{label}</span>
    </button>
  );
}

// The ⋮ menu under More: the tools a narrow header has no room for. Escape,
// a press outside or choosing one closes it; arrow keys move between items.
export function MoreMenu({ onClose, children }: { onClose: () => void; children: ReactNode }) {
  const menu = useDialog<HTMLDivElement>(onClose);
  const items = () => [...(menu.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])].filter((el) => el.offsetParent !== null);
  useEffect(() => {
    items()[0]?.focus({ preventScroll: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const onKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    const step = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const list = items();
    const at = list.indexOf(document.activeElement as HTMLElement);
    list[(at + step + list.length) % list.length]?.focus();
  };
  return (
    <>
      <div className="fixed inset-0 z-30" aria-hidden="true" onClick={onClose} />
      <div
        ref={menu}
        tabIndex={-1}
        role="menu"
        aria-label="More tools"
        onKeyDown={onKeyDown}
        className="pop absolute right-0 top-[calc(100%+6px)] z-40 flex w-60 flex-col rounded-control border border-line bg-paper p-1.5 shadow-[0_16px_48px_-12px_rgba(0,0,0,0.35)] outline-none">
        {children}
      </div>
    </>
  );
}

export function MenuItem({ icon, label, onClick, accent = false, className = '' }: { icon: LucideIcon; label: string; onClick: () => void; accent?: boolean; className?: string }) {
  return (
    <button type="button" role="menuitem" onClick={onClick} className={`t-subhead flex min-h-11 w-full items-center gap-3 rounded-chip px-3 text-left font-semibold hover:bg-paper-2 focus-visible:bg-paper-2 active:bg-paper-2 ${accent ? 'text-accent' : 'text-ink'} ${className}`}>
      <Icon as={icon} size={18} className="shrink-0 text-current" />
      <span className="min-w-0 truncate">{label}</span>
    </button>
  );
}

/** Whether the window is at least `px` wide, kept up to date. */
export function useMinWidth(px: number): boolean {
  const [wide, setWide] = useState(() => window.matchMedia(`(min-width: ${px}px)`).matches);
  useEffect(() => {
    const mq = window.matchMedia(`(min-width: ${px}px)`);
    const onChange = () => setWide(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, [px]);
  return wide;
}

/** A laptop-sized window: the calculator docks beside the question. */
export function useWide(): boolean {
  return useMinWidth(900);
}

// A pane docked at one side of the test screen (the calculator at the left,
// Mako at the right). Its inner edge is a handle: drag it (or focus it and
// use the arrow keys) to make the pane wider or narrower; the width is
// remembered in this browser under `storageKey`. The question keeps at least
// 420 px beside it.
export function DockPane({
  children,
  hidden = false,
  side,
  storageKey,
  label,
  min,
  initial,
}: {
  children: ReactNode;
  hidden?: boolean;
  side: 'left' | 'right';
  storageKey: string;
  label: string;
  min: number;
  /** The first width, from the window's width. */
  initial: (windowWidth: number) => number;
}) {
  const clamp = (w: number) => Math.round(Math.min(Math.max(w, min), Math.max(min, window.innerWidth - 420)));
  const [width, setWidth] = useState(() => {
    let saved = 0;
    try {
      saved = Number(localStorage.getItem(storageKey)) || 0;
    } catch {
      // No storage: the default width.
    }
    return clamp(saved || initial(window.innerWidth));
  });
  useEffect(() => {
    const onResize = () => setWidth((w) => Math.round(Math.min(Math.max(w, min), Math.max(min, window.innerWidth - 420))));
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [min]);
  const save = (w: number) => {
    try {
      localStorage.setItem(storageKey, String(w));
    } catch {
      // Not remembered: fine.
    }
  };
  // Dragging away from the pane makes it wider.
  const sign = side === 'left' ? 1 : -1;
  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    const handle = e.currentTarget;
    const startX = e.clientX;
    const startW = width;
    let last = startW;
    handle.setPointerCapture(e.pointerId);
    dragging(true);
    const move = (ev: PointerEvent) => {
      last = clamp(startW + sign * (ev.clientX - startX));
      setWidth(last);
    };
    const up = () => {
      dragging(false);
      handle.removeEventListener('pointermove', move);
      handle.removeEventListener('pointerup', up);
      handle.removeEventListener('pointercancel', up);
      save(last);
    };
    handle.addEventListener('pointermove', move);
    handle.addEventListener('pointerup', up);
    handle.addEventListener('pointercancel', up);
  };
  const onKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    const step = e.key === 'ArrowLeft' ? -24 * sign : e.key === 'ArrowRight' ? 24 * sign : 0;
    if (!step) return;
    e.preventDefault();
    const next = clamp(width + step);
    setWidth(next);
    save(next);
  };
  return (
    <aside className="relative shrink-0" style={{ width }} hidden={hidden}>
      {children}
      <div
        role="separator"
        aria-orientation="vertical"
        aria-label={label}
        aria-valuenow={width}
        aria-valuemin={min}
        tabIndex={0}
        onPointerDown={onPointerDown}
        onKeyDown={onKeyDown}
        className={`group absolute bottom-0 top-0 z-10 flex w-4 cursor-col-resize touch-none select-none items-center justify-center outline-none ${side === 'left' ? '-right-2' : '-left-2'}`}>
        <span className="h-full w-px bg-line-strong transition-colors group-hover:w-0.5 group-hover:bg-accent group-focus-visible:w-0.5 group-focus-visible:bg-accent" />
        <span className="absolute h-12 w-1.5 rounded-full bg-ink-3 transition-colors group-hover:bg-accent group-focus-visible:bg-accent" />
      </div>
    </aside>
  );
}

/** The docked calculator's pane, at the left. */
export function CalcPane({ children, hidden }: { children: ReactNode; hidden: boolean }) {
  return (
    <DockPane hidden={hidden} side="left" storageKey="mb.calc.width" label="Resize the calculator" min={300} initial={(w) => w * 0.42}>
      {children}
    </DockPane>
  );
}

// The question navigator above the footer (Bluebook's popover).
export function Popover({ label, onClose, children }: { label: string; onClose: () => void; children: ReactNode }) {
  const dialog = useDialog<HTMLDivElement>(onClose);
  return (
    <div ref={dialog} tabIndex={-1} role="dialog" aria-label={label} className="absolute bottom-[calc(100%+10px)] left-1/2 z-30 w-[min(600px,calc(100vw-24px))] -translate-x-1/2 rounded-panel border border-line bg-paper p-5 shadow-[0_16px_48px_-12px_rgba(0,0,0,0.35)] outline-none">
      {children}
    </div>
  );
}
