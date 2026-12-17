import type { ReactNode } from 'react';
import { Navigate } from 'react-router';

import { Skeleton } from '@/components/States';

import { useOldFoundation } from './courses';

/**
 * The old Foundation Math roadmap's pages (its map, units and lessons) lead
 * to the new course while it is on (spec 41.5); every other roadmap, and the
 * old one while the course answers 404, shows as before.
 */
export function OldFoundationGate({ id, children }: { id: string; children: ReactNode }) {
  const replaced = useOldFoundation(id);
  if (replaced) return <Navigate to="/foundation" replace />;
  if (replaced == null) return <Skeleton height={420} radius={16} />;
  return children;
}
