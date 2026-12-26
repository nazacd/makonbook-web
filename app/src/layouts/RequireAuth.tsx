import { StudentEntry } from '@/components/StudentEntry';
import { Swords } from 'lucide-react';
import { Link, Navigate, Outlet, useLocation } from 'react-router';

import { hasArena, needsPhone } from '@/api/accounts';
import { describeError } from '@/api/errors';
import { useMe } from '@/api/queries';
import { useAuth } from '@/auth/session';
import { Button, Spinner } from '@/components/Button';
import { Notice } from '@/components/Notice';
import { EmptyState } from '@/components/States';

// Signed-in screens only. Who can see what is decided here, like the route
// guards of the mobile app's layouts: signed out goes to /sign-in; while the
// temporary login is unverified, the student confirms their school phone.
export function RequireAuth() {
  const { status, leftOnPurpose, signOut } = useAuth();
  const location = useLocation();
  const me = useMe(status === 'signedIn');

  // A link opened while signed out comes back after signing in; after a sign
  // out, the next person (perhaps someone else) starts at Classes.
  if (status === 'signedOut') return <Navigate to="/sign-in" replace state={leftOnPurpose ? undefined : { from: location }} />;

  // A cold start with a saved session: wait for the profile before showing
  // anything that depends on it. Once loaded it is kept, so a failed refetch
  // later (offline) doesn't take the screen away.
  if (!me.data) {
    return (
      <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col items-center justify-center gap-6 px-6">
        {me.isError ? (
          <>
            <Notice tone="error" title="Couldn't load your classes" message={describeError(me.error)} />
            <div className="flex w-full flex-col gap-2">
              <Button label="Try again" onClick={() => void me.refetch()} loading={me.isFetching} />
              <Button label="Sign out" variant="destructive" onClick={() => void signOut()} />
            </div>
          </>
        ) : (
          <Spinner className="size-7 text-accent" />
        )}
      </div>
    );
  }

  const mustChange = me.data.must_change_password;
  const choosing = location.pathname === '/choose-password';
  if (mustChange && !choosing) return <Navigate to="/choose-password" replace />;
  if (!mustChange && choosing) return <Navigate to="/" replace />;
  if (!mustChange && !needsPhone(me.data) && me.data.kind === 'student') return <StudentEntry key={me.data.id} me={me.data} />;
  return <Outlet />;
}

/** Signed-out screens only: signed in, go to the app. */
export function RequireGuest() {
  const { status } = useAuth();
  const location = useLocation() as { state?: { from?: { pathname?: string } } };
  if (status === 'signedIn') return <Navigate to={location.state?.from?.pathname ?? '/'} replace />;
  return <Outlet />;
}

/** The full-screen pages (a test, a study session, a drill): an account without a proven phone number goes home. */
export function RequirePhone() {
  const me = useMe().data;
  if (needsPhone(me)) return <Navigate to="/" replace />;
  return <Outlet />;
}

/** The Arena's pages: an account without it (`me.arena` false) sees a plain word instead, and nothing of the Arena is asked for. */
export function RequireArena() {
  const me = useMe().data;
  if (hasArena(me)) return <Outlet />;
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col items-center justify-center px-6">
      <EmptyState icon={Swords} title="Not for this account" message="The Arena isn’t part of your account." />
      <Link to="/" className="lift inline-flex h-11 items-center rounded-full bg-primary px-5 text-[14px] font-bold text-on-primary hover:bg-primary-hover">
        Back to Today
      </Link>
    </main>
  );
}
