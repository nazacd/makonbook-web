import { ArrowRight, Flag as FlagIcon } from 'lucide-react';
import { Link } from 'react-router';

import { useFoundationMap } from '@/api/foundation';
import { Pill } from '@/components/ui';

// The Foundation Math course's card (spec 41) on the Roadmaps page. It shows
// only once the course loads: while the server has it off, the API answers
// 404 and nothing of the course appears.
export function FoundationCard({ enabled = true }: { enabled?: boolean }) {
  const map = useFoundationMap(enabled);
  if (!map.data) return null;
  const c = map.data;
  const lessons = c.units.reduce((n, u) => n + u.lessons.length, 0);
  const months = new Set(c.units.map((u) => u.month)).size;
  return (
    <Link to="/foundation" className="group mb-3.5 flex flex-col rounded-card border border-line bg-surface p-[18px] transition-colors hover:bg-surface-2">
      <div className="flex items-start gap-3">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-[12px] bg-primary text-on-primary">
          <FlagIcon size={20} aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="t-headline truncate text-ink">{c.course.title}</p>
          <p className="t-footnote text-ink-2">
            {lessons} lessons, {c.units.length} university stops, {months} months
          </p>
        </div>
        <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-accent-tint text-primary transition-transform group-hover:translate-x-0.5">
          <ArrowRight size={17} aria-hidden="true" />
        </span>
      </div>
      <div className="mt-3 flex flex-wrap gap-1.5">
        <Pill tone="primary">Math</Pill>
        <Pill tone="info">New course</Pill>
        {c.free_lessons != null && <Pill tone="neutral">Free: first {c.free_lessons} lessons</Pill>}
      </div>
      <p className="t-footnote mt-3 text-ink-2">Lessons one step at a time, with worked examples, “Your turn” exercises and the mistakes to avoid.</p>
    </Link>
  );
}
