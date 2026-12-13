import { useEffect, useRef, useState, type ReactNode } from 'react';

// Holds a section's entrance (the rings sweeping, the bars growing, the dots
// popping in) until it scrolls into view, so it plays where it is seen: its
// animations stay paused at their start until then (styles.css, .gr-wait).

export function Reveal({ children, className = '' }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e?.isIntersecting) return;
        setShown(true);
        io.disconnect();
      },
      { rootMargin: '0px 0px -40px 0px' },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <div ref={ref} className={`gr-wait ${className}`} data-shown={shown || undefined}>
      {children}
    </div>
  );
}
